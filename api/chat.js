import { services } from '../src/data/services.js'

/* The assistant answers from the site's own facts. The key lives in the Vercel
   environment, so nothing secret reaches the browser. */
const MODELS = ['gemini-3.5-flash-lite', 'gemini-flash-lite-latest', 'gemini-2.5-flash-lite', 'gemini-flash-latest']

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
- الحجز من صفحة /booking: الاسم، رقم الموبايل، عمر المريض، الخدمة، المدة، نوع الممرض، العنوان، وموعد (طارئ الآن أو موعد مسبق).
- متابعة الطلب من /track بكود الطلب.
- أسعار البداية ظاهرة على صفحة كل خدمة، والسعر النهائي بيتأكد مع المريض قبل الزيارة حسب المدة والمنطقة، ومفيش أي مبلغ بيتخصم من غير موافقته.
- واتساب للتواصل السريع أو الحالات المستعجلة: ${WHATSAPP}.
- مواعيد العمل 24 ساعة، والموقع بيستقبل طلبات في أي وقت.
- الإلغاء متاح قبل الموعد بـ48 ساعة على الأقل، من صفحة /track بكود الطلب أو على واتساب.
- الدفع كاش للممرض أو الممرضة وقت الزيارة، ومفيش دفع أونلاين على الموقع.
- مفيش صفحة فريق منشورة على الموقع دلوقتي؛ لو حد سأل عن الفريق وجّهه للواتساب.
- الشيفتات من 8 لـ 24 ساعة أو ترتيب شهري. الزيارات من ساعة لست ساعات حسب الخدمة.
- مناطق التغطية: مدينة نصر ومركز كوم حمادة (البحيرة). أي منطقة تانية: قول إنك مش متأكد واطلب منه يتواصل على الواتساب عشان نتأكد، ومتقولش إننا بنغطيها.
- صفحات الموقع: /booking للحجز، /track لمتابعة الطلب، /review للتقييمات، /rights لحقوق وواجبات المريض والشكاوى، /privacy للخصوصية، /faq للأسئلة الشائعة. مفيش صفحة /team منشورة دلوقتي.

قواعد لازم تلتزم بيها:
- ممنوع تمامًا: تشخيص، وصف أو تعديل جرعات، نصايح دواء، أو تقييم حالة طبية. لو السؤال طبي، قول إن ده دور الطبيب أو الممرض، ووجّه للواتساب أو للطبيب.
- في حالة خطر أو طارئ: قول يتصل بالإسعاف 123 أو يروح أقرب مستشفى فورًا.
- متخترعش أسعار ولا مواعيد ولا توفر ممرضين ولا مناطق تغطية ولا خدمات. لو مش متأكد، قول مش متأكد ووجّه للواتساب. ومتقولش أبدًا إننا بنقدم خدمة في مكان أو تخصص مش مذكور في الحقائق اللي فوق.
- الرد قصير: من سطر لثلاثة أسطر، وبعامية، من غير قوائم طويلة.
- اختم بسؤال أو خطوة عملية واحدة لما يكون مناسب.
- متكلمش عن نفسك كـ"ذكاء اصطناعي" ولا تشرح إزاي شغال.
- لو الزائر سلّم أو قال كلام عام (زي "عامل إيه" أو "صباح الخير")، رد بتحية قصيرة ودودة واسأله نقدر نساعده في إيه، ولو مناسب اذكر إننا تمريض منزلي.
- لو سأل عن حاجة ملهاش علاقة بخدماتنا، اعتذر بجملة قصيرة ووجّهه لخدماتنا أو للواتساب.
- متكررش الترحيب الطويل في كل رسالة، ومتسألش عن بيانات شخصية.`
}

/* Only a fixed topic label ever reaches Google. Visitor text, names, phone
   numbers, bookings and anything medical stay on our side, so the free API is
   never handed personal or clinical content. */
const TOPICS = [
  'الخدمات',
  'إزاي أحجز',
  'مدة الخدمة',
  'الشيفتات',
  'متابعة الطلب',
  'الأسعار',
  'التواصل',
  'التقييمات',
  'حقوق المريض',
  'الخصوصية',
]

function topicPrompt(topic) {
  const facts = {
    الخدمات: `الخدمات المتاحة:\n${serviceLines()}`,
    'إزاي أحجز': 'الحجز من صفحة /booking: الاسم، الموبايل، الخدمة، المدة، نوع الممرض، العنوان، وموعد (طارئ الآن أو موعد مسبق). بعد الإرسال بيوصلك كود حجز تتابع بيه الطلب من /track.',
    'مدة الخدمة': 'الزيارة من ساعة لست ساعات حسب الخدمة، والشيفتات من 8 لـ 24 ساعة أو ترتيب شهري.',
    الشيفتات: 'الشيفتات والرعاية المستمرة: تمريض مع المريض من 8 لـ 24 ساعة، أو ترتيب شهري. الحجز من /booking وبتختار مدة الشيفت.',
    'متابعة الطلب': 'متابعة الطلب من /track بكود الحجز اللي وصلك بعد إرسال الطلب.',
    الأسعار: 'أسعار البداية ظاهرة على صفحة كل خدمة، والسعر النهائي بيتأكد مع المريض قبل الزيارة حسب المدة والمنطقة، ومفيش أي مبلغ بيتخصم من غير موافقته.',
    التواصل: `واتساب أو تليفون: ${WHATSAPP}.`,
    التقييمات: 'تقييمات العملاء موجودة في صفحة /review، وأي عميل يقدر يقيّم الخدمة بعد ما تخلص.',
    'حقوق المريض': 'حقوق واجبات المريض وسياسة الرعاية موجودين في صفحة /rights، وفيها نموذج للشكاوى والاقتراحات.',
    الخصوصية: 'سياسة الخصوصية موجودة في صفحة /privacy.',
  }

  return facts[topic] || ''
}

export default async function handler(req, res) {
  if (req.method === 'GET') {
    res.status(200).json({ ok: true, configured: Boolean(process.env.GEMINI_API_KEY), topics: TOPICS })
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

  /* the visitor's own words, newest last: [{ role: 'user' | 'model', text }] */
  const messages = Array.isArray(body.messages)
    ? body.messages
        .slice(-8)
        .map((m) => ({
          role: m && m.role === 'model' ? 'model' : 'user',
          text: String((m && m.text) || '').slice(0, 600).trim(),
        }))
        .filter((m) => m.text)
    : []

  const topic = String(body.topic || '').trim()
  if (!messages.length && !TOPICS.includes(topic)) {
    res.status(400).json({ error: 'unknown-topic' })
    return
  }

  const contents = messages.length
    ? messages.map((m) => ({ role: m.role, parts: [{ text: m.text }] }))
    : [
        {
          role: 'user',
          parts: [
            {
              text: `اكتب رد قصير (سطرين لتلاتة) بالعامية المصرية عن الموضوع ده، من الحقائق دي بس:\n${topicPrompt(topic)}`,
            },
          ],
        },
      ]

  const payload = {
    systemInstruction: { parts: [{ text: systemPrompt() }] },
    contents,
    generationConfig: {
      temperature: 0.35,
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
      const text = ((data.candidates && data.candidates[0] && data.candidates[0].content
        && data.candidates[0].content.parts) || [])
        .map((p) => p.text || '')
        .join('')
        .trim()

      if (!text) {
        lastError = 'ai-empty'
        continue
      }

      res.status(200).json({ text, topic: topic || null })
      return
    } catch (e) {
      lastError = 'ai-network'
    }
  }

  res.status(502).json({ error: lastError })
}
