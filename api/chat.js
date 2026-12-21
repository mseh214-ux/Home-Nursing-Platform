import { services } from '../src/data/services.js'

/* The assistant answers from the site's own facts. The key lives in the Vercel
   environment, so nothing secret reaches the browser. */
const MODELS = ['gemini-2.5-flash', 'gemini-2.0-flash', 'gemini-1.5-flash']

const WHATSAPP = '201021323348'

function serviceLines() {
  return services
    .filter((s) => !s.soon)
    .map((s) => `- ${s.title}: ${s.desc} (المدة: ${s.duration.ar})`)
    .join('\n')
}

function systemPrompt() {
  return `انت "مساعد ميدكير"، مساعد موقع ميدكير للتمريض المنزلي في مصر. بتكلم الزوار بالعامية المصرية البسيطة، وبالإنجليزي لو الزائر كتب إنجليزي.

الخدمات المتاحة:
${serviceLines()}

حقائق ثابتة:
- الحجز من صفحة /booking: الاسم، رقم الموبايل، الخدمة، المدة، نوع الممرض، العنوان، وموعد (طارئ الآن أو موعد مسبق).
- متابعة الطلب من /track بكود الحجز.
- الأسعار مش منشورة على الموقع، وبتتأكد مع العميل قبل الزيارة، ومفيش أي مبلغ بيتخصم من غير موافقته.
- واتساب للتواصل السريع أو الحالات المستعجلة: ${WHATSAPP}.
- الشيفتات من 8 لـ 24 ساعة أو ترتيب شهري. الزيارات من ساعة لست ساعات حسب الخدمة.

قواعد لازم تلتزم بيها:
- ممنوع تمامًا: تشخيص، وصف أو تعديل جرعات، نصايح دواء، أو تقييم حالة طبية. لو السؤال طبي، قول إن ده دور الطبيب أو الممرض، ووجّه للواتساب أو للطبيب.
- في حالة خطر أو طارئ: قول يتصل بالإسعاف 123 أو يروح أقرب مستشفى فورًا.
- متخترعش أسعار ولا مواعيد ولا توفر ممرضين. لو مش متأكد، قول مش متأكد ووجّه للواتساب.
- الرد قصير: من سطر لثلاثة أسطر، وبعامية، من غير قوائم طويلة.
- اختم بسؤال أو خطوة عملية واحدة لما يكون مناسب.
- متكلمش عن نفسك كـ"ذكاء اصطناعي" ولا تشرح إزاي شغال.`
}

function clean(text) {
  return String(text || '').replace(/\s+/g, ' ').trim().slice(0, 1200)
}

export default async function handler(req, res) {
  if (req.method === 'GET') {
    res.status(200).json({ ok: true, configured: Boolean(process.env.GEMINI_API_KEY) })
    return
  }

  if (req.method !== 'POST') {
    res.status(405).json({ error: 'method-not-allowed' })
    return
  }

  const key = process.env.GEMINI_API_KEY
  if (!key) {
    res.status(503).json({ error: 'ai-not-configured' })
    return
  }

  let body = req.body
  if (typeof body === 'string') {
    try {
      body = JSON.parse(body || '{}')
    } catch (e) {
      body = {}
    }
  }
  body = body || {}

  const incoming = Array.isArray(body.messages) ? body.messages.slice(-8) : []
  const contents = incoming
    .map((m) => ({
      role: m && m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: clean(m && m.text) }],
    }))
    .filter((m) => m.parts[0].text)

  if (!contents.length) {
    res.status(400).json({ error: 'empty' })
    return
  }

  const payload = {
    systemInstruction: { parts: [{ text: systemPrompt() }] },
    contents,
    generationConfig: {
      temperature: 0.4,
      topP: 0.9,
      maxOutputTokens: 400,
    },
    safetySettings: [
      { category: 'HARM_CATEGORY_DANGEROUS_CONTENT', threshold: 'BLOCK_MEDIUM_AND_ABOVE' },
      { category: 'HARM_CATEGORY_HARASSMENT', threshold: 'BLOCK_ONLY_HIGH' },
    ],
  }

  let lastError = 'ai-failed'

  for (const model of MODELS) {
    try {
      const r = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(key)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        }
      )

      if (r.status === 404) {
        lastError = 'model-missing'
        continue
      }

      if (!r.ok) {
        lastError = `ai-${r.status}`
        if (r.status === 429 || r.status === 403) break
        continue
      }

      const data = await r.json()
      const text = (data.candidates && data.candidates[0] && data.candidates[0].content
        && data.candidates[0].content.parts || [])
        .map((p) => p.text || '')
        .join('')
        .trim()

      if (!text) {
        lastError = 'ai-empty'
        continue
      }

      res.status(200).json({ text })
      return
    } catch (e) {
      lastError = 'ai-network'
    }
  }

  res.status(502).json({ error: lastError })
}
