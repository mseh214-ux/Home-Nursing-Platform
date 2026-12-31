import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { enablePush, pushSupported } from '../lib/push'
import { supabase } from '../lib/supabase.js'
import { useLang } from '../i18n'
import { useScrollLock } from '../lib/scrollLock'
import { adminNursesList, assignBookingNurse } from '../lib/team'
import logoMark from '../assets/logo-mark.webp'
import { serviceLabel } from '../lib/serviceLabel'
import { appointmentText, confirmLink, remindLink, reviewAskLink, waNumber } from '../lib/whatsapp'
import { cachedAdminFlag, isAdminAccount, rememberAdminFlag } from '../lib/auth'
import { toast } from '../lib/toast'
import { visitsSummary } from '../lib/visits'
import { docLink } from '../lib/uploads'
import { publicServicePrices } from '../lib/siteSettings'
import {
  listBookings,
  setBookingStatus,
  deleteBooking,
  saveBookingNotes,
  listStatusEvents,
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
import FilterMenu from './FilterMenu'
import AdminBanners from './AdminBanners'
import AdminStore from './AdminStore'
import { STORE_ENABLED } from '../lib/features'
import AdminSettings from './AdminSettings'
import AdminMonitoring from './AdminMonitoring'
import AdminTrash from './AdminTrash'
import AdminNotifications from './AdminNotifications'
import AdminAccounts from './AdminAccounts'
import AdminNewBooking from './AdminNewBooking'
import AdminTeam from './AdminTeam'
import AdminReports from './AdminReports'
import AdminFollowup from './AdminFollowup'
import AdminMedical, { MedicalFilePanel } from './AdminMedical'
import {
  COMPLAINT_STATUS,
  COMPLAINT_STATUS_LABEL,
  clearComplaintDraft,
  clearComplaintReply,
  deleteComplaint,
  kindLabel,
  listComplaints,
  replyToComplaint,
  requestComplaintReply,
  saveComplaintDraft,
  setComplaintStatus,
} from '../lib/complaints'
import Select from './Select'

/* الوقت بنظام 12 ساعة مع ص/م */
function time12(value, ar = true) {
  const raw = String(value || '').trim()
  const m = /^(\d{1,2}):(\d{2})/.exec(raw)
  if (!m) return raw
  let hour = Number(m[1])
  const suffix = hour < 12 ? (ar ? 'ص' : 'AM') : (ar ? 'م' : 'PM')
  hour = hour % 12 || 12
  return `${String(hour).padStart(2, '0')}:${m[2]} ${suffix}`
}

function formatWhen(value) {
  if (!value) return ''
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return ''
  const pad = (n) => String(n).padStart(2, '0')
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)} · ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

/* الحجز اللي لسه محتاج تأكيد أو تذكير: عنده موعد ومش متأكد ولا ملغي */
const canConfirm = (b) => Boolean(b.scheduled_date) && b.status !== 'cancelled' && b.status !== 'done'

/* the review request the admin sends on WhatsApp once the service is done */


/* الطوارئ شغالة طول ما الخدمة ما تمتش، وبعد كده بتفضل مسجلة إنها كانت طارئة */
const isUrgent = (b) => b.request_type === 'urgent' && b.status !== 'done'
const wasUrgent = (b) => b.request_type === 'urgent' && b.status === 'done'

