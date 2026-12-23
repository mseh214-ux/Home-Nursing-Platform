import crypto from 'node:crypto'
import webpush from 'web-push'
import { sendFcm } from './_fcm.js'

/* public half of the VAPID key pair; the private half is VAPID_PRIVATE_KEY in Vercel */
const VAPID_PUBLIC_KEY =
  'BJS-vutGeKhe-ibr1VN2qNXha7VVdOIRKpsP22teKRReKu_5zDefwGGnqlmwD7By80mPHjtYt-MPwcGEwe29alU'

/* sha256 of the shared secret the Supabase trigger sends in x-notify-secret.
   Only the hash lives here, so the secret itself stays out of the public repo
   and out of the environment variables. */
const SECRET_SHA256 = 'e65803c0579376117348bfd48960fcd0d5ea3d56f8203128d948bb2ddd18a88e'

/* Sends the notification twice over: web push to every browser subscription in
   the payload, and Firebase Cloud Messaging to the app tokens saved through
   /api/fcm-register. The app gets its own token audience: a booking code or a
   review id reaches only that code's or review's devices, and a plain alert
   (a new booking) reaches the installs that asked for admin alerts.
   Called by the Supabase triggers with the shared secret header. */
export default async function handler(req, res) {
  if (req.method === 'GET') {
    res.status(200).json({
      ok: true,
      version: 3,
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

  let sent = 0
  let failed = 0
  let webReason = ''

  if (subs.length === 0) {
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

  let fcm
  try {
    fcm = await sendFcm({ secret: provided, title, body: text, url, code, reviewId })
  } catch (error) {
    fcm = { sent: 0, failed: 0, reason: 'error' }
  }

  res.status(200).json({
    sent,
    failed,
    ...(webReason ? { reason: webReason } : {}),
    fcm,
  })
}
