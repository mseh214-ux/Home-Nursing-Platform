import { useCallback, useEffect, useState } from 'react'
import { currentPushSubscription, enablePush, pushSupported, saveSubscription } from '../lib/push'
import { supabase } from '../lib/supabase.js'
import { useLang } from '../i18n'
import logoMark from '../assets/logo-mark.png'
import { serviceLabel } from '../lib/serviceLabel'
import { isAdminAccount } from '../lib/auth'
import { toast } from '../lib/toast'
import { docLink } from '../lib/uploads'
import {
  listBookings,
  setBookingStatus,
  deleteBooking,
  saveBookingNotes,
  listStatusEvents,
  saveBookingMoney,
  STATUSES,
  STATUS_LABEL,
} from '../lib/bookings'
import {
  clearReviewDraft,
  deleteReview,
  listAllReviews,
  publishReviewDraft,
  requestAutoReply,
  saveReviewDraft,
  setReviewApproved,
  setReviewReply,
} from '../lib/reviews'
import AdminBanners from './AdminBanners'
import AdminFinance from './AdminFinance'
import { addPayment, listPayments, removePayment } from '../lib/finance'

function formatWhen(value) {
  if (!value) return ''
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return ''
  const pad = (n) => String(n).padStart(2, '0')
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)} · ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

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
    `كود الحجز: ${booking.code || '-'}`,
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
    `كود الحجز: ${booking.code || '-'}`,
    '',
    'يسعدنا خدمتك، وسيصل الممرض في الموعد المتفق عليه. لأي استفسار أو تعديل، تواصلوا معنا عبر هذه الرسالة أو على واتساب الموقع.',
    '',
    WA_SIGN,
  ].join('\n')
  return `https://wa.me/${waNumber(booking.phone)}?text=${encodeURIComponent(text)}`
}

/* الحجز اللي لسه محتاج تأكيد أو تذكير: عنده موعد ومش متأكد ولا ملغي */
const canConfirm = (b) => Boolean(b.scheduled_date) && b.status !== 'cancelled' && b.status !== 'done'

/* the review request the admin sends on WhatsApp once the service is done */
function reviewAskLink(booking) {
  const link = `${window.location.origin}/review`
  const text = `شكرًا لتعاملك مع ميدكير.\nرأيك يهمنا ويساعدنا نحسّن الخدمة.\nقيّم الخدمة من هنا:\n${link}`
  return `https://wa.me/${waNumber(booking.phone)}?text=${encodeURIComponent(text)}`
}


/* الطوارئ شغالة طول ما الخدمة ما تمتش، وبعد كده بتفضل مسجلة إنها كانت طارئة */
const isUrgent = (b) => b.request_type === 'urgent' && b.status !== 'done'
const wasUrgent = (b) => b.request_type === 'urgent' && b.status === 'done'

