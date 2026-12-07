import webpush from 'web-push'

/* public half of the VAPID key pair; the private half is VAPID_PRIVATE_KEY in Vercel */
const VAPID_PUBLIC_KEY =
  'BJS-vutGeKhe-ibr1VN2qNXha7VVdOIRKpsP22teKRReKu_5zDefwGGnqlmwD7By80mPHjtYt-MPwcGEwe29alU'

/* Sends a web push to every saved subscription.
   Called by the Supabase trigger on a new booking, with the shared secret header. */
export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'method-not-allowed' })
    return
  }

  const secret = process.env.NOTIFY_SECRET
  if (!secret || req.headers['x-notify-secret'] !== secret) {
    res.status(401).json({ error: 'unauthorized' })
    return
  }

  const privateKey = process.env.VAPID_PRIVATE_KEY
  if (!privateKey) {
    res.status(500).json({ error: 'vapid-keys-missing' })
    return
  }

  const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {}
  const subs = Array.isArray(body.subs) ? body.subs : []

  if (subs.length === 0) {
    res.status(200).json({ sent: 0, failed: 0, reason: 'no-subscriptions' })
    return
  }

  webpush.setVapidDetails('mailto:Mseh214@gmail.com', VAPID_PUBLIC_KEY, privateKey)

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
