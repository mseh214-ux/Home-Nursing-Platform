import crypto from 'node:crypto'
import webpush from 'web-push'
import { prepareFcm, deliverFcm } from './_fcm.js'

/* public half of the VAPID key pair; the private half is VAPID_PRIVATE_KEY in Vercel */
const VAPID_PUBLIC_KEY =
  'BJS-vutGeKhe-ibr1VN2qNXha7VVdOIRKpsP22teKRReKu_5zDefwGGnqlmwD7By80mPHjtYt-MPwcGEwe29alU'

/* sha256 of the shared secret the Supabase trigger sends in x-notify-secret.
   Only the hash lives here, so the secret itself stays out of the public repo
   and out of the environment variables. */
const SECRET_SHA256 = 'e65803c0579376117348bfd48960fcd0d5ea3d56f8203128d948bb2ddd18a88e'

export function isLegacyReviewAlert(url, code, reviewId) {
  return url === '/admin/reviews' && !code && !reviewId
}

/* Producers already supply the matching booking/complaint code or review id.
   A customer-facing destination without its matching key fails closed. */
export function notificationAudience(body) {
  const url = typeof body.url === 'string' ? body.url : '/admin'
  const code = typeof body.code === 'string' ? body.code.trim().toUpperCase() : ''
  const reviewId = typeof body.review_id === 'string' ? body.review_id.trim() : ''
  const path = url.split(/[?#]/, 1)[0].replace(/\/+$/, '') || '/'

  if (body.audience === 'broadcast' && !code && !reviewId) return { kind: 'broadcast' }
  if (isLegacyReviewAlert(path, code, reviewId)) return { kind: 'disabled' }
  if (path === '/reviews' && reviewId && !code) return { kind: 'review', reviewId }
  if (path === '/track' && code && !reviewId) return { kind: 'booking', code }
  if (path === '/support' && code && !reviewId) return { kind: 'complaint', code }
  if (code || reviewId || ['/reviews', '/track', '/support'].includes(path)) return { kind: 'invalid' }
  return { kind: 'admin' }
}

/* Supabase supplies the web subscriptions from the corresponding table. The
   app uses the same scope and Web Push remains the fallback. */
export default async function handler(req, res) {
  if (req.method === 'GET') {
    res.status(200).json({
      ok: true,
      version: 7,
      vapid: Boolean(process.env.VAPID_PRIVATE_KEY),
      fcm: process.env.FIREBASE_SERVICE_ACCOUNT ? 'env' : 'vault',
    })
    return
  }

  if (req.method !== 'POST') {
    res.status(405).json({ error: 'method-not-allowed' })
    return
  }

  const provided = String(req.headers['x-notify-secret'] || '')
  const digest = provided
    ? crypto.createHash('sha256').update(provided).digest('hex')
    : ''

  if (!digest || digest !== SECRET_SHA256) {
    res.status(401).json({ error: 'unauthorized' })
    return
  }

  const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {}
  const subs = Array.isArray(body.subs) ? body.subs : []

  const title = body.title || 'Medcare'
  const text = body.body || ''
  const url = body.url || '/admin'
  const recipient = notificationAudience(body)
  if (recipient.kind === 'invalid' || recipient.kind === 'disabled') {
    const reason = recipient.kind === 'disabled' ? 'new-review-alert-disabled' : 'missing-or-invalid-audience'
    res.status(200).json({ sent: 0, failed: 0, reason })
    return
  }

  let prepared = null
  try {
    prepared = await prepareFcm({ secret: provided, recipient })
  } catch (error) {
    prepared = { ready: false, reason: 'error', audience: [] }
  }

  const appDevices = prepared && prepared.audience ? prepared.audience.length : 0

  let fcm
  try {
    fcm = await deliverFcm(prepared, { title, body: text, url })
  } catch (error) {
    fcm = { sent: 0, failed: 0, reason: 'error' }
  }

  let sent = 0
  let failed = 0
  let webReason = ''

  /* Duplicate control is per recipient: a browser whose owner already got this
     on the app is skipped, while every other admin still gets it on whatever
     channel they have. Subs with no owner are always delivered. */
  const reached = new Set((fcm && Array.isArray(fcm.reached) ? fcm.reached : []).map(String))
  const webTargets = subs.filter((sub) => !sub.user_id || !reached.has(String(sub.user_id)))
  const skippedAsDuplicate = subs.length - webTargets.length

  if (subs.length === 0) {
    webReason = 'no-subscriptions'
  } else if (webTargets.length === 0) {
    webReason = 'already-delivered-on-app'
  } else if (!process.env.VAPID_PRIVATE_KEY) {
    webReason = 'vapid-missing'
  } else {
    try {
      webpush.setVapidDetails('mailto:Mseh214@gmail.com', VAPID_PUBLIC_KEY, process.env.VAPID_PRIVATE_KEY)
    } catch (error) {
      webReason = 'vapid-invalid'
    }

    if (!webReason) {
      const payload = JSON.stringify({ title, body: text, url })

      await Promise.all(
        webTargets.map(async (sub) => {
          try {
            await webpush.sendNotification(
              { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
              payload
            )
            sent += 1
          } catch (error) {
            failed += 1
          }
        })
      )
    }
  }

  res.status(200).json({
    sent,
    failed,
    ...(webReason ? { reason: webReason } : {}),
    appDevices,
    appReached: reached.size,
    skippedAsDuplicate,
    fcm,
  })
}
