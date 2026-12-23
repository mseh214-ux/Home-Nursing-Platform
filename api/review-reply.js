/* The site writes the management's reply to a review itself: a short formal
   answer in the review's own language. A four or five star review is answered
   straight away; anything lower waits in the admin panel as a draft, so no
   answer goes out before a person has read it. The key stays on the server. */

const MODELS = ['gemini-3.5-flash-lite', 'gemini-flash-lite-latest', 'gemini-2.5-flash-lite', 'gemini-flash-latest']

const SUPABASE_URL =
  process.env.VITE_SUPABASE_URL || 'https://ddemrmelqrelbikhzoxd.supabase.co'
const SUPABASE_KEY =
  process.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  'sb_publishable_5REeJUkChR3LNUQSyByrEw_cyLGHTMe'

function systemPrompt() {
  return `انت بتكتب الردود الرسمية باسم إدارة "ميدكير" (شركة تمريض منزلي في مصر) على تقييمات العملاء على موقعها.

القواعد:
- اللغة العربية الفصحى، رسمية ومهنية، من غير عامية ومن غير مبالغة.
- جملة أو جملتين قصيرتين، من غير إيموجي ومن غير تعداد ومن غير توقيع (الاسم واللوجو ظاهرين فوق الرد).
- اقرأ نص التقييم وردّ على اللي اتقال فيه بالتحديد: اذكر السبب اللي خلّى العميل يقيّم كده بكلماتك (زي الالتزام بالميعاد، أو التعامل، أو التأخير، أو النظافة).
- ممنوع رد عام يصلح لأي تقييم، وممنوع تبدأ بنفس الصيغة كل مرة.
- لو التقييم إيجابي: اشكر العميل على النقطة اللي ذكرها وتمنّ له ولأسرته الصحة.
- لو التقييم سلبي: اعتذر عن المشكلة نفسها اللي ذكرها من غير تبرير، قول إن الملاحظة هتتراجع، واطلب منه يتواصل معانا على واتساب الموقع عشان نحل الموضوع.
- ممنوع تخترع أي تفاصيل (اسم ممرض، تاريخ، سعر، خصم، تعويض) وممنوع توعد بحاجة مادية.
- ممنوع تتكلم عن توفر الخدمات أو أسعارها أو مدتها أو مواعيدها أو سياسات الشركة: المعلومات دي مش عندك. لو التقييم بيسأل عن حاجة منها، قول إن الفريق هيتواصل معاه بالتفاصيل.
- ممنوع تكتب أرقام هواتف أو إيميلات أو لينكات، وممنوع توعد بميعاد محدد (استخدم "في أقرب وقت" بس).
- ممنوع أي كلام طبي أو تشخيص.
- لو نص التقييم إنجليزي، اكتب الرد بالإنجليزي بنفس الرسمية.
- رجّع نص الرد بس، من غير أي حاجة قبله أو بعده.`
}

async function askGemini(key, review) {
  const userText = `التقييم: ${review.rating} من 5
اسم صاحب التقييم: ${review.name || 'غير مذكور'}
نص التقييم: ${review.comment || '(بدون نص)'}`

  const payload = {
    systemInstruction: { parts: [{ text: systemPrompt() }] },
    contents: [{ role: 'user', parts: [{ text: userText }] }],
    generationConfig: { temperature: 0.6, maxOutputTokens: 400 },
  }

  for (const model of MODELS) {
    try {
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${key}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        }
      )

      if (!response.ok) continue

      const data = await response.json()
      const text =
        data &&
        data.candidates &&
        data.candidates[0] &&
        data.candidates[0].content &&
        data.candidates[0].content.parts &&
        data.candidates[0].content.parts.map((part) => part.text || '').join('')

      if (text && text.trim()) return text.trim()
    } catch (error) {
      /* try the next model */
    }
  }

  return ''
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.status(405).json({ ok: false })
    return
  }

  const key = process.env.GEMINI_API_KEY
  if (!key) {
    res.status(200).json({ ok: false, reason: 'not-configured' })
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

  const id = String(body.reviewId || '').trim()
  /* the admin panel asks for the text and saves it itself with its own
     session; only the automatic path writes through the function */
  const manual = body.mode === 'manual'
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
    res.status(400).json({ ok: false })
    return
  }

  const headers = {
    apikey: SUPABASE_KEY,
    Authorization: `Bearer ${SUPABASE_KEY}`,
    'Accept-Profile': 'public',
  }

  let review = null
  try {
    const response = await fetch(
      `${SUPABASE_URL}/rest/v1/reviews?id=eq.${id}&select=id,name,rating,comment,admin_reply,admin_reply_draft`,
      { headers }
    )
    const rows = response.ok ? await response.json() : []
    review = Array.isArray(rows) ? rows[0] : null
  } catch (error) {
    review = null
  }

  if (!review) {
    res.status(200).json({ ok: false, reason: 'not-found' })
    return
  }

  if (review.admin_reply || review.admin_reply_draft) {
    res.status(200).json({ ok: true, skipped: true })
    return
  }

  const text = await askGemini(key, review)
  if (!text) {
    res.status(200).json({ ok: false, reason: 'no-answer' })
    return
  }

  const draft = Number(review.rating) <= 3

  if (manual) {
    res.status(200).json({ ok: true, draft, text })
    return
  }

  try {
    await fetch(`${SUPABASE_URL}/rest/v1/rpc/auto_reply_to_review`, {
      method: 'POST',
      headers: {
        ...headers,
        'Content-Type': 'application/json',
        'Content-Profile': 'public',
      },
      body: JSON.stringify({
        p_review_id: id,
        p_text: text.slice(0, 600),
        p_draft: draft,
      }),
    })
  } catch (error) {
    res.status(200).json({ ok: false, reason: 'save-failed' })
    return
  }

  res.status(200).json({ ok: true, draft, text })
}
