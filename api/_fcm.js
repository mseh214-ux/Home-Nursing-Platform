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

/* Customer deliveries never include the general/admin pool.
   Staff alerts go only to devices the database marks as admin. A token with no
   booking code used to count as staff, which sent admin alerts to any guest
   browser and to every app install. */
export function audienceFor(tokens, { kind, code, reviewId }) {
  if (kind === 'review' && reviewId) return tokens.filter((row) => row.review_id === reviewId)
  if ((kind === 'booking' || kind === 'complaint') && code) {
    return tokens.filter((row) => row.code && row.code.toUpperCase() === code)
  }
  if (kind === 'admin' || kind === 'broadcast') {
    return tokens.filter((row) => row.staff === true)
  }
  return []
}

/* only the app devices the database marks as admin */
async function loadStaffTokens(secret) {
  try {
    const tokens = await rpc('fcm_staff_tokens', { p_secret: secret })
    return Array.isArray(tokens) ? tokens : []
  } catch (error) {
    /* no staff list means no staff app alerts; web push still goes out */
    return []
  }
}

/* work out who the app would reach, without sending yet: the caller uses this
   to decide whether web push is still needed for this notification */
export async function prepareFcm({ secret, recipient }) {
  if (!secret) return { ready: false, reason: 'no-secret', audience: [] }

  const config = await loadConfig(secret)
  if (!config.account) return { ready: false, reason: 'not-configured', audience: [] }

  const staffOnly = recipient.kind === 'admin' || recipient.kind === 'broadcast'
  const tokens = staffOnly ? await loadStaffTokens(secret) : config.tokens
  const audience = audienceFor(tokens, recipient)
  return { ready: true, account: config.account, audience, secret }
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

  let sent = 0
  let failed = 0
  let firstError = ''
  const stale = []
  /* who the app actually reached, so the caller can skip that person's
     browser instead of skipping every browser */
  const reached = []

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
          if (row.claimed_by) reached.push(String(row.claimed_by))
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
    failed,
    reason: sent > 0 ? 'sent' : 'failed',
    reached,
    ...(firstError ? { error: firstError } : {}),
  }
}
