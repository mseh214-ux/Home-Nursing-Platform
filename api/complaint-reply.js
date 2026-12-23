/* The management's answer to a complaint, written by the site itself: a short
   formal reply that answers what the person actually wrote. The admin panel
   asks for the text and decides what to do with it (publish, edit, clear), so
   nothing goes out to the person before a human has read it.
   The key stays on the server, like the review answers. */

import { services } from '../src/data/services.js'

const MODELS = ['gemini-3.5-flash-lite', 'gemini-flash-lite-latest', 'gemini-2.5-flash-lite', 'gemini-flash-latest']

const SUPABASE_URL =
  process.env.VITE_SUPABASE_URL || 'https://ddemrmelqrelbikhzoxd.supabase.co'
const SUPABASE_KEY =
  process.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  'sb_publishable_5REeJUkChR3LNUQSyByrEw_cyLGHTMe'

const KIND_LABEL = {
  complaint: 'شكوى',
  inquiry: 'استفسار',
  support: 'طلب دعم',
}

/* the only facts the answer may use: the services the site actually offers,
   and whether each one is open for booking or still «قريبًا» */
async function soonSlugs() {
  try {
    const response = await fetch(`${SUPABASE_URL}/rest/v1/rpc/public_service_status`, {
      method: 'POST',
      headers: {
        apikey: SUPABASE_KEY,
        Authorization: `Bearer ${SUPABASE_KEY}`,
        'Content-Type': 'application/json',
        'Accept-Profile': 'public',
        'Content-Profile': 'public',
      },
      body: '{}',
    })
    if (!response.ok) return null
    const data = await response.json()
    return Array.isArray(data && data.soon) ? data.soon : null
  } catch (error) {
    return null
  }
}

/* حالة كل خدمة بتيجي من إعدادات الموقع؛ لو القراءة فشلت بنرجع للي في الكود */
function serviceFacts(soon) {
  return services
    .map((service) => {
      const isSoon = soon ? soon.includes(service.slug) : Boolean(service.soon)
      const state = isSoon ? 'قريبًا (مش متاحة للحجز)' : 'متاحة للحجز'
      return `- ${service.title} — ${state}`
    })
    .join('\n')
}

function systemPrompt(soon) {
  return `انت بتكتب الردود الرسمية باسم إدارة "ميدكير" (شركة تمريض منزلي في مصر) على الشكاوى والاستفسارات اللي بتيجي من موقعها.

القواعد الأساسية:
- اللغة العربية الفصحى، رسمية ومهنية، من غير عامية ومن غير مبالغة.
- جملتين أو تلاتة قصيرة، من غير إيموجي ومن غير تعداد ومن غير توقيع (الاسم واللوجو ظاهرين فوق الرد).
- اقرأ نص الرسالة وردّ على اللي اتقال فيها بالتحديد، وممنوع رد عام يصلح لأي رسالة.
- لو شكوى عن تأخير أو تقصير: اعتذر عن المشكلة نفسها من غير تبرير، وقول إنها هتتراجع مع الفريق المسؤول.
- ممنوع أي كلام طبي أو تشخيص أو نصيحة دوائية.

ممنوعات صارمة (لو خالفتها الرد يعتبر غلط):
- ممنوع تقول إن أي خدمة متاحة أو غير متاحة في أي منطقة، وممنوع تتكلم عن التوفر أو الأسعار أو المدة أو المواعيد أو سياسات الشركة أو التعويض. المعلومات دي مش عندك.
- ممنوع تخترع أي معلومة مش موجودة في قائمة الخدمات اللي تحت.
- ممنوع تكتب أرقام هواتف أو إيميلات أو لينكات أو أسماء ممرضين.
- ممنوع توعد بميعاد محدد (ساعة، النهاردة، بكرة، خلال يوم). استخدم "في أقرب وقت" بس.
- لو السؤال محتاج معلومة مش عندك (توفر خدمة في منطقة، سعر، مدة، موعد، تفاصيل تشغيلية): متجاوبش من دماغك، وقول إن الفريق هيراجع الطلب وهيرجعله بالتفاصيل.

قائمة خدمات الموقع الحقيقية (دي كل اللي عندك، وممنوع تضيف عليها):
${serviceFacts(soon)}

طريقة الرد على الاستفسار عن خدمة:
- لو الخدمة اللي بيسأل عنها موجودة في القائمة ومكتوب "متاحة للحجز": قول إن الخدمة ضمن خدمات الشركة، وإن الفريق هيتواصل معاه لتأكيد التفاصيل والتوفر في منطقته.
- لو الخدمة مكتوب عليها "قريبًا (مش متاحة للحجز)": وضّح بوضوح إنها لسه مش متاحة للحجز، وإن الفريق هيرجعله أول ما تتاح. ممنوع تمامًا تقول إنها متاحة أو تشرح مدتها.
- لو الخدمة مش في القائمة خالص: قول إنها مش من الخدمات المعروضة حاليًا على الموقع، والفريق هيراجع الطلب ويرجعله.

- لو نص الرسالة إنجليزي، اكتب الرد بالإنجليزي بنفس الرسمية.
- رجّع نص الرد بس، من غير أي حاجة قبله أو بعده.`
}

async function askGemini(key, complaint) {
  const userText = `نوع الطلب: ${KIND_LABEL[complaint.kind] || 'شكوى'}
اسم صاحب الشكوى: ${complaint.name || 'غير مذكور'}
${complaint.booking_code ? `كود الحجز المرتبط: ${complaint.booking_code}` : 'من غير كود حجز'}
نص الشكوى: ${complaint.message || '(بدون نص)'}`

  const payload = {
    systemInstruction: { parts: [{ text: systemPrompt(await soonSlugs()) }] },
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

  const id = String(body.complaintId || '').trim()
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
    res.status(400).json({ ok: false })
    return
  }

  /* the complaint is read with the caller's own session: only an admin can
     see it, so nobody else can pull text out of this endpoint */
  const token = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '')
  if (!token) {
    res.status(401).json({ ok: false })
    return
  }

  let complaint = null
  try {
    const response = await fetch(
      `${SUPABASE_URL}/rest/v1/complaints?id=eq.${id}&select=id,name,kind,booking_code,message,reply,reply_draft`,
      {
        headers: {
          apikey: SUPABASE_KEY,
          Authorization: `Bearer ${token}`,
          'Accept-Profile': 'public',
        },
      }
    )
    const rows = response.ok ? await response.json() : []
    complaint = Array.isArray(rows) ? rows[0] : null
  } catch (error) {
    complaint = null
  }

  if (!complaint) {
    res.status(200).json({ ok: false, reason: 'not-found' })
    return
  }

  if (complaint.reply) {
    res.status(200).json({ ok: true, skipped: true })
    return
  }

  const text = await askGemini(key, complaint)
  if (!text) {
    res.status(200).json({ ok: false, reason: 'no-answer' })
    return
  }

  res.status(200).json({ ok: true, text: text.slice(0, 1200) })
}
