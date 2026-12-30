import { useEffect, useMemo, useState } from 'react'
import { STATUS_LABEL, cancelBooking } from '../../lib/bookings'
import { fetchMedicalFile } from '../../lib/medical'
import { logActivity, serviceName } from '../../lib/accountData'
import { toast } from '../../lib/toast'
import { SectionIcon } from './sections'

const STATUS_EN = {
  received: 'Request received',
  confirmed: 'Appointment confirmed',
  on_the_way: 'Nurse on the way',
  done: 'Service completed',
  cancelled: 'Cancelled',
}

const TABS = [
  { id: 'upcoming', ar: 'الجاية', en: 'Upcoming' },
  { id: 'past', ar: 'السابقة', en: 'Past' },
  { id: 'all', ar: 'الكل', en: 'All' },
]

const OPEN = ['received', 'confirmed', 'on_the_way']

function BookingsSection({ bookings, loading, error, ar, user, onChanged }) {
  const L = (a, e) => (ar ? a : e)
  const [tab, setTab] = useState('upcoming')
  const [medical, setMedical] = useState(null)
  const [busy, setBusy] = useState('')

  useEffect(() => {
    const userId = user && user.id
    if (!userId) return
    let alive = true
    fetchMedicalFile(userId)
      .then((row) => {
        if (alive) setMedical(row)
      })
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [user && user.id])

  const live = useMemo(() => (bookings || []).filter((b) => b.status !== 'cancelled'), [bookings])

  const rows = useMemo(() => {
    if (tab === 'upcoming') return live.filter((b) => OPEN.includes(b.status))
    if (tab === 'past') return live.filter((b) => b.status === 'done')
    return live
  }, [live, tab])

  const cancel = async (booking) => {
    const ok = window.confirm(
      L(
        'متأكد إنك عايز تلغي الحجز؟ الإلغاء متاح قبل الموعد بـ48 ساعة على الأقل.',
        'Cancel this booking? Cancellation is available up to 48 hours before the appointment.',
      ),
    )
    if (!ok) return
    setBusy(booking.code)
    try {
      await cancelBooking(booking.code, L('إلغاء من لوحة الحساب', 'Cancelled from the account dashboard'))
      await logActivity(user && user.id, 'booking.cancel', booking.service || booking.code)
      toast.success(L('تم إلغاء الحجز', 'Booking cancelled'))
      if (onChanged) onChanged()
    } catch (err) {
      toast.error(L('مقدرناش نلغي الحجز', 'Could not cancel the booking'), err && err.message ? err.message : '')
    } finally {
      setBusy('')
    }
  }

  const hint =
    !loading && live.some((b) => OPEN.includes(b.status)) && (!medical || (medical.completeness || 0) < 60)

  return (
    <section className="account-card">
      <div className="acc-card-head">
        <div>
          <p className="account-note">
            {L('كل حجز عملته، حالته، وموعده. تقدر تتابع أو تلغي أو تحجز تاني من هنا.',
               'Every booking you made, its status and time. Track, cancel or book again from here.')}
          </p>
        </div>
        <a className="main-button acc-btn-inline" href="/booking">
          {L('حجز جديد', 'New booking')}
        </a>
      </div>

      <div className="dash-tabs">
        {TABS.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`dash-tab${tab === item.id ? ' active' : ''}`}
            onClick={() => setTab(item.id)}
          >
            {L(item.ar, item.en)}
          </button>
        ))}
      </div>

      {hint && (
        <div className="med-alert med-booking-hint">
          <strong>{L('ملفك الطبي ناقص', 'Your medical file is incomplete')}: </strong>
          {L(
            'عندك حجز جاي، والممرض محتاج يعرف التاريخ المرضي والحساسية والأدوية قبل الزيارة.',
            'You have an upcoming booking and the nurse needs your history, allergies and medications before the visit.',
          )}{' '}
          <a href="/account/medical">{L('استكمل الملف', 'Complete the file')}</a>
        </div>
      )}

      {loading && <p className="account-note">{L('بنحضر حجوزاتك…', 'Loading your bookings…')}</p>}

      {!loading && error && (
        <p className="account-note">
          {L('مش قادرين نجيب حجوزاتك دلوقتي.', 'Could not load your bookings right now.')}
        </p>
      )}

      {!loading && !error && rows.length === 0 && (
        <div className="acc-empty">
          <span className="acc-empty-icon"><SectionIcon name="calendar" /></span>
          <p>
            {tab === 'past'
              ? L('مفيش زيارات مكتملة لسه.', 'No completed visits yet.')
              : L('مفيش حجوزات هنا. أي حجز تعمله وانت داخل بحسابك هيظهر هنا لوحده.',
                  'No bookings here. Any booking you make while signed in shows up here.')}
          </p>
          <a className="account-ghost" href="/booking">{L('احجز خدمة', 'Book a service')}</a>
        </div>
      )}

      {!loading && !error && rows.length > 0 && (
        <ul className="acc-booking-list">
          {rows.map((booking) => (
            <li key={booking.id || booking.code} className="acc-booking-card">
              <div className="acc-booking-top">
                <div className="acc-booking-title">
                  <strong>{serviceName(booking.service, ar)}</strong>
                  <small dir="ltr">{booking.code}</small>
                </div>
                <span className={`dash-status s-${booking.status}`}>
                  {L(STATUS_LABEL[booking.status] || booking.status, STATUS_EN[booking.status] || booking.status)}
                </span>
              </div>

              <dl className="acc-rows acc-rows-tight">
                <div>
                  <dt>{L('الموعد', 'When')}</dt>
                  <dd dir="ltr">
                    {[booking.scheduled_date, booking.scheduled_time].filter(Boolean).join(' · ') || '—'}
                  </dd>
                </div>
                <div>
                  <dt>{L('العنوان', 'Address')}</dt>
                  <dd>{booking.address || '—'}</dd>
                </div>
                <div>
                  <dt>{L('الممرض', 'Nurse')}</dt>
                  <dd>{booking.nurse || L('هيتحدد قبل الزيارة', 'Confirmed before the visit')}</dd>
                </div>
              </dl>

              <div className="acc-booking-actions">
                <a className="acc-link" href={`/track?code=${encodeURIComponent(booking.code || '')}`}>
                  {L('متابعة الطلب', 'Track')}
                </a>
                <a className="acc-link" href="/booking">{L('إعادة حجز', 'Book again')}</a>
                {booking.status === 'received' && (
                  <button
                    type="button"
                    className="acc-link danger"
                    onClick={() => cancel(booking)}
                    disabled={busy === booking.code}
                  >
                    {busy === booking.code ? L('بيلغي…', 'Cancelling…') : L('إلغاء الحجز', 'Cancel')}
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

export default BookingsSection
