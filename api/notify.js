import crypto from 'node:crypto'
import webpush from 'web-push'

/* public half of the VAPID key pair; the private half is VAPID_PRIVATE_KEY in Vercel */
const VAPID_PUBLIC_KEY =
  'BJS-vutGeKhe-ibr1VN2qNXha7VVdOIRKpsP22teKRReKu_5zDefwGGnqlmwD7By80mPHjtYt-MPwcGEwe29alU'

/* sha256 of the shared secret the Supabase trigger sends in x-notify-secret.
   Only the hash lives here, so the secret itself stays out of the public repo
   and out of the environment variables. */
const SECRET_SHA256 = 'e65803c0579376117348bfd48960fcd0d5ea3d56f8203128d948bb2ddd18a88e'

/* Sends a web push to every saved subscription.
   Called by the Supabase trigger on a new booking, with the shared secret header. */
export default async function handler(req, res) {
  if (req.method === 'GET') {
    res.status(200).json({ ok: true, version: 2, vapid: Boolean(process.env.VAPID_PRIVATE_KEY) })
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

  const privateKey = process.env.VAPID_PRIVATE_KEY
  if (!privateKey) {
    res.status(500).json({ error: 'vapid-missing' })
    return
  }

  try {
    webpush.setVapidDetails('mailto:Mseh214@gmail.com', VAPID_PUBLIC_KEY, privateKey)
  } catch (e) {
    res.status(500).json({ error: 'vapid-invalid' })
    return
  }

  const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {}
  const subs = Array.isArray(body.subs) ? body.subs : []

  if (subs.length === 0) {
    res.status(200).json({ sent: 0, failed: 0, reason: 'no-subscriptions' })
    return
  }

  const payload = JSON.stringify({
    title: body.title || 'Medcare',
    body: body.body || '',
    url: body.url || '/admin',
  })

  let sent = 0
  let failed = 0

  await Promise.all(
    subs.map(async (sub) => {
      try {
        await webpush.sendNotification(
          { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
          payload
        )
        sent += 1
      } catch (e) {
        failed += 1
      }
    })
  )

  res.status(200).json({ sent, failed })
}
