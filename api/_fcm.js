import crypto from 'node:crypto'

/* Firebase Cloud Messaging, HTTP v1, for the Medcare Android app.
   The service account key never sits in this repo: it is kept in Supabase Vault
   and handed over only to a caller that presents the notify secret. A Vercel
   environment variable (FIREBASE_SERVICE_ACCOUNT) wins when one is set. */

const SUPABASE_URL =
  process.env.VITE_SUPABASE_URL || 'https://ddemrmelqrelbikhzoxd.supabase.co'
const SUPABASE_KEY =
  process.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  'sb_publishable_5REeJUkChR3LNUQSyByrEw_cyLGHTMe'

const SCOPE = 'https://www.googleapis.com/auth/firebase.messaging'
const TOKEN_URL = 'https://oauth2.googleapis.com/token'

/* one access token per warm function instance, refreshed a minute early */
let cache = { key: '', token: '', expires: 0 }

function base64url(value) {
  return Buffer.from(value).toString('base64url')
}

async function rpc(name, payload) {
  const response = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${name}`, {
    method: 'POST',
    headers: {
      apikey: SUPABASE_KEY,
      Authorization: `Bearer ${SUPABASE_KEY}`,
      'Content-Type': 'application/json',
      'Content-Profile': 'public',
    },
    body: JSON.stringify(payload),
  })
  if (!response.ok) throw new Error(`rpc ${name} ${response.status}`)
  return response.json()
}

async function accessToken(account) {
  const now = Math.floor(Date.now() / 1000)
  const key = `${account.client_email}:${account.private_key_id || ''}`
  if (cache.key === key && cache.token && cache.expires > now + 60) return cache.token

  const header = base64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }))
  const claims = base64url(
    JSON.stringify({
      iss: account.client_email,
      scope: SCOPE,
      aud: TOKEN_URL,
      iat: now,
      exp: now + 3600,
    })
  )
  const signingInput = `${header}.${claims}`
  const signature = crypto
    .createSign('RSA-SHA256')
    .update(signingInput)
    .sign(account.private_key)
  const assertion = `${signingInput}.${Buffer.from(signature).toString('base64url')}`

  const response = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion,
    }),
  })

  if (!response.ok) {
    const detail = await response.text().catch(() => '')
    throw new Error(`oauth ${response.status} ${detail.slice(0, 160)}`)
  }

  const data = await response.json()
  cache = {
    key,
    token: data.access_token,
    expires: now + (Number(data.expires_in) || 3600),
  }
  return cache.token
}

/* the key and the saved device tokens, both behind the notify secret */
async function loadConfig(secret) {
  let account = null

  if (process.env.FIREBASE_SERVICE_ACCOUNT) {
    try {
      account = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)
    } catch (error) {
      account = null
    }
  }

  let tokens = []
  try {
    const config = await rpc('fcm_push_config', { p_secret: secret })
    if (config) {
      if (!account && config.service_account) account = config.service_account
      if (Array.isArray(config.tokens)) tokens = config.tokens
    }
  } catch (error) {
    /* the vault or the function is missing: web push still goes out */
  }

  return { account, tokens }
}

/* tokens for this notification: a booking code or a review gets only its own
   devices, everything else goes to the app installs that asked for admin
   alerts. Patient details never fan out to every install. */
function audienceFor(tokens, code, reviewId) {
  const admin = (row) => !row.code && !row.review_id
  return tokens.filter((row) => {
    /* an admin install hears everything: new bookings, every status change
       and every review answer, not only the plain alert */
    if (admin(row)) return true
    if (code) return row.code === code
    if (reviewId) return row.review_id === reviewId
    return false
  })
}

/* work out who the app would reach, without sending yet: the caller uses this
   to decide whether web push is still needed for this notification */
export async function prepareFcm({ secret, code, reviewId }) {
  if (!secret) return { ready: false, reason: 'no-secret', audience: [] }

  const config = await loadConfig(secret)
  if (!config.account) return { ready: false, reason: 'not-configured', audience: [] }

  const audience = audienceFor(config.tokens, code || '', reviewId || '')
  return { ready: true, account: config.account, audience, secret, code: code || '', reviewId: reviewId || '' }
}

export async function deliverFcm(prepared, { title, body, url }) {
  if (!prepared || !prepared.ready) {
    return { sent: 0, failed: 0, reason: (prepared && prepared.reason) || 'not-configured' }
  }

  const audience = prepared.audience || []
  if (audience.length === 0) return { sent: 0, failed: 0, reason: 'no-tokens' }

  let access = ''
  try {
    access = await accessToken(prepared.account)
  } catch (error) {
    return {
      sent: 0,
      failed: audience.length,
      reason: 'auth-failed',
      error: String((error && error.message) || error).slice(0, 200),
    }
  }

  const endpoint = `https://fcm.googleapis.com/v1/projects/${prepared.account.project_id}/messages:send`
  const data = {
    title: String(title || 'Medcare'),
    body: String(body || ''),
    url: String(url || '/admin'),
  }

  /* a token tied to this same code or review belongs to the person the
     notification is about; the caller uses that count to decide whether the
     browser copy is still needed */
  const own = (row) =>
    (Boolean(prepared.code) && row.code === prepared.code) ||
    (Boolean(prepared.reviewId) && row.review_id === prepared.reviewId)

  let sent = 0
  let sentOwn = 0
  let failed = 0
  let firstError = ''
  const stale = []

  await Promise.all(
    audience.map(async (row) => {
      try {
        const response = await fetch(endpoint, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${access}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            message: {
              token: row.token,
              data,
              android: { priority: 'high' },
            },
          }),
        })

        if (response.ok) {
          sent += 1
          if (own(row)) sentOwn += 1
          return
        }

        failed += 1
        const detail = await response.text().catch(() => '')
        if (!firstError) firstError = `${response.status} ${detail.slice(0, 200)}`
        if (response.status === 404 || /UNREGISTERED|INVALID_ARGUMENT/.test(detail)) {
          stale.push(row.token)
        }
      } catch (error) {
        failed += 1
        if (!firstError) firstError = String((error && error.message) || error).slice(0, 200)
      }
    })
  )

  if (stale.length) {
    try {
      await rpc('fcm_drop_tokens', { p_secret: prepared.secret, p_tokens: stale })
    } catch (error) {
      /* a stale token that stays put only costs one failed send next time */
    }
  }

  return {
    sent,
    sentOwn,
    failed,
    reason: sent > 0 ? 'sent' : 'failed',
    ...(firstError ? { error: firstError } : {}),
  }
}

export async function sendFcm({ secret, title, body, url, code, reviewId }) {
  const prepared = await prepareFcm({ secret, code, reviewId })
  return deliverFcm(prepared, { title, body, url })
}