/* the full booking, opened from the table: details, map, notes and the status log */
function BookingDetail({ booking, onClose, onNotesSaved, onConfirm }) {
  const { t } = useLang()
  const [events, setEvents] = useState(null)
  const [notes, setNotes] = useState(booking.admin_notes || '')
  const [saving, setSaving] = useState(false)
  const [nurses, setNurses] = useState([])
  const [assigning, setAssigning] = useState(false)
  const [assignedTo, setAssignedTo] = useState(booking.nurse_name || '')
  const [assignedId, setAssignedId] = useState(booking.nurse_id || '')
  const [showMedical, setShowMedical] = useState(false)

  useScrollLock(true)

  useEffect(() => {
    let alive = true
    adminNursesList()
      .then((rows) => {
        if (alive) setNurses(rows.filter((row) => !row.archived_at))
      })
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [])

  async function assignNurse(nurseId) {
    setAssigning(true)
    try {
      const res = await assignBookingNurse(booking.code, nurseId || null)
      setAssignedId(nurseId || '')
      setAssignedTo(res && res.nurse_name ? res.nurse_name : '')
      toast.success(nurseId ? t('اتعيّن الممرض على الحجز') : t('اتشال تعيين الممرض'))
    } catch (e) {
      toast.error(t('مش قادر أعيّن الممرض'), String(e.message || e))
    }
    setAssigning(false)
  }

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

  /* سعر الحجز متخزن مع الطلب. لو حجز قديم مالوش سعر متسجل، بنجيبه من جدول
     الأسعار في الإدارة (نفس المصدر) من غير ما نلمس بيانات الحجز. */
  const [priceLookup, setPriceLookup] = useState(null)

  useEffect(() => {
    if (booking.price !== null && booking.price !== undefined) return undefined
    let alive = true
    publicServicePrices()
      .then((rows) => {
        if (!alive) return
        const hit = (Array.isArray(rows) ? rows : []).find(
          (row) =>
            row.service === booking.service &&
            row.duration === booking.duration &&
            Number(row.price) > 0,
        )
        setPriceLookup(hit ? Number(hit.price) : null)
      })
      .catch(() => {
        if (alive) setPriceLookup(null)
      })
    return () => {
      alive = false
    }
  }, [booking.id, booking.service, booking.duration, booking.price])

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

  const mapUrl =
    booking.lat && booking.lng
      ? `https://www.google.com/maps?q=${booking.lat},${booking.lng}`
      : ''

  /* السعر: الأساسي + رسوم الطوارئ − الخصم = الإجمالي */
  const basePrice =
    booking.price === null || booking.price === undefined
      ? priceLookup
      : Number(booking.price)
  const urgentFee = Number(booking.urgent_fee) || 0
  const discountValue = Number(booking.discount) || 0
  const totalPrice =
    basePrice === null || basePrice === undefined
      ? null
      : basePrice + urgentFee - discountValue
  const urgentPct =
    basePrice && urgentFee ? Math.round((urgentFee / basePrice) * 100) : null
  const money = (value) => `${Number(value).toLocaleString('en-US')} ${t('ج.م')}`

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

          <button
            type="button"
            className="booking-detail-close"
            onClick={onClose}
            aria-label={t('إغلاق')}
            title={t('إغلاق')}
          >
            <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false">
              <path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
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

        <section className="booking-detail-section">
          <h4 className="booking-detail-section-title">{t('بيانات الحجز')}</h4>

          <dl className="booking-detail-facts">
            <div><dt>{t('الاسم')}</dt><dd>{booking.name}</dd></div>
            {(booking.patient_age || booking.patient_age === 0) && (
              <div><dt>{t('العمر')}</dt><dd>{`${booking.patient_age} ${t('سنة')}`}</dd></div>
            )}
            {booking.patient_gender && (
              <div><dt>{t('النوع')}</dt><dd>{booking.patient_gender === 'female' ? t('أنثى') : t('ذكر')}</dd></div>
            )}
            <div><dt>{t('الهاتف')}</dt><dd dir="ltr">{booking.phone}</dd></div>
            {booking.address && <div><dt>{t('العنوان')}</dt><dd>{booking.address}</dd></div>}
            <div><dt>{t('الخدمة')}</dt><dd>{serviceLabel(booking.service, t)}</dd></div>
            {booking.duration && <div><dt>{t('المدة')}</dt><dd>{booking.duration}</dd></div>}
            {booking.nurse && <div><dt>{t('نوع الممرض')}</dt><dd>{booking.nurse}</dd></div>}
            {booking.requested_nurse_name ? (
              <div>
                <dt>{t('العضو المطلوب')}</dt>
                <dd>{booking.requested_nurse_name}</dd>
              </div>
            ) : null}

            <div className="booking-assign">
              <dt>{t('الممرض المسؤول')}</dt>
              <dd>
                <Select
                  value={assignedId}
                  disabled={assigning}
                  ariaLabel={t('الممرض المسؤول')}
                  placeholder={t('بدون تعيين')}
                  onChange={(next) => assignNurse(next)}
                  options={[
                    { value: '', label: t('بدون تعيين') },
                    ...nurses.map((row) => ({
                      value: row.id,
                      label: `${row.name}${row.approved ? '' : ` (${t('مش معتمد')})`}`,
                    })),
                  ]}
                />
                {assignedTo ? <span className="settings-note">{assignedTo}</span> : null}
              </dd>
            </div>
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

          <div className="booking-detail-actions">
            {booking.user_id ? (
              <button type="button" className="booking-doc" onClick={() => setShowMedical(true)}>
                {t('عرض الملف الطبي')}
              </button>
            ) : null}

            {mapUrl && (
              <a className="admin-wa" href={mapUrl} target="_blank" rel="noreferrer">
                {t('الموقع على الخريطة')}
              </a>
            )}
          </div>
        </section>

        <section className="booking-detail-section booking-detail-section--price">
          <h4 className="booking-detail-section-title">{t('السعر')}</h4>

          <dl className="booking-detail-facts">
            <div><dt>{t('المدة')}</dt><dd>{booking.duration || '-'}</dd></div>
            <div>
              <dt>{t('سعر المدة')}</dt>
              <dd>
                {basePrice === null || basePrice === undefined
                  ? t('مش مسجّل — راجع قسم الأسعار')
                  : money(basePrice)}
              </dd>
            </div>
            {urgentFee > 0 && (
              <div>
                <dt>{t('رسوم الطوارئ')}</dt>
                <dd>
                  {money(urgentFee)}
                  {urgentPct ? <span className="settings-note">{`+${urgentPct}%`}</span> : null}
                </dd>
              </div>
            )}
            {discountValue > 0 && (
              <div>
                <dt>{t('الخصم')}</dt>
                <dd>{`- ${money(discountValue)}`}</dd>
              </div>
            )}
          </dl>

          <div className="booking-detail-total">
            <span>{t('الإجمالي')}</span>
            <strong>
              {totalPrice === null || totalPrice === undefined ? '—' : money(totalPrice)}
            </strong>
          </div>
        </section>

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

      {showMedical && (
        <div
          className="med-modal"
          onClick={(e) => { if (e.target === e.currentTarget) setShowMedical(false) }}
        >
          <div className="med-modal-body">
            <MedicalFilePanel
              patientId={booking.user_id}
              patientName={booking.name}
              bookingId={booking.id}
              onClose={() => setShowMedical(false)}
            />
          </div>
        </div>
      )}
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
    'كود الطلب', 'الاسم', 'الموبايل', 'العمر', 'الخدمة', 'نوع الطلب', 'المدة',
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

/* every section of the panel has its own address, so a refresh lands on the
   same place and the link can be shared */
const NAV_ICONS = {
  home: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 10.8 12 4l8 6.8V19a1.4 1.4 0 0 1-1.4 1.4h-3.9v-5.2H9.3v5.2H5.4A1.4 1.4 0 0 1 4 19z" />
    </svg>
  ),
  bookings: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M8 6h12M8 12h12M8 18h12" />
      <circle cx="4" cy="6" r="1.2" fill="currentColor" stroke="none" />
      <circle cx="4" cy="12" r="1.2" fill="currentColor" stroke="none" />
      <circle cx="4" cy="18" r="1.2" fill="currentColor" stroke="none" />
    </svg>
  ),
  reviews: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="m12 3.6 2.6 5.4 5.9.8-4.3 4.2 1 5.9-5.2-2.8-5.2 2.8 1-5.9L3.5 9.8l5.9-.8z" />
    </svg>
  ),
  accounts: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="9.5" cy="8.2" r="3.2" />
      <path d="M3.6 19.4c0-3.1 2.6-5.2 5.9-5.2s5.9 2.1 5.9 5.2" />
      <path d="M16.2 6.1a2.7 2.7 0 0 1 0 5.2M18 14.6c1.6.6 2.6 1.9 2.6 3.6" />
    </svg>
  ),
  banners: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 10v4a1 1 0 0 0 1 1h2.5l6.5 3.6V5.4L7.5 9H5a1 1 0 0 0-1 1z" />
      <path d="M17.5 8.6a4.6 4.6 0 0 1 0 6.8" />
    </svg>
  ),
  complaints: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20 12.4c0 3.7-3.6 6.7-8 6.7-1 0-2-.15-2.9-.42L4.4 20l1.2-3.3A6.3 6.3 0 0 1 4 12.4C4 8.7 7.6 5.7 12 5.7s8 3 8 6.7z" />
      <path d="M12 9.4v3.1" />
      <circle cx="12" cy="14.9" r=".9" fill="currentColor" stroke="none" />
    </svg>
  ),
  settings: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="3.1" />
      <path d="M19.2 13.4a7.6 7.6 0 0 0 0-2.8l1.9-1.3-1.9-3.3-2.2.9a7.4 7.4 0 0 0-2.4-1.4L14.2 3h-3.8l-.4 2.5a7.4 7.4 0 0 0-2.4 1.4l-2.2-.9-1.9 3.3 1.9 1.3a7.6 7.6 0 0 0 0 2.8l-1.9 1.3 1.9 3.3 2.2-.9a7.4 7.4 0 0 0 2.4 1.4l.4 2.5h3.8l.4-2.5a7.4 7.4 0 0 0 2.4-1.4l2.2.9 1.9-3.3z" />
    </svg>
  ),
  visits: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 19.4h16" />
      <path d="M7 19.4v-5.2M12 19.4V8.6M17 19.4v-8" />
    </svg>
  ),
  monitoring: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 12h3.6l2-5 3.2 10 2.2-5H21" />
    </svg>
  ),
  trash: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M5 7h14M10 7V5.4A1.4 1.4 0 0 1 11.4 4h1.2A1.4 1.4 0 0 1 14 5.4V7" />
      <path d="M6.6 7l.8 11.2A1.6 1.6 0 0 0 9 19.8h6a1.6 1.6 0 0 0 1.6-1.6L17.4 7" />
      <path d="M10.2 11v4.6M13.8 11v4.6" />
    </svg>
  ),
  notifications: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 9.6v4.8h3l6 3.6V6L7 9.6z" />
      <path d="M16.4 9a4.2 4.2 0 0 1 0 6M18.8 6.4a7.6 7.6 0 0 1 0 11.2" />
    </svg>
  ),
  team: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="8.6" r="2.6" />
      <path d="M7.9 18.4c0-2.3 1.9-3.9 4.1-3.9s4.1 1.6 4.1 3.9" />
      <circle cx="5.9" cy="10.4" r="1.9" />
      <path d="M2.6 17.2c0-1.8 1.5-3 3.4-3" />
      <circle cx="18.1" cy="10.4" r="1.9" />
      <path d="M21.4 17.2c0-1.8-1.5-3-3.4-3" />
    </svg>
  ),
  reports: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M6.4 3.6h6.8l4.4 4.4v11.4a1.4 1.4 0 0 1-1.4 1.4H6.4A1.4 1.4 0 0 1 5 19.4V5a1.4 1.4 0 0 1 1.4-1.4z" />
      <path d="M13.2 3.8v4.2h4.2" />
      <path d="M8.6 17v-2.4M11.6 17v-4.2M14.6 17v-1.4" />
    </svg>
  ),
  followup: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20 12a8 8 0 1 1-2.9-6.2" />
      <path d="M20.4 4.2v4.4h-4.4" />
      <path d="m8.8 12.1 2.3 2.3 4.1-4.6" />
    </svg>
  ),
  medical: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M6 3h9l4 4v14H6z" />
      <path d="M9 12h2.5l1.5-3 1.5 5 1.5-2H18" />
    </svg>
  ),
}

const MOBILE_PRIMARY_SECTIONS = new Set(['home', 'bookings', 'reviews', 'settings'])

