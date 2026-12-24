/* The Android app posts its Firebase token here after the first launch and
   whenever Firebase rotates it. The token is written through a
   security-definer function, so the table itself stays closed to everyone.
   An optional booking code or review id scopes the token to that one thing. */

const SUPABASE_URL =
  process.env.VITE_SUPABASE_URL || 'https://ddemrmelqrelbikhzoxd.supabase.co'
const SUPABASE_KEY =
  process.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  'sb_publishable_5REeJUkChR3LNUQSyByrEw_cyLGHTMe'

export default async function handler(req, res) {
  if (req.method === 'GET') {
    res.status(200).json({ ok: true, version: 1 })
    return
  }

  if (req.method !== 'POST') {
    res.status(405).json({ ok: false, error: 'method-not-allowed' })
    return
  }

  let body = req.body
  if (typeof body === 'string') {
    try {
      body = JSON.parse(body || '{}')
    } catch (error) {
      body = {}
    }
  }
  body = body || {}

  const token = String(body.token || '').trim()
  const platform = String(body.platform || 'android').trim().slice(0, 20)
  const code = body.code ? String(body.code).trim().slice(0, 40) : null
  const reviewId = body.reviewId ? String(body.reviewId).trim() : null

  if (token.length < 40 || token.length > 4096 || !/^[A-Za-z0-9_:.-]+$/.test(token)) {
    res.status(400).json({ ok: false, error: 'invalid-token' })
    return
  }

  if (reviewId && !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(reviewId)) {
    res.status(400).json({ ok: false, error: 'invalid-review' })
    return
  }

  /* When the app sends the signed-in user's access token, the token is stored
     with that user's role, so an admin's phone receives admin alerts. Without
     it the device stays a guest device, which is what the app does today. */
  const bearer = String(req.headers.authorization || '')
  const userJwt = bearer.toLowerCase().startsWith('bearer ') ? bearer.slice(7).trim() : ''
  const asUser = userJwt.length > 40

  try {
    const response = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${asUser ? 'register_fcm_token_as_user' : 'register_fcm_token'}`, {
      method: 'POST',
      headers: {
        apikey: SUPABASE_KEY,
        Authorization: `Bearer ${asUser ? userJwt : SUPABASE_KEY}`,
        'Content-Type': 'application/json',
        'Content-Profile': 'public',
      },
      body: JSON.stringify(
        asUser
          ? { p_token: token, p_platform: platform }
          : {
              p_token: token,
              p_platform: platform,
              p_code: code,
              p_review_id: reviewId,
            }
      ),
    })

    if (!response.ok) {
      res.status(502).json({ ok: false, error: 'store-failed' })
      return
    }

    res.status(200).json({ ok: true, platform, role: asUser ? 'checked' : 'guest' })
  } catch (error) {
    res.status(502).json({ ok: false, error: 'store-failed' })
  }
}
