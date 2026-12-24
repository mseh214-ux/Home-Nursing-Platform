import { serviceLabel } from './serviceLabel'

/* رسايل الواتساب الجاهزة: التأكيد والتذكير. مصدر واحد يستخدمه صف الحجز
   في اللوحة وشاشة «حجز جديد». */

/* a local number becomes an international one: 01001234567 -> 201001234567 */
export function waNumber(phone) {
  const digits = String(phone || '').replace(/\D/g, '')
  if (!digits) return ''
  if (digits.startsWith('20')) return digits
  if (digits.startsWith('0')) return `20${digits.slice(1)}`
  return `20${digits}`
}

/* الموعد بشكل مقروء: 2026-12-21 + 17:00 -> "السبت 21/12 · 5:00 م" */
const AR_DAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت']

export function appointmentText(booking) {
  const rawDate = String(booking.scheduled_date || '')
  const rawTime = String(booking.scheduled_time || '')
  let out = ''

  if (/^\d{4}-\d{2}-\d{2}$/.test(rawDate)) {
    const [y, m, d] = rawDate.split('-').map(Number)
    const dt = new Date(y, m - 1, d)
    const day = AR_DAYS[dt.getDay()] || ''
    out = `${day} ${d}/${m}`
  } else if (rawDate) {
    out = rawDate
  }

  const t = rawTime.match(/^(\d{1,2}):(\d{2})/)
  if (t) {
    let h = Number(t[1])
    const suffix = h >= 12 ? 'م' : 'ص'
    if (h === 0) h = 12
    else if (h > 12) h -= 12
    out = out ? `${out} · ${h}:${t[2]} ${suffix}` : `${h}:${t[2]} ${suffix}`
  } else if (rawTime) {
    out = out ? `${out} · ${rawTime}` : rawTime
  }

  return out || 'حسب الاتفاق'
}

/* رسايل الواتساب: سطر عريض واحد للعنوان، وبعده التفاصيل سادة.
   من غير إيموجي على كل سطر، ومن غير أي تفاصيل طبية. */
const WA_SIGN = 'ميدكير | للتمريض المنزلي'

/* تأكيد الحجز */
export function confirmLink(booking) {
  const text = [
    '*تم تأكيد حجزك*',
    '',
    `الموعد: ${appointmentText(booking)}`,
    `الخدمة: ${serviceLabel(booking.service)}`,
    `الاسم: ${booking.name || '-'}`,
    `كود الطلب: ${booking.code || '-'}`,
    '',
    'لو محتاج تعدّل أو تلغي، رد على الرسالة دي وهنظبطها.',
    '',
    WA_SIGN,
  ].join('\n')
  return `https://wa.me/${waNumber(booking.phone)}?text=${encodeURIComponent(text)}`
}

/* تذكير قبل الموعد: النسخة الرسمية اللي المستخدم اختارها */
export function remindLink(booking) {
  const text = [
    '*تذكير بموعد الزيارة*',
    '',
    `الموعد: ${appointmentText(booking)}`,
    `الخدمة: ${serviceLabel(booking.service)}`,
    `كود الطلب: ${booking.code || '-'}`,
    '',
    'يسعدنا خدمتك، وسيصل الممرض في الموعد المتفق عليه. لأي استفسار أو تعديل، تواصلوا معنا عبر هذه الرسالة أو على واتساب الموقع.',
    '',
    WA_SIGN,
  ].join('\n')
  return `https://wa.me/${waNumber(booking.phone)}?text=${encodeURIComponent(text)}`
}

/* طلب التقييم بعد الزيارة: نص عام، من غير أي وعود أو أسعار */
export function reviewAskLink(booking) {
  const link = `${window.location.origin}/review`
  const text = `شكرًا لتعاملك مع ميدكير.\nرأيك يهمنا ويساعدنا نحسّن الخدمة.\nقيّم الخدمة من هنا:\n${link}`
  return `https://wa.me/${waNumber(booking.phone)}?text=${encodeURIComponent(text)}`
}
