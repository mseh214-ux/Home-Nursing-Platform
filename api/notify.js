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

/* One notification per device.

   Firebase first: the app tokens saved through /api/fcm-register are the
   preferred route, and a token only hears about its own thing (a booking code
   or a review id), while a plain alert such as a new booking goes to the
   admin installs. When the app took the notification, the browser
   subscriptions in the payload are skipped, so a phone with the app does not
   also get the Chrome copy.

   Web push stays the fallback: it runs whenever the app did not take the
   notification (no tokens for this audience, FCM not configured, or every
   send failed), so nothing that used to arrive stops arriving.

   Called by the Supabase triggers with the shared secret header. */
export default async function handler(req, res) {
  if (req.method === 'GET') {
    res.status(200).json({
      ok: true,
      version: 5,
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
  const code = body.code ? String(body.code) : ''
  const reviewId = body.review_id ? String(body.review_id) : ''

  /* Drop any old new-review alert still queued from before the migration. */
  if (isLegacyReviewAlert(url, code, reviewId)) {
    res.status(200).json({ sent: 0, failed: 0, reason: 'new-review-alert-disabled' })
    return
  }

  let prepared = null
  try {
    prepared = await prepareFcm({ secret: provided, code, reviewId })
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

  /* For a booking code or a review, the app only counts as handled when a
     token tied to that same code or review took it: an admin install hearing
     about someone else's request must not silence that person's browser. A
     plain admin alert is the other way round: any app install that took it
     means the phone already showed it, so the browser copy is skipped. */
  const targeted = Boolean(code || reviewId)
  const appHandled = targeted
    ? Boolean(fcm && fcm.sentOwn > 0)
    : Boolean(fcm && fcm.sent > 0)

  if (appHandled) {
    webReason = 'app-handled'
  } else if (subs.length === 0) {
    webReason = 'no-subscriptions'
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
        subs.map(async (sub) => {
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
    fcm,
  })
}