/* the full booking, opened from the table: details, map, notes and the status log */
function BookingDetail({ booking, onClose, onNotesSaved }) {
  const { t } = useLang()
  const [events, setEvents] = useState(null)
  const [notes, setNotes] = useState(booking.admin_notes || '')
  const [saving, setSaving] = useState(false)
  const [money, setMoney] = useState({
    price: booking.price ?? '',
    urgent_fee: booking.urgent_fee ?? '',
    discount: booking.discount ?? '',
    paid_amount: booking.paid_amount ?? '',
    payment_method: booking.payment_method || '',
    payment_status: booking.payment_status || 'unpaid',
    nurse_name: booking.nurse_name || '',
    nurse_wage: booking.nurse_wage ?? '',
    extra_expenses: booking.extra_expenses ?? '',
    rating: booking.rating ?? '',
    refund_amount: booking.refund_amount ?? '',
    refund_status: booking.refund_status || '',
  })
  const [savingMoney, setSavingMoney] = useState(false)
  const [payments, setPayments] = useState([])
  const [newPayment, setNewPayment] = useState({ amount: '', method: 'cash', note: '' })
  const [savingPayment, setSavingPayment] = useState(false)

  useEffect(() => {
    let alive = true

    listPayments(booking.id)
      .then((rows) => {
        if (alive) setPayments(rows)
      })
      .catch(() => {})

    return () => {
      alive = false
    }
  }, [booking.id])

  useEffect(() => {
    let alive = true

    listStatusEvents(booking.id)
      .then((rows) => {
        if (alive) setEvents(rows)
      })
      .catch(() => {
        if (alive) setEvents([])
      })

    return () => {
      alive = false
    }
  }, [booking.id, booking.status])

  async function saveNotes() {
    setSaving(true)

    try {
      await saveBookingNotes(booking.id, notes)
      toast.success(t('الملاحظات اتحفظت'))
      onNotesSaved(notes)
    } catch (e) {
      toast.error(t('مش قادر أحفظ الملاحظات'), t('جرب تاني بعد شوية'))
    }

    setSaving(false)
  }

  async function recordPayment() {
    const amount = Number(newPayment.amount)
    if (!amount) return

    setSavingPayment(true)
    try {
      await addPayment({
        bookingId: booking.id,
        amount,
        method: newPayment.method,
        note: newPayment.note,
      })
      const rows = await listPayments(booking.id)
      setPayments(rows)
      const total = rows.reduce((sum, row) => sum + Number(row.amount || 0), 0)
      setMoney((prev) => ({ ...prev, paid_amount: total }))
      onMoneySaved({ paid_amount: total })
      setNewPayment({ amount: '', method: newPayment.method, note: '' })
      toast.success(t('الدفعة اتسجلت'))
    } catch (e) {
      toast.error(t('مش قادر أسجل الدفعة'))
    }
    setSavingPayment(false)
  }

  async function dropPayment(id) {
    try {
      await removePayment(id)
      const rows = await listPayments(booking.id)
      setPayments(rows)
      const total = rows.reduce((sum, row) => sum + Number(row.amount || 0), 0)
      setMoney((prev) => ({ ...prev, paid_amount: total }))
      onMoneySaved({ paid_amount: total })
    } catch (e) {
      toast.error(t('مش قادر أمسح الدفعة'))
    }
  }

  async function saveMoney() {
    setSavingMoney(true)

    try {
      await saveBookingMoney(booking.id, money)
      toast.success(t('بيانات الحساب اتحفظت'))
      onMoneySaved(money)
    } catch (e) {
      toast.error(t('مش قادر أحفظ بيانات الحساب'), t('جرب تاني بعد شوية'))
    }

    setSavingMoney(false)
  }

  const n = (v) => (v === '' || v === null || Number.isNaN(Number(v)) ? 0 : Number(v))
  const moneyTotal = n(money.price) + n(money.urgent_fee) - n(money.discount)
  const moneyLeft = moneyTotal - n(money.paid_amount)
  const moneyNet = moneyTotal - n(money.nurse_wage) - n(money.extra_expenses) - moneyTotal * 0.2

  const mapUrl =
    booking.lat && booking.lng
      ? `https://www.google.com/maps?q=${booking.lat},${booking.lng}`
      : ''

  return (
    <div
      className="booking-detail-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={t('تفاصيل الحجز')}
      onClick={onClose}
    >
      <div className="booking-detail" onClick={(e) => e.stopPropagation()}>
        <header className="booking-detail-head">
          <div>
            <span className="booking-detail-code" dir="ltr">{booking.code}</span>
            <small>{formatWhen(booking.created_at)}</small>
          </div>

          <button type="button" className="admin-out" onClick={onClose}>
            {t('إغلاق')}
          </button>
        </header>

        <div className="booking-detail-badges">
          <span className="booking-detail-status">
            {t(STATUS_LABEL[booking.status] || STATUS_LABEL.received)}
          </span>

          {isUrgent(booking) && (
            <span className="urgent-flag">{t('طارئ')}</span>
          )}

          {wasUrgent(booking) && (
            <span className="urgent-flag urgent-past">{t('كانت طارئة')}</span>
          )}
        </div>

        {booking.status === 'cancelled' && (
          <p className="booking-detail-cancel">
            {t('العميل ألغى الطلب')}
            {booking.cancel_reason ? ` — ${booking.cancel_reason}` : ''}
          </p>
        )}

        <dl className="booking-detail-facts">
          <div><dt>{t('الاسم')}</dt><dd>{booking.name}</dd></div>
          <div>
            <dt>{t('العمر')}</dt>
            <dd>{booking.patient_age || booking.patient_age === 0
              ? `${booking.patient_age} ${t('سنة')}`
              : '-'}</dd>
          </div>
          <div>
            <dt>{t('الهاتف')}</dt>
            <dd>
              <a href={`tel:${booking.phone}`} dir="ltr">{booking.phone}</a>
              <a
                className="admin-wa"
                href={`https://wa.me/${waNumber(booking.phone)}`}
                target="_blank"
                rel="noreferrer"
              >
                {t('واتساب')}
              </a>

              {canConfirm(booking) && (
                <>
                  <a
                    className="admin-wa admin-confirm-ask"
                    href={confirmLink(booking)}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {t('تأكيد الحجز')}
                  </a>
                  <a
                    className="admin-wa admin-remind-ask"
                    href={remindLink(booking)}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {t('تذكير قبل الموعد')}
                  </a>
                </>
              )}
            </dd>
          </div>
          <div><dt>{t('الخدمة')}</dt><dd>{serviceLabel(booking.service, t)}</dd></div>
          <div><dt>{t('المدة')}</dt><dd>{booking.duration || '-'}</dd></div>
          <div><dt>{t('نوع الممرض')}</dt><dd>{booking.nurse || '-'}</dd></div>
          <div>
            <dt>{t('نوع الطلب')}</dt>
            <dd>
              {booking.request_type === 'scheduled'
                ? t('موعد مسبق')
                : wasUrgent(booking)
                  ? t('كانت طارئة')
                  : t('طارئ الآن')}
            </dd>
          </div>
          {booking.scheduled_date && (
            <div>
              <dt>{t('التاريخ')}</dt>
              <dd dir="ltr">{booking.scheduled_date}</dd>
            </div>
          )}
          {booking.scheduled_date && booking.scheduled_time && (
            <div>
              <dt>{t('الوقت')}</dt>
              <dd dir="ltr">{booking.scheduled_time}</dd>
            </div>
          )}
          <div><dt>{t('العنوان')}</dt><dd>{booking.address || '-'}</dd></div>
          {booking.notes && <div><dt>{t('ملاحظات العميل')}</dt><dd>{booking.notes}</dd></div>}

          {Array.isArray(booking.documents) && booking.documents.length > 0 && (
            <div>
              <dt>{t('روشتة أو تحاليل')}</dt>
              <dd>
                <span className="booking-docs">
                  {booking.documents.map((doc, i) => (
                    <button
                      key={doc.path || i}
                      type="button"
                      className="booking-doc"
                      onClick={async () => {
                        const url = await docLink(doc.path)
                        if (url) window.open(url, '_blank', 'noopener')
                        else toast.error(t('مش قادر أفتح الملف'), t('جرب تاني بعد شوية'))
                      }}
                    >
                      <svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true" focusable="false">
                        <path d="M6 2h8l4 4v16H6z" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
                        <path d="M14 2v4h4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
                      </svg>
                      {doc.name || doc.path}
                    </button>
                  ))}
                </span>
              </dd>
            </div>
          )}
        </dl>

        {mapUrl && (
          <a className="booking-detail-map" href={mapUrl} target="_blank" rel="noreferrer">
            {t('اعرض موقع المريض على الخريطة')}
          </a>
        )}

        <div className="booking-money">
          <h4>{t('بيانات الحساب والتنفيذ')}</h4>

          <div className="booking-money-grid">
            {[
              ['price', t('سعر الخدمة')],
              ['urgent_fee', t('رسوم الطلب العاجل')],
              ['discount', t('الخصم')],
              ['paid_amount', t('المبلغ المدفوع')],
              ['nurse_wage', t('أجر الممرض')],
              ['extra_expenses', t('مصروفات إضافية')],
              ['refund_amount', t('المبلغ المسترد')],
              ['rating', t('تقييم العميل (١-٥)')],
            ].map(([key, label]) => (
              <label key={key}>
                <span>{label}</span>
                <input
                  type="number"
                  min="0"
                  step={key === 'rating' ? '1' : '0.01'}
                  value={money[key]}
                  onChange={(e) => setMoney({ ...money, [key]: e.target.value })}
                />
              </label>
            ))}

            <label>
              <span>{t('الممرض المسؤول')}</span>
              <input
                type="text"
                value={money.nurse_name}
                onChange={(e) => setMoney({ ...money, nurse_name: e.target.value })}
                placeholder={t('اسم الممرض اللي نفّذ الزيارة')}
              />
            </label>

            <label>
              <span>{t('طريقة الدفع')}</span>
              <select
                value={money.payment_method}
                onChange={(e) => setMoney({ ...money, payment_method: e.target.value })}
              >
                <option value="">-</option>
                <option value="cash">{t('كاش')}</option>
                <option value="wallet">{t('محفظة إلكترونية')}</option>
                <option value="card">{t('بطاقة')}</option>
                <option value="transfer">{t('تحويل')}</option>
              </select>
            </label>

            <label>
              <span>{t('حالة الدفع')}</span>
              <select
                value={money.payment_status}
                onChange={(e) => setMoney({ ...money, payment_status: e.target.value })}
              >
                <option value="unpaid">{t('غير مدفوع')}</option>
                <option value="partial">{t('مدفوع جزئيًا')}</option>
                <option value="paid">{t('مدفوع')}</option>
                <option value="refunded">{t('مسترد')}</option>
              </select>
            </label>

            <label>
              <span>{t('حالة الاسترداد')}</span>
              <select
                value={money.refund_status}
                onChange={(e) => setMoney({ ...money, refund_status: e.target.value })}
              >
                <option value="">-</option>
                <option value="requested">{t('مطلوب')}</option>
                <option value="approved">{t('معتمد')}</option>
                <option value="rejected">{t('مرفوض')}</option>
                <option value="done">{t('تم الاسترداد')}</option>
              </select>
            </label>
          </div>

          <p className="booking-money-sum">
            {t('الإجمالي')}: {moneyTotal} · {t('المتبقي')}: {moneyLeft} · {t('صافي الربح')}: {moneyNet}
          </p>

          <button type="button" className="main-button" onClick={saveMoney} disabled={savingMoney}>
            {savingMoney ? t('بيتحفظ...') : t('احفظ بيانات الحساب')}
          </button>

          <div className="booking-payments">
            <h5>{t('سجل الدفعات')}</h5>

            {payments.length > 0 && (
              <ul>
                {payments.map((row) => (
                  <li key={row.id}>
                    <strong dir="ltr">{Number(row.amount).toFixed(2)}</strong>
                    <span>{t(row.method === 'wallet' ? 'محفظة إلكترونية' : row.method === 'card' ? 'بطاقة' : row.method === 'transfer' ? 'تحويل' : 'كاش')}</span>
                    <small>{new Date(row.paid_at).toLocaleString('ar-EG')}</small>
                    <button type="button" onClick={() => dropPayment(row.id)}>✕</button>
                  </li>
                ))}
              </ul>
            )}

            <div className="booking-payment-form">
              <input
                type="number"
                min="0"
                step="0.01"
                placeholder={t('المبلغ')}
                value={newPayment.amount}
                onChange={(e) => setNewPayment({ ...newPayment, amount: e.target.value })}
              />
              <select
                value={newPayment.method}
                onChange={(e) => setNewPayment({ ...newPayment, method: e.target.value })}
              >
                <option value="cash">{t('كاش')}</option>
                <option value="wallet">{t('محفظة إلكترونية')}</option>
                <option value="card">{t('بطاقة')}</option>
                <option value="transfer">{t('تحويل')}</option>
              </select>
              <button type="button" onClick={recordPayment} disabled={savingPayment || !newPayment.amount}>
                {savingPayment ? t('بيسجل...') : t('سجل دفعة')}
              </button>
            </div>

            <p className="admin-finance-note">
              {t('المدفوع وحالة الدفع بيتحدثوا تلقائيًا مع كل دفعة تتسجل.')}
            </p>
          </div>
        </div>

        <div className="booking-detail-notes">
          <label htmlFor="admin-notes">{t('ملاحظات إدارية')}</label>
          <textarea
            id="admin-notes"
            rows="4"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder={t('ملاحظات داخلية تخص الفريق، مش بتظهر للعميل')}
          />
          <button
            type="button"
            className="main-button"
            onClick={saveNotes}
            disabled={saving}
          >
            {saving ? t('بيتحفظ...') : t('احفظ الملاحظات')}
          </button>
        </div>

        <div className="booking-detail-log">
          <h4>{t('سجل تغييرات الحالة')}</h4>

          {events === null ? (
            <p className="admin-empty">{t('بنجيب السجل...')}</p>
          ) : events.length === 0 ? (
            <p className="admin-empty">{t('مفيش تغييرات مسجلة.')}</p>
          ) : (
            <ol>
              {events.map((event) => (
                <li key={event.id}>
                  <strong>{t(STATUS_LABEL[event.status] || event.status)}</strong>
                  <small>{formatWhen(event.changed_at)}</small>
                  <span dir="ltr">{event.changed_by || '-'}</span>
                  {event.status === 'done' && booking.request_type === 'urgent' && (
                    <small className="log-urgent">{t('اتشالت حالة الطوارئ')}</small>
                  )}
                </li>
              ))}
            </ol>
          )}
        </div>
      </div>
    </div>
  )
}