const ADMIN_SECTIONS = [
  { key: 'home', href: '/admin', label: 'الرئيسية' },
  { key: 'bookings', href: '/admin/bookings', label: 'الحجوزات' },
  { key: 'store', href: '/admin/store', label: 'المتجر' },
  { key: 'reviews', href: '/admin/reviews', label: 'التقييمات' },
  { key: 'complaints', href: '/admin/complaints', label: 'الشكاوى' },
  { key: 'accounts', href: '/admin/accounts', label: 'الحسابات' },
  { key: 'medical', href: '/admin/medical', label: 'الملفات الطبية' },
  { key: 'team', href: '/admin/team', label: 'الفريق' },
  { key: 'reports', href: '/admin/reports', label: 'التقارير' },
  { key: 'followup', href: '/admin/followup', label: 'المتابعة' },
  { key: 'banners', href: '/admin/banners', label: 'الإعلانات' },
  { key: 'settings', href: '/admin/settings', label: 'إعدادات الموقع' },
  { key: 'visits', href: '/admin/visits', label: 'الزيارات' },
  { key: 'monitoring', href: '/admin/monitoring', label: 'المراقبة' },
  { key: 'trash', href: '/admin/trash', label: 'المحذوفات' },
  { key: 'notifications', href: '/admin/notifications', label: 'إشعارات' },
  /* قسم المتجر بيتشال من القائمة ومن مساره مع المفتاح (src/lib/features.js)،
     فأي دخول على /admin/store بيرجع لقسم الرئيسية */
].filter((item) => STORE_ENABLED || item.key !== 'store')

function adminSection(pathname) {
  const path = String(pathname || window.location.pathname || '/admin').replace(/\/+$/, '')
  /* الرابط القديم بتاع الإشعارات الجماعية بيفضل يفتح قسم الإشعارات */
  if (path === '/admin/broadcast') return 'notifications'
  const hit = ADMIN_SECTIONS.find((item) => item.href === path)
  return hit ? hit.key : 'home'
}

/* الجلسة المحفوظة بتتقرا فورًا عشان صفحة الإدارة ترسم على طول من غير شاشة انتظار */
const SESSION_KEY = 'sb-ddemrmelqrelbikhzoxd-auth-token'

function storedSession() {
  try {
    const raw = localStorage.getItem(SESSION_KEY)
    if (!raw) return null
    const data = JSON.parse(raw)
    return data && data.user ? data : null
  } catch (e) {
    return null
  }
}

