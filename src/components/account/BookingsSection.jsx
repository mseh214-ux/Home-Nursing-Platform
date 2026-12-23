import { useEffect, useMemo, useState } from 'react'
import { STATUS_LABEL } from '../../lib/bookings'
import { fetchMedicalFile } from '../../lib/medical'

const TABS = [
  { id: 'all', ar: 'الكل', en: 'All' },
  { id: 'open', ar: 'الجارية', en: 'Open' },
  { id: 'done', ar: 'المكتملة', en: 'Completed' },
]

function BookingsSection({ bookings, loading, error, ar, user }) {
  const L = (a, e) => (ar ? a : e)
  const [tab, setTab] = useState('all')
  const [medical, setMedical] = useState(null)

  /* الحجز محتاج ملف طبي: لو المريض عنده حجز شغّال وملفه ناقص، بنقوله من هنا */
  useEffect(() => {
    const userId = user && user.id
    if (!userId) return
    let alive = true
    fetchMedicalFile(userId)
      .then((row) => { if (alive) setMedical(row) })
      .catch(() => {})
    return () => { alive = false }
  }, [user])

  /* a cancelled booking is gone from the customer's list entirely */
  const live = useMemo(() => bookings.filter((b) => b.status !== 'cancelled'), [bookings])

  const rows = useMemo(() => {
    if (tab === 'open') return live.filter((b) => b.status !== 'done')
    if (tab === 'done') return live.filter((b) => b.status === 'done')
    return live
  }, [live, tab])

  return (
    <section className="account-card">
      <h2>{L('حجوزاتي', 'My bookings')}</h2>

      <div className="dash-tabs">
        {TABS.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`dash-tab${tab === item.id ? ' active' : ''}`}
            onClick={() => setTab(item.id)}
          >
            {ar ? item.ar : item.en}
          </button>
        ))}
      </div>

      {!loading && live.some((b) => b.status !== 'done') && (!medical || (medical.completeness || 0) < 60) && (
        <div className="med-alert med-booking-hint">
          <strong>{L('ملفك الطبي ناقص', 'Your medical file is incomplete')}: </strong>
          {L('عندك حجز جاي، والممرض محتاج يعرف التاريخ المرضي والحساسية والأدوية قبل الزيارة.',
             'You have an upcoming booking and the nurse needs your history, allergies and medications before the visit.')}
          {' '}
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
        <div className="dash-empty">
          <p className="account-note">
            {L('مفيش حجوزات هنا لسه. أي حجز تعمله وانت داخل بحسابك هيظهر هنا لوحده.',
               'No bookings here yet. Any booking you make while signed in shows up here.')}
          </p>
          <a className="main-button" href="/booking">{L('احجز خدمة', 'Book a service')}</a>
        </div>
      )}

      {!loading && !error && rows.length > 0 && (
        <ul className="dash-bookings">
          {rows.map((b) => (
            <li key={b.id || b.code} className="dash-booking">
              <div className="dash-booking-head">
                <strong>{b.service || L('خدمة', 'Service')}</strong>
                <span className={`dash-status s-${b.status}`}>
                  {L(STATUS_LABEL[b.status] || b.status, b.status)}
                </span>
              </div>
              <p className="account-note" dir="ltr">
                {[b.scheduled_date, b.scheduled_time].filter(Boolean).join(' · ') || '—'}
              </p>
              <p className="account-note">
                {b.address || '—'}
                {b.nurse ? ` · ${b.nurse}` : ''}
              </p>
              <div className="dash-booking-actions">
                <a href={`/track?code=${encodeURIComponent(b.code || '')}`}>
                  {L('متابعة الطلب', 'Track')}
                </a>
                <a href="/booking">{L('إعادة حجز', 'Book again')}</a>
                <span className="dash-code" dir="ltr">{b.code}</span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

export default BookingsSection