/* A review left on a page the visitor closed before the minute was up never
   got its answer. Opening the panel finishes those, so no review sits without
   the management's reply. */
async function finishLateReplies(rows) {
  const now = Date.now()
  const late = (rows || [])
    .filter(
      (row) =>
        !row.admin_reply &&
        !row.admin_reply_draft &&
        row.created_at &&
        now - new Date(row.created_at).getTime() > 60 * 1000
    )
    .slice(0, 3)

  for (const row of late) {
    try {
      await requestAutoReply(row.id)
    } catch (e) {
      /* the next visit tries again */
    }
  }
}

/* تصدير الحجوزات: الملف بيتبني على السيرفر بمعادلات إكسل حقيقية
   (حجوزات + حسابات مالية + حسابات ممرضين + مؤشرات ورسوم + إعدادات)،
   ولو السيرفر وقع بنرجع لملف بسيط من المتصفح عشان التصدير ما يقفش. */
async function exportBookings(bookings) {
  const settings = {
    commission: Number(localStorage.getItem('medcare-commission') || 20),
    urgent_fee_pct: Number(localStorage.getItem('medcare-urgent-fee-pct') || 50),
    nurse_wage: Number(localStorage.getItem('medcare-nurse-wage') || 120),
  }

  try {
    const response = await fetch('/api/export', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ bookings, settings }),
    })

    if (!response.ok) throw new Error('export-failed')

    const blob = await response.blob()
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `حجوزات-ميدكير-${new Date().toISOString().slice(0, 10)}.xlsx`
    document.body.appendChild(link)
    link.click()
    link.remove()
    URL.revokeObjectURL(url)
    return
  } catch (error) {
    /* fall through to the browser build */
  }

  const rows = (bookings || []).map((b) => [
    b.code || '',
    b.name || '',
    b.phone || '',
    b.patient_age ?? '',
    serviceLabel(b.service),
    b.request_type === 'urgent' ? 'طلب عاجل' : 'موعد محدد',
    b.duration || '',
    b.nurse || '',
    b.address || '',
    b.scheduled_date || '',
    b.scheduled_time || '',
    STATUS_LABEL[b.status] || b.status || '',
    b.notes || '',
    b.admin_notes || '',
    b.created_at ? new Date(b.created_at).toLocaleString('ar-EG') : '',
  ])

  const headers = [
    'كود الحجز', 'الاسم', 'الموبايل', 'العمر', 'الخدمة', 'نوع الطلب', 'المدة',
    'الممرض', 'العنوان', 'التاريخ', 'الوقت', 'الحالة', 'ملاحظات', 'ملاحظات الإدارة',
    'تاريخ الطلب',
  ]

  const widths = [12, 18, 14, 7, 28, 12, 10, 10, 34, 12, 9, 16, 34, 24, 20]

  const { default: ExcelJS } = await import('exceljs')
  const book = new ExcelJS.Workbook()
  const sheet = book.addWorksheet('الحجوزات', {
    views: [{ rightToLeft: true, state: 'frozen', ySplit: 1 }],
  })

  sheet.addRow(headers)

  const head = sheet.getRow(1)
  head.height = 26
  head.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 11 }
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F5B84' } }
    cell.alignment = { horizontal: 'center', vertical: 'middle' }
    cell.border = {
      top: { style: 'thin', color: { argb: 'FFD6E2EA' } },
      left: { style: 'thin', color: { argb: 'FFD6E2EA' } },
      bottom: { style: 'thin', color: { argb: 'FFD6E2EA' } },
      right: { style: 'thin', color: { argb: 'FFD6E2EA' } },
    }
  })

  rows.forEach((values) => {
    const row = sheet.addRow(values)
    row.height = 42
    row.eachCell((cell) => {
      cell.alignment = { horizontal: 'right', vertical: 'middle', wrapText: true }
      cell.border = {
        top: { style: 'thin', color: { argb: 'FFD6E2EA' } },
        left: { style: 'thin', color: { argb: 'FFD6E2EA' } },
        bottom: { style: 'thin', color: { argb: 'FFD6E2EA' } },
        right: { style: 'thin', color: { argb: 'FFD6E2EA' } },
      }
    })
  })

  widths.forEach((width, index) => {
    sheet.getColumn(index + 1).width = width
  })

  sheet.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: headers.length } }

  const buffer = await book.xlsx.writeBuffer()
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `حجوزات-ميدكير-${new Date().toISOString().slice(0, 10)}.xlsx`
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}