function Admin() {
  const { t, lang } = useLang()
  const [session, setSession] = useState(storedSession)
  const [adminOk, setAdminOk] = useState(() => {
    const saved = storedSession()
    return saved ? cachedAdminFlag(saved.user && saved.user.id) : null
  })
  const [checking, setChecking] = useState(() => !storedSession())
  const [path, setPath] = useState(() => window.location.pathname.replace(/\/+$/, '') || '/admin')

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState('')

  const [bookings, setBookings] = useState([])
  /* الحجوزات اللي وصلت لايف ولسه عليها هايلايت «جديد» */
  const freshRef = useRef(new Set())
  const idsRef = useRef(new Set())
  const [, setFreshTick] = useState(0)
  const scrollHeightRef = useRef(0)

  const markFresh = useCallback((id) => {
    if (!id) return
    freshRef.current.add(id)
    setFreshTick((n) => n + 1)
    window.setTimeout(() => {
      freshRef.current.delete(id)
      setFreshTick((n) => n + 1)
    }, 4200)
  }, [])

  /* تحديث هادي من غير أي فلاش أو سكرول: بيستخدم لما الاتصال يرجع */
  const refreshBookingsQuietly = useCallback(async () => {
    try {
      const list = await listBookings()
      setBookings(list)
    } catch (e) {
      /* الصفحة بتفضل شغالة باللي معاها */
    }
  }, [])

  /* أي حجز جديد أو تغيير حالة بيوصل من الريل تايم، والصف بيتظبط في مكانه */
  const applyBookingRow = useCallback(
    (row) => {
      if (!row || !row.id) return
      const archived = Boolean(row.archived_at)
      const isNew = !idsRef.current.has(row.id)

      setBookings((prev) => {
        const list = Array.isArray(prev) ? prev : []
        const at = list.findIndex((b) => b.id === row.id)
        if (archived) {
          return at === -1 ? list : list.filter((b) => b.id !== row.id)
        }
        if (at === -1) {
          return [row, ...list]
        }
        const next = list.slice()
        next[at] = { ...next[at], ...row }
        return next
      })

      if (!archived && isNew) markFresh(row.id)
    },
    [markFresh],
  )

  const removeBookingRow = useCallback((id) => {
    if (!id) return
    setBookings((prev) => (Array.isArray(prev) ? prev.filter((b) => b.id !== id) : prev))
  }, [])
  const [loadingList, setLoadingList] = useState(false)
  /* فلتر الحالات: اختيار متعدد، فاضي = كل الحالات */
  const [filters, setFilters] = useState([])
  const [search, setSearch] = useState('')
  const [detail, setDetail] = useState(null)
  const [savingId, setSavingId] = useState(null)
  const [deleteArmed, setDeleteArmed] = useState(null)

  useEffect(() => {
    if (!deleteArmed) return undefined
    const timer = window.setTimeout(() => setDeleteArmed(null), 5000)
    return () => window.clearTimeout(timer)
  }, [deleteArmed])
  const [reviews, setReviews] = useState([])
  const [reviewBusy, setReviewBusy] = useState(null)
  const [replyFor, setReplyFor] = useState('')
  const [replyDraft, setReplyDraft] = useState('')
  const [replyBusy, setReplyBusy] = useState('')
  const [pushOk] = useState(() => pushSupported())
  const [pushOff, setPushOff] = useState(false)
  const [visits, setVisits] = useState(null)
  const [complaints, setComplaints] = useState([])
  const [complaintFilters, setComplaintFilters] = useState([])
  const [complaintSearch, setComplaintSearch] = useState('')
  const [complaintReply, setComplaintReply] = useState({})
  const [complaintBusy, setComplaintBusy] = useState('')
  const [complaintDraftBusy, setComplaintDraftBusy] = useState('')
  const [newBooking, setNewBooking] = useState(false)
  const [showMoreNav, setShowMoreNav] = useState(false)

  /* القسم المفتوح يفضل ظاهر في الشريط الجانبي، حتى لو القايمة أطول من الشاشة.
     بيتشغّل مرة عند الفتح، وكل ما المستخدم يرجع لصفحة بالزرار بتاع المتصفح. */
  useEffect(() => {
    const reveal = () => {
      const list = document.querySelector('.admin-nav-links')
      const active = list && list.querySelector('.admin-nav-link.active')
      if (!list || !active) return

      /* على الموبايل الشريط بيبقى صف واحد بيتزحلق أفقيًا، فبنوصل للقسم المفتوح */
      if (list.scrollWidth - list.clientWidth > 4) {
        active.scrollIntoView({ inline: 'center', block: 'nearest' })
        return
      }

      const box = list.getBoundingClientRect()
      const item = active.getBoundingClientRect()
      if (item.top < box.top) {
        list.scrollTop -= box.top - item.top + 8
      } else if (item.bottom > box.bottom) {
        list.scrollTop += item.bottom - box.bottom + 8
      }
    }

    const timer = setTimeout(reveal, 60)
    window.addEventListener('popstate', reveal)
    return () => {
      clearTimeout(timer)
      window.removeEventListener('popstate', reveal)
    }
  }, [])

  useEffect(() => {
    if (!showMoreNav) return
    const onKey = (event) => {
      if (event.key !== 'Escape') return
      setShowMoreNav(false)
      document.getElementById('admin-nav-more-button')?.focus()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [showMoreNav])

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

    try {
      setVisits(await visitsSummary())
    } catch (e) {
      /* the counter card simply stays hidden */
    }

    try {
      setComplaints(await listComplaints())
    } catch (e) {
      /* the section stays empty until the account is confirmed as admin */
    }


    setLoadingList(false)
  }, [t])

  /* الاشتراك في تغييرات الحجوزات: إضافة أو تعديل أو حذف بيظهر على طول */
  useEffect(() => {
    if (!supabase) return undefined

    let wasSubscribed = false
    const channel = supabase
      .channel('admin-bookings-live')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'bookings' },
        (payload) => {
          if (payload.eventType === 'DELETE') {
            removeBookingRow(payload.old && payload.old.id)
            return
          }
          applyBookingRow(payload.new)
        },
      )
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          /* أول اشتراك مش محتاج جلب، لكن أي رجوع بعد قطع بيعيد المزامنة */
          if (wasSubscribed) refreshBookingsQuietly()
          wasSubscribed = true
        }
      })

    const onOnline = () => refreshBookingsQuietly()
    window.addEventListener('online', onOnline)

    return () => {
      window.removeEventListener('online', onOnline)
      supabase.removeChannel(channel)
    }
  }, [applyBookingRow, removeBookingRow, refreshBookingsQuietly])





  /* مفيش قفزة سكرول: لو صف اتضاف أو اتشال واللي واقف مش في أول الصفحة،
     بنرجّع نفس المكان اللي كان فيه */
  useLayoutEffect(() => {
    const target = document.documentElement
    const height = target.scrollHeight
    const before = scrollHeightRef.current
    idsRef.current = new Set((bookings || []).map((b) => b.id))
    if (before && height !== before && window.scrollY > 0) {
      window.scrollBy(0, height - before)
    }
    scrollHeightRef.current = height
  }, [bookings])

  useEffect(() => {
    const onPop = () => setPath(window.location.pathname.replace(/\/+$/, '') || '/admin')
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])

  /* التنقل داخل اللوحة بيحصل من غير تحميل صفحة جديدة، فمفيش فحص صلاحية
     ولا شاشة انتظار بين قسم وقسم */
  function onShellClick(event) {
    const link =
      event.target instanceof Element ? event.target.closest('a[href^="/admin"]') : null
    if (!link) return
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return

    const href = link.getAttribute('href')
    if (!href) return

    event.preventDefault()
    setShowMoreNav(false)
    const next = href.replace(/\/+$/, '') || '/admin'
    if (next !== path) {
      window.history.pushState({}, '', href)
      setPath(next)
      window.scrollTo({ top: 0 })
    }
  }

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
        if (!alive) return
        setAdminOk(ok)
        rememberAdminFlag(session.user && session.user.id, ok)
      })
      .catch(() => {
        if (alive) setAdminOk(false)
      })
    return () => {
      alive = false
    }
  }, [session])

  /* notifications switch themselves on: the browser is asked once, the
     subscription is made quietly, and the row is saved. If the person has
     notifications switched off for this site, all that is left is one quiet
     line saying so. */
  useEffect(() => {
    if (!adminOk || !pushOk) return
    let alive = true

    const run = async () => {
      try {
        await enablePush()
        if (alive) setPushOff(false)
      } catch (e) {
        const denied = String((e && e.message) || '') === 'permission-denied'
        if (alive) setPushOff(denied)
      }
    }

    run()
    return () => {
      alive = false
    }
  }, [adminOk, pushOk])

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
    const archiving = status === 'cancelled'
    setSavingId(booking.id)

    /* «ملغي» معناها أرشفة: الصف بيخرج من القايمة على طول ويروح المحذوفات */
    if (archiving) {
      removeBookingRow(booking.id)
    } else {
      setBookings((rows) =>
        rows.map((row) => (row.id === booking.id ? { ...row, status } : row))
      )
    }

    try {
      await setBookingStatus(booking.id, status)
      toast.success(archiving ? t('الحجز اتلغى واتنقل للمحذوفات') : t('تم تحديث حالة الطلب'))
    } catch (e) {
      if (archiving) {
        setBookings((rows) => (rows.some((row) => row.id === booking.id) ? rows : [booking, ...rows]))
      } else {
        setBookings((rows) =>
          rows.map((row) => (row.id === booking.id ? { ...row, status: before } : row))
        )
      }
      toast.error(t('مش قادر أحدّث الحالة'))
    }

    setSavingId(null)
  }

  /* «أكّد على واتساب» بيفتح الرسالة الجاهزة وبيحوّل الحجز «مؤكد» في نفس
     اللحظة، فالحجز بيخرج من قائمة الانتظار والعداد بيتغير من غير تحديث الصفحة */
  async function confirmOnWhatsApp(booking) {
    if (!booking) return

    if (booking.status !== 'confirmed') {
      await changeStatus(booking, 'confirmed')
      setDetail((row) => (row && row.id === booking.id ? { ...row, status: 'confirmed' } : row))
      toast.success(
        t('اتأكد الحجز'),
        `${booking.code || ''} ${t('بقى في خانة المؤكد')}`.trim(),
      )
    }
  }

  async function removeBooking(booking) {
    /* تأكيد مدمج زي المحذوفات: أول ضغطة بتسلّح الزرار، والتانية بتحذف */
    if (deleteArmed !== booking.id) {
      setDeleteArmed(booking.id)
      return
    }
    setDeleteArmed(null)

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
    if (!window.confirm(t('تحذف التقييم ده؟ هيروح المحذوفات، وتقدر ترجّعه في ٣٠ يوم.'))) return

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
    return null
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
    return null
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

  const term = search.trim().toLowerCase()
  const termDigits = term.replace(/\D/g, '')

  /* أزرار التواصل مع العميل: نفس المجموعة بتتعرض في عمود جنب البيانات على
     الديسكتوب، وفي منطقة إجراءات تحت الكارت على الموبايل. */
  /* كل أزرار التواصل مع العميل (تأكيد / تذكير / واتساب / طلب تقييم) في صفحة
     المتابعة، فمفيش أزرار زيادة في جدول الحجوزات ولا في كروت الموبايل. */
  const rowActions = () => null

  /* عدد الحجوزات في كل حالة، عشان الفلتر يبان على طول */
  const statusCount = (status) =>
    (bookings || []).filter((b) => (status === 'all' ? true : b.status === status)).length

  const rows = bookings.filter((b) => {
    if (filters.length > 0 && !filters.includes(b.status)) return false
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
    /* اللي خلص («تمت الخدمة») بينزل تحت، والباقي فوق */
    const doneA = a.status === 'done' ? 1 : 0
    const doneB = b.status === 'done' ? 1 : 0
    if (doneA !== doneB) return doneA - doneB

    /* جوه كل مجموعة: الطوارئ فوق، وبعدها الأحدث */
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

  const complaintNew = complaints.filter((c) => c.status === 'new').length

  const complaintTerm = complaintSearch.trim().toLowerCase()
  const complaintList = complaints
    .filter((c) => complaintFilters.length === 0 || complaintFilters.includes(c.status))
    .filter((c) => {
      if (!complaintTerm) return true
      return (
        String(c.code || '').toLowerCase().includes(complaintTerm) ||
        String(c.name || '').toLowerCase().includes(complaintTerm) ||
        String(c.phone || '').includes(complaintTerm) ||
        String(c.booking_code || '').toLowerCase().includes(complaintTerm) ||
        String(c.message || '').toLowerCase().includes(complaintTerm)
      )
    })

  async function saveComplaintReply(item, nextStatus) {
    const draft = String(complaintReply[item.id] ?? item.reply_draft ?? item.reply ?? '').trim()
    setComplaintBusy(item.id)
    try {
      await replyToComplaint(item.id, {
        reply: draft,
        status: nextStatus || (draft ? 'replied' : undefined),
      })
      setComplaints((rows) =>
        rows.map((row) =>
          row.id === item.id
            ? {
                ...row,
                reply: draft || null,
                replied_at: draft ? new Date().toISOString() : null,
                reply_draft: null,
                status: nextStatus || (draft ? 'replied' : row.status),
              }
            : row
        )
      )
      setComplaintReply((prev) => {
        const next = { ...prev }
        delete next[item.id]
        return next
      })
      toast.success(t('تم حفظ الرد'), t('الشكوى اتحدثت'))
    } catch (e) {
      toast.error(t('مقدرناش نحفظ الرد'), t('جرب تاني'))
    }
    setComplaintBusy('')
  }

  async function generateComplaintReply(item) {
    setComplaintDraftBusy(item.id)
    try {
      const result = await requestComplaintReply(item.id)
      if (result && result.ok && result.text) {
        await saveComplaintDraft(item.id, result.text)
        setComplaints((rows) =>
          rows.map((row) =>
            row.id === item.id ? { ...row, reply_draft: result.text } : row
          )
        )
        toast.success(t('اتكتب رد تلقائي'), t('راجعه وعدّله قبل ما تنشره'))
      } else if (result && result.skipped) {
        toast.info(t('الشكوى دي عليها رد بالفعل'), t('امسح الرد الأول لو عايز تكتب واحد جديد'))
      } else {
        toast.error(t('مقدرناش نكتب رد'), t('جرب تاني أو اكتب الرد بنفسك'))
      }
    } catch (e) {
      toast.error(t('مقدرناش نكتب رد'), t('جرب تاني أو اكتب الرد بنفسك'))
    }
    setComplaintDraftBusy('')
  }

  async function publishComplaintDraft(item) {
    const text = String(item.reply_draft || '').trim()
    if (!text) return
    setComplaintBusy(item.id)
    try {
      await replyToComplaint(item.id, { reply: text, status: 'replied' })
      setComplaints((rows) =>
        rows.map((row) =>
          row.id === item.id
            ? {
                ...row,
                reply: text,
                replied_at: new Date().toISOString(),
                reply_draft: null,
                status: 'replied',
              }
            : row
        )
      )
      toast.success(t('تم نشر الرد'), t('صاحب الشكوى هيوصله إشعار بالرد'))
    } catch (e) {
      toast.error(t('مقدرناش ننشر الرد'), t('جرب تاني'))
    }
    setComplaintBusy('')
  }

  async function dropComplaintDraft(item) {
    setComplaintDraftBusy(item.id)
    try {
      await clearComplaintDraft(item.id)
      setComplaintReply((prev) => {
        const next = { ...prev }
        delete next[item.id]
        return next
      })
      setComplaints((rows) =>
        rows.map((row) =>
          row.id === item.id ? { ...row, reply_draft: null } : row
        )
      )
    } catch (e) {
      toast.error(t('مقدرناش نمسح المسودة'), t('جرب تاني'))
    }
    setComplaintDraftBusy('')
  }

  async function wipeComplaintReply(item) {
    setComplaintBusy(item.id)
    try {
      await clearComplaintReply(item.id)
      setComplaints((rows) =>
        rows.map((row) =>
          row.id === item.id
            ? { ...row, reply: null, replied_at: null, status: 'new' }
            : row
        )
      )
      setComplaintReply((prev) => {
        const next = { ...prev }
        delete next[item.id]
        return next
      })
      toast.success(t('تم مسح الرد'), t('الشكوى رجعت «جديدة»'))
    } catch (e) {
      toast.error(t('مقدرناش نمسح الرد'), t('جرب تاني'))
    }
    setComplaintBusy('')
  }

  async function removeComplaint(item) {
    const ok = window.confirm(
      t('تحذف الشكوى دي؟ هتروح المحذوفات بكل ردها، وتقدر ترجّعها في ٣٠ يوم.')
    )
    if (!ok) return

    setComplaintBusy(item.id)
    try {
      await deleteComplaint(item.id)
      setComplaints((rows) => rows.filter((row) => row.id !== item.id))
      toast.success(t('تم حذف الشكوى'))
    } catch (e) {
      toast.error(t('مقدرناش نحذف الشكوى'), t('جرب تاني'))
    }
    setComplaintBusy('')
  }

  async function changeComplaintStatus(item, status) {
    setComplaintBusy(item.id)
    try {
      await setComplaintStatus(item.id, status)
      setComplaints((rows) =>
        rows.map((row) => (row.id === item.id ? { ...row, status } : row))
      )
    } catch (e) {
      toast.error(t('مقدرناش نغيّر الحالة'), t('جرب تاني'))
    }
    setComplaintBusy('')
  }

  const section = adminSection(path)

  /* تاريخ النهاردة بأرقام لاتينية، زي باقي التواريخ في اللوحة */
  const todayLabel = new Date()
    .toLocaleDateString('ar-EG', { weekday: 'long', day: 'numeric', month: 'long' })
    .replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d))

  const current = ADMIN_SECTIONS.find((item) => item.key === section) || ADMIN_SECTIONS[0]

  const titles = {
    home: t('لوحة الإدارة'),
    bookings: t('الحجوزات'),
    reviews: t('التقييمات'),
    complaints: t('الشكاوى والدعم'),
    accounts: t('حسابات العملاء'),
    team: t('فريق التمريض'),
    reports: t('تقرير المناطق والخدمات'),
    followup: t('متابعة قبل وبعد الزيارة'),
    banners: t('الإعلانات'),
    settings: t('إعدادات الموقع'),
    visits: t('زيارات الموقع'),
    monitoring: t('مراقبة النظام'),
    trash: t('المحذوفات'),
    notifications: t('الإشعارات'),
  }

  const subtitles = {
    home: null,
    bookings: `${bookings.length} ${t('طلب')}${newCount > 0 ? ` · ${newCount} ${t('جديد')}` : ''}`,
    reviews: `${reviews.length} ${t('تقييم')}`,
    complaints: `${complaints.length} ${t('شكوى')}${complaintNew > 0 ? ` · ${complaintNew} ${t('جديدة')}` : ''}`,
    banners: t('البانرات اللي بتظهر في الصفحة الرئيسية'),
    settings: t('الحجز والإشعارات والصلاحيات وبيانات الموقع'),
    visits: t('بدون كوكيز، وزياراتك إنت مش محسوبة'),
    monitoring: t('متابعة الأخطاء ومشاكل الموقع'),
    trash: t('كل حاجة اتحذفت، وتقدر ترجّعها في ٣٠ يوم'),
    notifications: t('تنبيهات الموقع، وشات تيليجرام، والإشعارات الجماعية'),
  }

  const renderSectionLink = (item) => {
    const badge = item.key === 'bookings' ? newCount
      : item.key === 'reviews' ? reviews.length
      : item.key === 'complaints' ? complaintNew : 0
    return (
      <a
        key={item.key}
        href={item.href}
        className={item.key === section ? 'admin-nav-link active' : 'admin-nav-link'}
        aria-current={item.key === section ? 'page' : undefined}
      >
        <span className="admin-nav-icon" aria-hidden="true">{NAV_ICONS[item.key]}</span>
        <span className="admin-nav-label">{t(item.label)}</span>
        {badge > 0 ? <b className="admin-nav-badge">{badge}</b> : null}
      </a>
    )
  }

  return (
    <section className="admin-shell" dir={lang === 'ar' ? 'rtl' : 'ltr'} onClick={onShellClick}>
      <aside className="admin-nav">
        <div className="admin-nav-brand">
          <span className="admin-brand-mark"><img src={logoMark} alt="" aria-hidden="true" /></span>
          <span><strong>Medcare</strong><small>{t('لوحة الإدارة')}</small></span>
        </div>

        <nav className="admin-nav-links">
          {ADMIN_SECTIONS.map(renderSectionLink)}
        </nav>

        <div className="admin-nav-foot"><span aria-hidden="true" /> Medcare Home Healthcare</div>
      </aside>

      <nav className="admin-mobile-nav" aria-label={t('أقسام لوحة الإدارة')}>
        {ADMIN_SECTIONS.filter((item) => MOBILE_PRIMARY_SECTIONS.has(item.key)).map(renderSectionLink)}
        <button
          type="button"
          className={`admin-nav-link${!MOBILE_PRIMARY_SECTIONS.has(section) ? ' active' : ''}`}
          id="admin-nav-more-button"
          onClick={() => setShowMoreNav((open) => !open)}
          aria-expanded={showMoreNav}
          aria-controls="admin-nav-more"
        >
          <span className="admin-nav-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="12" r="1.65"/><circle cx="12" cy="12" r="1.65"/><circle cx="19" cy="12" r="1.65"/></svg>
          </span>
          <span className="admin-nav-label">{t('المزيد')}</span>
        </button>
        <div className="admin-mobile-more" id="admin-nav-more" hidden={!showMoreNav}>
          <strong>{t('أقسام لوحة الإدارة')}</strong>
          <div className="admin-mobile-more-grid">
            {ADMIN_SECTIONS.filter((item) => !MOBILE_PRIMARY_SECTIONS.has(item.key)).map(renderSectionLink)}
          </div>
        </div>
        {showMoreNav && <button className="admin-mobile-nav-scrim" type="button" tabIndex={-1} onClick={() => setShowMoreNav(false)} aria-label={t('إغلاق')} />}
      </nav>

      <div className="admin-main">
        <header className={section === 'home' ? 'admin-head is-home' : 'admin-head'}>
          <div className="admin-heading">
            {section !== 'home' && (
              <div className="admin-eyebrow"><span aria-hidden="true" />{t('إدارة ميدكير')}</div>
            )}
            <h2>{titles[section] || t(current.label)}</h2>
            {section === 'home' ? (
              <p className="admin-head-date">{todayLabel}</p>
            ) : subtitles[section] && <p>{subtitles[section]}</p>}
          </div>

          <div className="admin-head-actions">
            <a className="admin-back-inline" href="/">
              <span aria-hidden="true">→</span> {t('رجوع للموقع')}
            </a>
            <button type="button" className="admin-out" onClick={signOut}>
              {t('خروج')}
            </button>
          </div>
        </header>


        {section === 'home' && (
          <div className="adm-home">
            {/* الأرقام المهمة: صف واحد مضغوط. كل خلية بنفس المقاس والوزن،
                واللي محتاج إجراء بس بياخد لون وعلامة — مش حجم أكبر */}
            <div className="adm-stats" role="list">
              <a className={`adm-stat${confirmQueue.length > 0 ? ' is-due' : ''}`} href="/admin/bookings" role="listitem">
                <span className="adm-stat-num">{confirmQueue.length}</span>
                <span className="adm-stat-label">{t('مستنية تأكيد')}</span>
              </a>
              <a className={`adm-stat${complaintNew > 0 ? ' is-due' : ''}`} href="/admin/complaints" role="listitem">
                <span className="adm-stat-num">{complaintNew}</span>
                <span className="adm-stat-label">{t('شكاوى جديدة')}</span>
              </a>
              <a className="adm-stat" href="/admin/bookings" role="listitem">
                <span className="adm-stat-num">{bookings.length}</span>
                <span className="adm-stat-label">{t('إجمالي الحجوزات')}</span>
              </a>
              <a className="adm-stat" href="/admin/visits" role="listitem">
                <span className="adm-stat-num">{visits ? visits.today : '—'}</span>
                <span className="adm-stat-label">{t('زوار النهاردة')}</span>
              </a>
            </div>

            <div className="adm-home-body">
              <div className="adm-home-main">
                <section className="adm-panel">
                  <header className="adm-panel-head">
                    <h3>{t('حجوزات مستنية تأكيد')}</h3>
                    <a href="/admin/bookings">{t('كل الحجوزات')}</a>
                  </header>
                  {confirmQueue.length === 0 ? (
                    <p className="adm-empty">{t('مفيش حجز مستني تأكيد دلوقتي.')}</p>
                  ) : (
                    <ul className="adm-list">
                      {confirmQueue.slice(0, 4).map((b) => (
                        <li key={b.id || b.code}>
                          <span className="adm-row-main">
                            <strong>{b.name || '—'}</strong>
                            <small>{serviceLabel(b.service, t)}</small>
                            <small className="adm-when">{b.scheduled_date ? appointmentText(b) : formatWhen(b.created_at)}</small>
                          </span>
                          {isUrgent(b) && <span className="adm-chip adm-chip-urgent">{t('طارئ')}</span>}
                          <a className="adm-row-action" href={confirmLink(b)} target="_blank" rel="noreferrer">
                            <span className="adm-action-long">{t('تأكيد واتساب')}</span>
                            <span className="adm-action-short">{t('تأكيد')}</span>
                          </a>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>

                <section className="adm-panel">
                  <header className="adm-panel-head">
                    <h3>{t('آخر الحجوزات')}</h3>
                    <a href="/admin/bookings">{t('عرض الكل')}</a>
                  </header>
                  {bookings.length === 0 ? (
                    <p className="adm-empty">{t('مفيش حجوزات لسه.')}</p>
                  ) : (
                    <ul className="adm-list">
                      {[...bookings]
                        .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
                        .slice(0, 6)
                        .map((b) => (
                          <li key={b.id || b.code}>
                            <span className="adm-row-main">
                              <strong>{b.name || '—'}</strong>
                              <small>{serviceLabel(b.service, t)} · <span dir="ltr">{b.code}</span></small>
                            </span>
                            <span className="adm-when">{formatWhen(b.created_at)}</span>
                            <span className="adm-chip">{t(STATUS_LABEL[b.status] || STATUS_LABEL.received)}</span>
                          </li>
                        ))}
                    </ul>
                  )}
                </section>
              </div>

              <aside className="adm-home-side">
                <section className="adm-panel">
                  <header className="adm-panel-head">
                    <h3>{t('وصول سريع')}</h3>
                  </header>
                  <ul className="adm-quick-list">
                    {['bookings', 'followup', 'complaints', 'team', 'reports', 'settings'].map((key) => {
                      const item = ADMIN_SECTIONS.find((entry) => entry.key === key)
                      if (!item) return null
                      return (
                        <li key={key}>
                          <a href={item.href}>
                            <span className="adm-quick-icon" aria-hidden="true">{NAV_ICONS[key]}</span>
                            <span>{t(item.label)}</span>
                            <span className="adm-quick-arrow" aria-hidden="true">{lang === 'ar' ? '←' : '→'}</span>
                          </a>
                        </li>
                      )
                    })}
                  </ul>
                </section>

                {complaintNew > 0 && (
                  <section className="adm-panel">
                    <header className="adm-panel-head">
                      <h3>{t('شكاوى جديدة')}</h3>
                      <a href="/admin/complaints">{t('عرض الكل')}</a>
                    </header>
                    <ul className="adm-list">
                      {complaints
                        .filter((c) => c.status === 'new')
                        .slice(0, 3)
                        .map((c) => (
                          <li key={c.id || c.code}>
                            <span className="adm-row-main">
                              <strong>{c.name || c.code || '—'}</strong>
                              <small>{t(kindLabel(c.kind))} · <span dir="ltr">{c.code}</span></small>
                            </span>
                            <span className="adm-chip">{t('جديدة')}</span>
                          </li>
                        ))}
                    </ul>
                  </section>
                )}

                {pushOff && (
                  <p className="adm-note">
                    {t('الإشعارات مقفولة من إعدادات المتصفح. لو حابب تشغّلها، افتح إعدادات الموقع في المتصفح واسمح بالإشعارات.')}
                  </p>
                )}
              </aside>
            </div>
          </div>
        )}

        {section === 'bookings' && (
          <div className={`admin-bookings-page${rows.length === 0 && !loadingList ? ' is-empty' : ''}`}>
            <div className="admin-bookings-toolbar">
            <div className="admin-section-tools">
              <button
                type="button"
                className="admin-new-booking"
                onClick={() => setNewBooking(true)}
              >
                + {t('حجز جديد')}
              </button>
              <button
                type="button"
                className="admin-export"
                onClick={() => exportBookings(bookings)}
                disabled={!bookings.length}
              >
                {t('تصدير Excel')}
              </button>
            </div>

        {confirmQueue.length > 0 && (
          <div className="admin-confirm-bar">
            <div className="admin-confirm-text">
              <strong>
                {confirmQueue.length} {t('حجز مستني تأكيد')}
              </strong>
              <span>{t('الرسالة جاهزة — افتح واتساب وابعت')}</span>
            </div>

            <a className="admin-confirm-go" href="/admin/followup">
              {t('روح للمتابعة')}
            </a>
          </div>
        )}

        <div className="admin-search-row">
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

          <FilterMenu
            label={t('تصفية')}
            options={STATUSES.map((status) => ({ value: status, label: t(STATUS_LABEL[status]) }))}
            selected={filters}
            onChange={setFilters}
          />
        </div>
            </div>

        {rows.length === 0 ? (
          <p className="admin-empty">{t('مفيش حجوزات هنا لسه.')}</p>
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-table admin-bookings-table" role="table">
              <thead role="rowgroup">
                <tr role="row">
                  <th role="columnheader" scope="col">{t('الكود')}</th>
                  <th role="columnheader" scope="col">{t('العميل')}</th>
                  <th role="columnheader" scope="col">{t('السن')}</th>
                  <th role="columnheader" scope="col">{t('الهاتف')}</th>
                  <th role="columnheader" scope="col">{t('الخدمة')}</th>
                  <th role="columnheader" scope="col">{t('الموعد')}</th>
                  <th role="columnheader" scope="col">{t('العنوان')}</th>
                  <th role="columnheader" scope="col">{t('الحالة')}</th>
                </tr>
              </thead>

              <tbody
                role="rowgroup"
                onPointerDown={(e) => {
                  const row = e.target.closest ? e.target.closest('tr') : null
                  if (row) row.classList.add('is-pressed')
                }}
                onPointerUp={(e) => {
                  const row = e.target.closest ? e.target.closest('tr') : null
                  if (row) row.classList.remove('is-pressed')
                }}
                onPointerCancel={(e) => {
                  const row = e.target.closest ? e.target.closest('tr') : null
                  if (row) row.classList.remove('is-pressed')
                }}
                onPointerLeave={(e) => {
                  const row = e.target.closest ? e.target.closest('tr') : null
                  if (row) row.classList.remove('is-pressed')
                }}
              >
                {rows.map((b) => (
                  <tr
                    role="row"
                    key={b.id}
                    className={`${isUrgent(b) ? 'urgent-row' : ''}${freshRef.current.has(b.id) ? ' is-fresh' : ''}`.trim()}
                    data-status={b.status}
                  >
                    <td role="cell" className="admin-cell-code" data-label={t('الكود')}>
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
                    <td role="cell" className="admin-cell-client" data-label={t('العميل')}>
                      <div className="admin-cell-value admin-client-cell">
                        <strong className="admin-client-name">{String(b.name || '').replace(/-/g, '\u2011')}</strong>
                        {b.patient_gender && (
                          <small className="admin-client-gender">
                            {b.patient_gender === 'female' ? t('أنثى') : t('ذكر')}
                          </small>
                        )}
                        <span className="admin-row-actions admin-row-actions--inline">
                          {rowActions(b)}
                        </span>
                      </div>
                    </td>
                    <td role="cell" className={`admin-cell-age${b.patient_age ? '' : ' is-empty'}`} data-label={t('السن')}>
                      {b.patient_age ? (
                        <span className="admin-age-value">{b.patient_age} {t('سنة')}</span>
                      ) : null}
                    </td>
                    <td role="cell" className="admin-cell-phone" data-label={t('الهاتف')}>
                      <a className="admin-phone-link" href={`tel:${b.phone}`} dir="ltr">{b.phone}</a>
                    </td>
                    <td role="cell" className="admin-cell-service" data-label={t('الخدمة')}>
                      <div className="admin-cell-value">
                        <span>{serviceLabel(b.service, t)}</span>
                        <small>
                          {b.duration || '-'} · {b.nurse || '-'}
                        </small>
                        <small className={isUrgent(b) ? 'admin-req-urgent' : undefined}>
                          {b.request_type === 'scheduled'
                            ? t('موعد مسبق')
                            : wasUrgent(b)
                              ? t('كانت طارئة')
                              : t('طارئ الآن')}
                        </small>
                      </div>
                    </td>
                    <td role="cell" className={`admin-cell-when${b.scheduled_date ? '' : ' is-empty'}`} data-label={t('الموعد')}>
                      {b.scheduled_date ? (
                        <div className="admin-cell-value">
                          <span className="admin-when-date" dir="ltr">{b.scheduled_date}</span>
                          {b.scheduled_time ? (
                            <small className="admin-when-time" dir="ltr">
                              {time12(b.scheduled_time, lang !== 'en')}
                            </small>
                          ) : null}
                        </div>
                      ) : null}
                    </td>
                    <td role="cell" className={`admin-address admin-cell-address${b.address ? '' : ' is-empty'}`} data-label={t('العنوان')}>
                      <div className="admin-cell-value">{b.address || '-'}</div>
                    </td>
                    <td role="cell" className="admin-cell-status" data-label={t('الحالة')}>
                      <div className="admin-status-cell admin-cell-value">
                        <Select
                          value={b.status}
                          disabled={savingId === b.id}
                          ariaLabel={t('حالة الحجز')}
                          onChange={(next) => changeStatus(b, next)}
                          options={STATUSES.map((status) => ({
                            value: status,
                            label: t(STATUS_LABEL[status]),
                          }))}
                        />

                      </div>
                    </td>
                    <td role="cell" className="admin-cell-actions" data-label={t('إجراءات')}>
                      <div className="admin-row-actions">
                        {rowActions(b)}
                        <button
                          type="button"
                          className={`admin-del admin-del--row${deleteArmed === b.id ? ' armed' : ''}`}
                          onClick={() => removeBooking(b)}
                          disabled={savingId === b.id}
                        >
                          {deleteArmed === b.id ? t('متأكد؟ احذف') : t('حذف')}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* كارت الموبايل: ماركب منفصل بمجموعات بعناوين، والجدول بيفضل للديسكتوب */}
        <div className="admin-booking-cards">
          {rows.map((b) => (
            <article
              className={`ab-card${isUrgent(b) ? ' is-urgent' : ''}${freshRef.current.has(b.id) ? ' is-fresh' : ''}`}
              key={`card-${b.id}`}
            >
              <header className="ab-head">
                <a className="ab-code" href={`/track?code=${b.code}`} target="_blank" rel="noreferrer" dir="ltr">
                  {b.code}
                </a>
                <span className="ab-date" dir="ltr">{formatWhen(b.created_at)}</span>
                <button type="button" className="admin-detail" onClick={() => setDetail(b)}>
                  {t('تفاصيل')}
                </button>
              </header>

              <dl className="ab-rows">
                <div className="ab-row"><dt>{t('الاسم')}</dt><dd>{b.name}</dd></div>
                {(b.patient_age || b.patient_age === 0) && (
                  <div className="ab-row"><dt>{t('العمر')}</dt><dd>{`${b.patient_age} ${t('سنة')}`}</dd></div>
                )}
                {b.patient_gender && (
                  <div className="ab-row"><dt>{t('النوع')}</dt><dd>{b.patient_gender === 'female' ? t('أنثى') : t('ذكر')}</dd></div>
                )}
                <div className="ab-row"><dt>{t('الهاتف')}</dt><dd><span dir="ltr">{b.phone}</span></dd></div>
                <div className="ab-row"><dt>{t('الخدمة')}</dt><dd>{serviceLabel(b.service, t)}</dd></div>
                {b.duration && (
                  <div className="ab-row"><dt>{t('المدة')}</dt><dd>{b.duration}</dd></div>
                )}
                {b.nurse && (
                  <div className="ab-row"><dt>{t('نوع الممرض')}</dt><dd>{b.nurse}</dd></div>
                )}
                <div className="ab-row">
                  <dt>{t('نوع الطلب')}</dt>
                  <dd className={isUrgent(b) ? 'ab-urgent-text' : undefined}>
                    {b.request_type === 'scheduled'
                      ? t('موعد مسبق')
                      : wasUrgent(b)
                        ? t('كانت طارئة')
                        : t('طارئ الآن')}
                  </dd>
                </div>
                {b.scheduled_date && (
                  <div className="ab-row"><dt>{t('التاريخ')}</dt><dd><span dir="ltr">{b.scheduled_date}</span></dd></div>
                )}
                {b.scheduled_time && (
                  <div className="ab-row"><dt>{t('الوقت')}</dt><dd><span dir="ltr">{time12(b.scheduled_time, lang !== 'en')}</span></dd></div>
                )}
                {b.address && (
                  <div className="ab-row"><dt>{t('العنوان')}</dt><dd>{b.address}</dd></div>
                )}
              </dl>

              <div className="ab-status">
                <Select
                  value={b.status}
                  disabled={savingId === b.id}
                  ariaLabel={t('حالة الحجز')}
                  onChange={(next) => changeStatus(b, next)}
                  options={STATUSES.map((status) => ({
                    value: status,
                    label: t(STATUS_LABEL[status]),
                  }))}
                />

                <button
                  type="button"
                  className={`admin-del${deleteArmed === b.id ? ' armed' : ''}`}
                  onClick={() => removeBooking(b)}
                  disabled={savingId === b.id}
                >
                  {deleteArmed === b.id ? t('متأكد؟ احذف') : t('حذف')}
                </button>
              </div>

              <div className="ab-actions">
                {rowActions(b)}
              </div>
            </article>
          ))}
        </div>

        {detail && (
          <BookingDetail
            onConfirm={confirmOnWhatsApp}
            booking={detail}
            onClose={() => setDetail(null)}
            onNotesSaved={(notes) => {
              setBookings((list) =>
                list.map((row) => (row.id === detail.id ? { ...row, admin_notes: notes } : row))
              )
              setDetail((row) => (row ? { ...row, admin_notes: notes } : row))
            }}
          />
        )}
          </div>
        )}

        {section === 'complaints' && (
          <>
            <div className="admin-search">
              <input
                type="search"
                value={complaintSearch}
                onChange={(e) => setComplaintSearch(e.target.value)}
                placeholder={t('ابحث بالكود أو الاسم أو رقم الهاتف أو نص الشكوى')}
                aria-label={t('بحث في الشكاوى')}
              />
              {complaintSearch && (
                <button type="button" onClick={() => setComplaintSearch('')}>
                  {t('مسح')}
                </button>
              )}
            </div>

            <FilterMenu
              label={t('تصفية')}
              options={COMPLAINT_STATUS.map((status) => ({
                value: status,
                label: t(COMPLAINT_STATUS_LABEL[status]),
              }))}
              selected={complaintFilters}
              onChange={setComplaintFilters}
            />

            {complaintList.length === 0 ? (
              <p className="admin-empty">{t('مفيش شكاوى في القسم ده.')}</p>
            ) : (
              <div className="admin-complaint-list">
                {complaintList.map((item) => (
                  <article className="admin-complaint" key={item.id}>
                    <header>
                      <strong>{item.name}</strong>
                      <span className={'admin-complaint-kind ' + item.kind}>
                        {t(kindLabel(item.kind))}
                      </span>
                      <span className={'admin-complaint-status ' + item.status}>
                        {t(COMPLAINT_STATUS_LABEL[item.status] || COMPLAINT_STATUS_LABEL.new)}
                      </span>
                      <small dir="ltr">{formatWhen(item.created_at)}</small>
                    </header>

                    <div className="admin-complaint-meta">
                      <span dir="ltr">{item.code}</span>
                      <a href={`tel:${item.phone}`} dir="ltr">{item.phone}</a>
                      <a
                        href={`https://wa.me/${waNumber(item.phone)}`}
                        target="_blank"
                        rel="noreferrer"
                      >
                        {t('واتساب')}
                      </a>
                      {item.booking_code && (
                        <span className="admin-complaint-booking" dir="ltr">
                          {t('حجز')}: {item.booking_code}
                        </span>
                      )}
                    </div>

                    <p className="admin-complaint-text">{item.message}</p>


                    {item.reply && complaintReply[item.id] === undefined && (
                      <div className="admin-complaint-reply">
                        <span className="admin-complaint-reply-head">{t('الرد')}</span>
                        <p>{item.reply}</p>
                        <button
                          type="button"
                          className="admin-complaint-edit"
                          onClick={() =>
                            setComplaintReply((prev) => ({ ...prev, [item.id]: item.reply }))
                          }
                        >
                          {t('تعديل الرد')}
                        </button>
                      </div>
                    )}

                    {item.reply_draft && complaintReply[item.id] === undefined && (
                      <div className="admin-complaint-draft">
                        <div className="admin-complaint-draft-head">
                          <span>{t('مسودة رد تلقائي')}</span>
                          <span className="admin-reply-tools">
                            <button
                              type="button"
                              onClick={() => publishComplaintDraft(item)}
                              disabled={complaintBusy === item.id}
                            >
                              {t('نشر')}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setComplaintReply((prev) => ({
                                  ...prev,
                                  [item.id]: item.reply_draft,
                                }))
                              }
                            >
                              {t('تعديل')}
                            </button>
                            <button
                              type="button"
                              className="admin-out"
                              onClick={() => dropComplaintDraft(item)}
                              disabled={complaintDraftBusy === item.id}
                            >
                              {t('مسح')}
                            </button>
                          </span>
                        </div>
                        <p>{item.reply_draft}</p>
                      </div>
                    )}

                    {complaintReply[item.id] !== undefined && (
                      <textarea
                        className="admin-complaint-input"
                        rows={3}
                        maxLength={1500}
                        value={complaintReply[item.id] ?? ''}
                        onChange={(e) =>
                          setComplaintReply((prev) => ({ ...prev, [item.id]: e.target.value }))
                        }
                        placeholder={t('اكتب الرد اللي هيوصل لصاحب الشكوى')}
                      />
                    )}

                    {complaintReply[item.id] === undefined && !item.reply_draft && (
                      <button
                        type="button"
                        className="admin-complaint-write"
                        onClick={() =>
                          setComplaintReply((prev) => ({ ...prev, [item.id]: item.reply || '' }))
                        }
                      >
                        {t('اكتب رد بنفسك')}
                      </button>
                    )}

                    <div className="admin-complaint-actions">
                      <button
                        type="button"
                        className="admin-complaint-auto"
                        onClick={() => generateComplaintReply(item)}
                        disabled={
                          complaintDraftBusy === item.id ||
                          complaintBusy === item.id ||
                          Boolean(item.reply) ||
                          Boolean(item.reply_draft) ||
                          complaintReply[item.id] !== undefined
                        }
                      >
                        {complaintDraftBusy === item.id ? t('بيكتب...') : t('رد تلقائي')}
                      </button>

                      {complaintReply[item.id] !== undefined && (
                        <>
                          <button
                            type="button"
                            className="admin-complaint-send"
                            onClick={() => saveComplaintReply(item)}
                            disabled={
                              complaintBusy === item.id ||
                              !String(complaintReply[item.id] ?? '').trim()
                            }
                          >
                            {complaintBusy === item.id ? t('بنحفظ...') : t('حفظ وإرسال الرد')}
                          </button>

                          <button
                            type="button"
                            className="admin-out"
                            onClick={() => {
                              setComplaintReply((prev) => {
                                const next = { ...prev }
                                delete next[item.id]
                                return next
                              })
                              if (item.reply_draft) dropComplaintDraft(item)
                            }}
                          >
                            {t('إلغاء')}
                          </button>
                        </>
                      )}

                      {item.reply && (
                        <button
                          type="button"
                          className="admin-out"
                          onClick={() => wipeComplaintReply(item)}
                          disabled={complaintBusy === item.id}
                        >
                          {t('مسح الرد')}
                        </button>
                      )}

                      <button
                        type="button"
                        className="admin-complaint-delete"
                        onClick={() => removeComplaint(item)}
                        disabled={complaintBusy === item.id}
                      >
                        {t('حذف الشكوى')}
                      </button>

                      {item.status !== 'closed' && (
                        <button
                          type="button"
                          className="admin-out"
                          onClick={() => changeComplaintStatus(item, 'closed')}
                          disabled={complaintBusy === item.id}
                        >
                          {t('إغلاق الشكوى')}
                        </button>
                      )}

                      {item.status === 'closed' && (
                        <button
                          type="button"
                          onClick={() => changeComplaintStatus(item, 'replying')}
                          disabled={complaintBusy === item.id}
                        >
                          {t('إعادة فتح')}
                        </button>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </>
        )}

        {section === 'reviews' && (
          <>
            <section className="admin-reviews">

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

          </>
        )}

        {STORE_ENABLED && section === 'store' && <AdminStore />}
        {section === 'banners' && <AdminBanners />}

        {section === 'settings' && <AdminSettings />}

        {section === 'monitoring' && <AdminMonitoring />}

        {section === 'accounts' && <AdminAccounts />}

        {section === 'medical' && <AdminMedical />}

        {section === 'team' && <AdminTeam />}

        {section === 'reports' && <AdminReports />}

        {section === 'followup' && <AdminFollowup />}

        {newBooking && (
          <AdminNewBooking
            bookings={bookings}
            onClose={() => setNewBooking(false)}
            onCreated={(row) => {
              if (row && row.code) {
                load()
              }
            }}
          />
        )}

        {section === 'trash' && <AdminTrash />}

        {section === 'notifications' && <AdminNotifications />}

        {section === 'visits' && !visits && (
          <p className="admin-empty">{t('بنجيب الأرقام...')}</p>
        )}

        {section === 'visits' && visits && (
          <div className="admin-visits-page">

            <div className="admin-visits">
            <div className="admin-visits-grid">
              <div className="admin-visit-stat">
                <strong>{visits.today ?? 0}</strong>
                <span>{t('زوار النهاردة')}</span>
                <small>
                  {visits.today_unique ?? 0} {t('زائر فريد')}
                </small>
              </div>

              <div className="admin-visit-stat">
                <strong>{visits.week ?? 0}</strong>
                <span>{t('آخر ٧ أيام')}</span>
              </div>

              <div className="admin-visit-stat">
                <strong>{visits.total ?? 0}</strong>
                <span>{t('الإجمالي')}</span>
              </div>

              <div className="admin-visit-stat">
                <strong>{visits.total_unique ?? 0}</strong>
                <span>{t('زوار فريدين')}</span>
              </div>
            </div>

            {Array.isArray(visits.top_pages) && visits.top_pages.length > 0 && (
              <div className="admin-visits-pages">
                <h4>{t('أكتر الصفحات زيارة')}</h4>
                <ul>
                  {visits.top_pages.map((row) => (
                    <li key={row.path}>
                      <span dir="ltr">{row.path}</span>
                      <b>{row.hits}</b>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
                </div>
        )}
      </div>
    </section>
  )
}

export default Admin