function Admin() {
  const { t, lang } = useLang()
  const [session, setSession] = useState(null)
  const [adminOk, setAdminOk] = useState(null)
  const [checking, setChecking] = useState(true)

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState('')

  const [bookings, setBookings] = useState([])
  const [loadingList, setLoadingList] = useState(false)
  const [filter, setFilter] = useState('all')
  const [search, setSearch] = useState('')
  const [detail, setDetail] = useState(null)
  const [savingId, setSavingId] = useState(null)
  const [reviews, setReviews] = useState([])
  const [reviewBusy, setReviewBusy] = useState(null)
  const [replyFor, setReplyFor] = useState('')
  const [replyDraft, setReplyDraft] = useState('')
  const [replyBusy, setReplyBusy] = useState('')
  const [pushOk] = useState(() => pushSupported())
  const [pushOn, setPushOn] = useState(false)
  const [pushBusy, setPushBusy] = useState(false)

  const load = useCallback(async () => {
    setLoadingList(true)
    try {
      setBookings(await listBookings())
    } catch (e) {
      toast.error(t('لوحة الإدارة'), t('مش قادر أجيب الحجوزات. جرب تحدّث الصفحة.'))
    }

    try {
      const rows = await listAllReviews()
      setReviews(rows)
      finishLateReplies(rows)
    } catch (e) {
      /* the bookings list still shows */
    }

    setLoadingList(false)
  }, [t])

  useEffect(() => {
    if (!supabase) {
      setChecking(false)
      return
    }

    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session || null)
      setChecking(false)
    })

    const { data: sub } = supabase.auth.onAuthStateChange((_event, next) => {
      setSession(next)
    })

    return () => sub.subscription.unsubscribe()
  }, [])

  useEffect(() => {
    if (session) load()
  }, [session, load])

  useEffect(() => {
    if (!session) {
      setAdminOk(null)
      return
    }
    let alive = true
    isAdminAccount()
      .then((ok) => {
        if (alive) setAdminOk(ok)
      })
      .catch(() => {
        if (alive) setAdminOk(false)
      })
    return () => {
      alive = false
    }
  }, [session])

  useEffect(() => {
    let alive = true
    currentPushSubscription()
      .then(async (sub) => {
        if (!alive || !sub) return
        try {
          await saveSubscription(sub)
          if (alive) setPushOn(true)
        } catch (e) {
          if (alive) setPushOn(false)
        }
      })
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [])

  async function handleLogin(e) {
    e.preventDefault()
    setLoading(true)
    setMessage('')

    if (!supabase) {
      setMessage(t('تسجيل الدخول غير مهيأ حاليًا. تواصل مع مسؤول الموقع.'))
      toast.error(t('لوحة الإدارة'), t('تسجيل الدخول غير مهيأ حاليًا. تواصل مع مسؤول الموقع.'))
      setLoading(false)
      return
    }

    const { error } = await supabase.auth.signInWithPassword({ email, password })

    if (error) {
      setMessage(t('البريد الإلكتروني أو كلمة المرور غير صحيحة'))
      toast.error(t('البريد الإلكتروني أو كلمة المرور غير صحيحة'))
    } else {
      toast.success(t('تم تسجيل الدخول بنجاح'))
    }

    setLoading(false)
  }

  async function signOut() {
    await supabase.auth.signOut()
    setBookings([])
  }

  async function changeStatus(booking, status) {
    const before = booking.status
    setSavingId(booking.id)
    setBookings((rows) =>
      rows.map((row) => (row.id === booking.id ? { ...row, status } : row))
    )

    try {
      await setBookingStatus(booking.id, status)
      toast.success(t('تم تحديث حالة الطلب'))
    } catch (e) {
      setBookings((rows) =>
        rows.map((row) => (row.id === booking.id ? { ...row, status: before } : row))
      )
      toast.error(t('مش قادر أحدّث الحالة'))
    }

    setSavingId(null)
  }

  async function removeBooking(booking) {
    const sure = window.confirm(t('متأكد إنك عايز تحذف الطلب؟ مش هينفع ترجعه.'))
    if (!sure) return

    setSavingId(booking.id)
    try {
      await deleteBooking(booking.id)
      setBookings((rows) => rows.filter((row) => row.id !== booking.id))
      toast.success(t('اتحذف الطلب'))
    } catch (e) {
      toast.error(t('مش قادر أحذف الطلب'))
    }
    setSavingId(null)
  }

  async function toggleReview(review) {
    setReviewBusy(review.id)
    const next = !review.approved

    setReviews((rows) =>
      rows.map((row) => (row.id === review.id ? { ...row, approved: next } : row))
    )

    try {
      await setReviewApproved(review.id, next)
      toast.success(next ? t('التقييم بقى ظاهر') : t('التقييم اتخبى'))
    } catch (e) {
      setReviews((rows) =>
        rows.map((row) =>
          row.id === review.id ? { ...row, approved: review.approved } : row
        )
      )
      toast.error(t('مش قادر أعدّل التقييم'))
    }

    setReviewBusy(null)
  }

  async function saveReply(review, text) {
    setReplyBusy(review.id)

    try {
      if (review.admin_reply_draft) await publishReviewDraft(review.id, text)
      else await setReviewReply(review.id, text)
      const clean = String(text || '').trim()
      setReviews((rows) =>
        rows.map((row) =>
          row.id === review.id
            ? {
                ...row,
                admin_reply: clean || null,
                admin_reply_at: clean ? new Date().toISOString() : null,
              }
            : row
        )
      )
      setReplyFor('')
      setReplyDraft('')
      toast.success(clean ? t('الرد اتحفظ') : t('الرد اتمسح'))
    } catch (e) {
      toast.error(t('مش قادر أحفظ الرد'))
    }

    setReplyBusy('')
  }

  /* the site writes the reply itself; this runs it for a review that has none */
  async function autoReply(review) {
    setReplyBusy(review.id)

    try {
      const result = await requestAutoReply(review.id, 'manual')

      if (!result || !result.ok || !result.text) {
        toast.error(t('مش قادر أكتب الرد'))
      } else {
        if (result.draft) await saveReviewDraft(review.id, result.text)
        else await setReviewReply(review.id, result.text)

        setReviews(await listAllReviews())
        toast.success(result.draft ? t('مسودة رد تلقائي') : t('الرد اتنشر'))
      }
    } catch (e) {
      toast.error(t('مش قادر أكتب الرد'))
    }

    setReplyBusy('')
  }

  async function publishDraft(review) {
    setReplyBusy(review.id)

    try {
      await publishReviewDraft(review.id, review.admin_reply_draft)
      setReviews(await listAllReviews())
      toast.success(t('الرد اتنشر'))
    } catch (e) {
      toast.error(t('مش قادر أحفظ الرد'))
    }

    setReplyBusy('')
  }

  async function dropDraft(review) {
    setReplyBusy(review.id)

    try {
      await clearReviewDraft(review.id)
      setReviews((rows) =>
        rows.map((row) =>
          row.id === review.id
            ? { ...row, admin_reply_draft: null, admin_reply_draft_at: null }
            : row
        )
      )
      toast.success(t('المسودة اتمسحت'))
    } catch (e) {
      toast.error(t('مش قادر أحفظ الرد'))
    }

    setReplyBusy('')
  }

  async function removeReview(review) {
    if (!window.confirm(t('تحذف التقييم ده نهائي؟'))) return

    setReviewBusy(review.id)

    try {
      await deleteReview(review.id)
      setReviews((rows) => rows.filter((row) => row.id !== review.id))
      toast.success(t('التقييم اتحذف'))
    } catch (e) {
      toast.error(t('مش قادر أحذف التقييم'))
    }

    setReviewBusy(null)
  }

  if (checking) {
    return (
      <section className="admin-login" dir={lang === 'ar' ? 'rtl' : 'ltr'}>
        <div className="admin-login-box">
          <p>{t('بنتحقق من الدخول...')}</p>
        </div>
      </section>
    )
  }

  if (!session) {
    return (
      <section className="admin-login" dir={lang === 'ar' ? 'rtl' : 'ltr'}>
        <div className="admin-login-box">
          <h2>{t('لوحة الإدارة')}</h2>
          <p>{t('تسجيل دخول المسؤول')}</p>

          <form onSubmit={handleLogin}>
            <input
              type="email"
              placeholder={t('البريد الإلكتروني')}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />

            <input
              type="password"
              placeholder={t('كلمة المرور')}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />

            <button type="submit" disabled={loading}>
              {loading ? t('جاري تسجيل الدخول...') : t('تسجيل الدخول')}
            </button>
          </form>

          {message && <p>{message}</p>}
        </div>
      </section>
    )
  }

  if (adminOk === null) {
    return (
      <section className="admin-login" dir={lang === 'ar' ? 'rtl' : 'ltr'}>
        <div className="admin-login-box">
          <p>{t('بنتحقق من الصلاحية...')}</p>
        </div>
      </section>
    )
  }

  if (!adminOk) {
    return (
      <section className="admin-login" dir={lang === 'ar' ? 'rtl' : 'ltr'}>
        <div className="admin-login-box">
          <h2>{t('لوحة الإدارة')}</h2>
          <p>{t('الحساب ده مش إداري، مش هيشوف حجوزات.')}</p>
          <button type="button" onClick={signOut}>
            {t('تسجيل الخروج')}
          </button>
        </div>
      </section>
    )
  }

  async function turnOnPush() {
    setPushBusy(true)
    try {
      await enablePush()
      setPushOn(true)
    } catch (e) {
      /* the browser refused or the save failed; the button stays available */
    } finally {
      setPushBusy(false)
    }
  }

  const term = search.trim().toLowerCase()
  const termDigits = term.replace(/\D/g, '')

  const rows = bookings.filter((b) => {
    if (filter !== 'all' && b.status !== filter) return false
    if (!term) return true

    const name = String(b.name || '').toLowerCase()
    const code = String(b.code || '').toLowerCase()
    const phone = String(b.phone || '').replace(/\D/g, '')

    return (
      name.includes(term) ||
      code.includes(term) ||
      (termDigits.length > 0 && phone.includes(termDigits))
    )
  }).sort((a, b) => {
    /* the emergencies sit on top, then the newest request */
    const urgentA = isUrgent(a) ? 1 : 0
    const urgentB = isUrgent(b) ? 1 : 0
    if (urgentA !== urgentB) return urgentB - urgentA
    return new Date(b.created_at) - new Date(a.created_at)
  })
  const newCount = bookings.filter((b) => b.status === 'received').length

  /* bookings nobody has confirmed yet: the admin sends the ready WhatsApp
     message for them, one tap each, oldest first */
  const confirmQueue = bookings
    .filter((b) => b.status === 'received')
    .sort((a, b) => new Date(a.created_at) - new Date(b.created_at))

  return (
    <section className="admin-panel" dir={lang === 'ar' ? 'rtl' : 'ltr'}>
      <header className="admin-head">
        <div>
          <h2>{t('الحجوزات')}</h2>
          <p>
            {bookings.length} {t('طلب')}
            {newCount > 0 ? ` · ${newCount} ${t('جديد')}` : ''}
          </p>
        </div>

        <div className="admin-head-actions">
          <a className="admin-home" href="/">{t('الرئيسية')}</a>
          {pushOk && (
            <button
              type="button"
              className={pushOn ? 'admin-push on' : 'admin-push'}
              onClick={turnOnPush}
              disabled={pushBusy || pushOn}
            >
              {pushBusy
                ? t('بنجرب...')
                : pushOn
                  ? t('الإشعارات مفعّلة')
                  : t('فعّل الإشعارات')}
            </button>
          )}
          <button
            type="button"
            className="admin-export"
            onClick={() => exportBookings(bookings)}
            disabled={!bookings.length}
          >
            {t('تصدير Excel')}
          </button>
          <button type="button" onClick={load} disabled={loadingList}>
            {loadingList ? t('بنجيب...') : t('تحديث')}
          </button>
          <button type="button" className="admin-out" onClick={signOut}>
            {t('خروج')}
          </button>
        </div>
      </header>

      {confirmQueue.length > 0 && (
        <div className="admin-confirm-bar">
          <div className="admin-confirm-text">
            <strong>
              {confirmQueue.length} {t('حجز مستني تأكيد')}
            </strong>
            <span>{t('الرسالة جاهزة — افتح واتساب وابعت')}</span>
          </div>

          <a
            className="admin-confirm-go"
            href={confirmLink(confirmQueue[0])}
            target="_blank"
            rel="noreferrer"
          >
            {t('أكّد على واتساب')}
          </a>
        </div>
      )}

      <div className="admin-search">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t('ابحث بالكود أو اسم العميل أو رقم الهاتف')}
          aria-label={t('بحث في الحجوزات')}
        />
        {search && (
          <button type="button" onClick={() => setSearch('')}>
            {t('مسح')}
          </button>
        )}
      </div>

      <div className="admin-filters">
        <button
          type="button"
          className={filter === 'all' ? 'active' : ''}
          onClick={() => setFilter('all')}
        >
          {t('الكل')}
        </button>
        {STATUSES.map((status) => (
          <button
            key={status}
            type="button"
            className={filter === status ? 'active' : ''}
            onClick={() => setFilter(status)}
          >
            {t(STATUS_LABEL[status])}
          </button>
        ))}
      </div>

      {rows.length === 0 ? (
        <p className="admin-empty">{t('مفيش حجوزات هنا لسه.')}</p>
      ) : (
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>{t('الكود')}</th>
                <th>{t('العميل')}</th>
                <th>{t('الخدمة')}</th>
                <th>{t('الموعد')}</th>
                <th>{t('العنوان')}</th>
                <th>{t('الحالة')}</th>
              </tr>
            </thead>

            <tbody>
              {rows.map((b) => (
                <tr key={b.id} className={isUrgent(b) ? 'urgent-row' : ''}>
                  <td>
                    <a href={`/track?code=${b.code}`} target="_blank" rel="noreferrer" dir="ltr">
                      {b.code}
                    </a>
                    <small dir="ltr">{formatWhen(b.created_at)}</small>

                    <button
                      type="button"
                      className="admin-detail"
                      onClick={() => setDetail(b)}
                    >
                      {t('تفاصيل')}
                    </button>
                  </td>
                  <td>
                    <strong>{b.name}</strong>
                    <a href={`tel:${b.phone}`} dir="ltr">{b.phone}</a>
                    <a
                      className="admin-wa"
                      href={`https://wa.me/${waNumber(b.phone)}`}
                      target="_blank"
                      rel="noreferrer"
                    >
                      واتساب
                    </a>

                    {canConfirm(b) && (
                      <>
                        <a
                          className="admin-wa admin-confirm-ask"
                          href={confirmLink(b)}
                          target="_blank"
                          rel="noreferrer"
                        >
                          {t('تأكيد الحجز')}
                        </a>
                        <a
                          className="admin-wa admin-remind-ask"
                          href={remindLink(b)}
                          target="_blank"
                          rel="noreferrer"
                        >
                          {t('تذكير')}
                        </a>
                      </>
                    )}

                    {b.status === 'done' && (
                      <a
                        className="admin-wa admin-review-ask"
                        href={reviewAskLink(b)}
                        target="_blank"
                        rel="noreferrer"
                      >
                        {t('ابعت طلب تقييم')}
                      </a>
                    )}
                  </td>
                  <td>
                    {serviceLabel(b.service, t)}
                    <small>
                      {b.duration || '-'} · {b.nurse || '-'}
                    </small>
                    <small>
                      {b.request_type === 'scheduled'
                        ? t('موعد مسبق')
                        : wasUrgent(b)
                          ? t('كانت طارئة')
                          : t('طارئ الآن')}
                    </small>
                  </td>
                  <td dir="ltr">
                    {b.scheduled_date ? `${b.scheduled_date} ${b.scheduled_time || ''}` : '—'}
                  </td>
                  <td className="admin-address">{b.address || '-'}</td>
                  <td>
                    {isUrgent(b) && (
                      <span className="urgent-flag">{t('طارئ')}</span>
                    )}

                    <select
                      value={b.status}
                      disabled={savingId === b.id}
                      onChange={(e) => changeStatus(b, e.target.value)}
                    >
                      {STATUSES.map((status) => (
                        <option key={status} value={status}>
                          {t(STATUS_LABEL[status])}
                        </option>
                      ))}
                    </select>

                    <button
                      type="button"
                      className="admin-del"
                      onClick={() => removeBooking(b)}
                      disabled={savingId === b.id}
                    >
                      {t('حذف')}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {detail && (
        <BookingDetail
          booking={detail}
          onClose={() => setDetail(null)}
          onMoneySaved={(fields) => {
            setBookings((list) =>
              list.map((row) => (row.id === detail.id ? { ...row, ...fields } : row))
            )
            setDetail((row) => (row ? { ...row, ...fields } : row))
          }}
          onNotesSaved={(notes) => {
            setBookings((list) =>
              list.map((row) => (row.id === detail.id ? { ...row, admin_notes: notes } : row))
            )
            setDetail((row) => (row ? { ...row, admin_notes: notes } : row))
          }}
        />
      )}

      <section className="admin-reviews">
        <h3>{t('التقييمات')}</h3>

        {reviews.length === 0 ? (
          <p className="admin-empty">{t('مفيش تقييمات لسه.')}</p>
        ) : (
          <div className="admin-review-list">
            {reviews.map((review) => (
              <article
                key={review.id}
                className={review.approved ? 'admin-review' : 'admin-review hidden'}
              >
                <header>
                  <strong>{review.name}</strong>
                  <span className="admin-review-stars">
                    {'★'.repeat(review.rating)}
                    {'☆'.repeat(5 - review.rating)}
                  </span>
                  <small dir="ltr">{formatWhen(review.created_at)}</small>
                </header>

                <p>{review.comment}</p>

                {review.admin_reply_draft && !review.admin_reply && (
                  <div className="admin-review-draft">
                    <div className="admin-review-draft-head">
                      <span>{t('مسودة رد تلقائي')}</span>
                      <span className="admin-reply-tools">
                        <button
                          type="button"
                          onClick={() => publishDraft(review)}
                          disabled={replyBusy === review.id}
                        >
                          {t('نشر')}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setReplyFor(review.id)
                            setReplyDraft(review.admin_reply_draft || '')
                          }}
                        >
                          {t('تعديل')}
                        </button>
                        <button
                          type="button"
                          className="admin-out"
                          onClick={() => dropDraft(review)}
                          disabled={replyBusy === review.id}
                        >
                          {t('مسح')}
                        </button>
                      </span>
                    </div>

                    <p>{review.admin_reply_draft}</p>
                  </div>
                )}

                {review.admin_reply && replyFor !== review.id && (
                  <div className="admin-review-reply">
                    <div className="review-reply-head">
                      <span className="review-reply-avatar">
                        <img src={logoMark} alt={t('ميدكير')} />
                      </span>

                      <span className="review-reply-who">
                        <strong>{t('ميدكير')}</strong>
                        <span className="review-reply-badge">{t('مسؤول')}</span>
                      </span>

                      <span className="admin-reply-tools">
                        <button
                          type="button"
                          onClick={() => {
                            setReplyFor(review.id)
                            setReplyDraft(review.admin_reply || '')
                          }}
                        >
                          {t('تعديل')}
                        </button>
                        <button
                          type="button"
                          className="admin-out"
                          onClick={() => saveReply(review, '')}
                          disabled={replyBusy === review.id}
                        >
                          {t('مسح')}
                        </button>
                      </span>
                    </div>

                    <p>{review.admin_reply}</p>
                  </div>
                )}

                {replyFor === review.id ? (
                  <div className="admin-review-reply-form">
                    <textarea
                      rows={3}
                      maxLength={600}
                      value={replyDraft}
                      onChange={(e) => setReplyDraft(e.target.value)}
                      placeholder={t('اكتب ردك على التقييم')}
                    />

                    <div className="admin-review-actions">
                      <button
                        type="button"
                        onClick={() => saveReply(review, replyDraft)}
                        disabled={replyBusy === review.id || !replyDraft.trim()}
                      >
                        {t('حفظ الرد')}
                      </button>
                      <button type="button" onClick={() => setReplyFor('')}>
                        {t('إلغاء')}
                      </button>
                      {review.admin_reply && (
                        <button
                          type="button"
                          className="admin-out"
                          onClick={() => saveReply(review, '')}
                          disabled={replyBusy === review.id}
                        >
                          {t('مسح الرد')}
                        </button>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="admin-review-actions">
                    {!review.admin_reply && !review.admin_reply_draft && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setReplyFor(review.id)
                            setReplyDraft('')
                          }}
                        >
                          {t('رد')}
                        </button>
                        <button
                          type="button"
                          onClick={() => autoReply(review)}
                          disabled={replyBusy === review.id}
                        >
                          {t('رد تلقائي')}
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      onClick={() => toggleReview(review)}
                      disabled={reviewBusy === review.id}
                    >
                      {review.approved ? t('إخفاء') : t('إظهار')}
                    </button>
                    <button
                      type="button"
                      className="admin-out"
                      onClick={() => removeReview(review)}
                      disabled={reviewBusy === review.id}
                    >
                      {t('حذف')}
                    </button>
                  </div>
                )}
              </article>
            ))}
          </div>
        )}
      </section>

      <AdminBanners />
      <AdminFinance />
    </section>
  )
}

export default Admin
