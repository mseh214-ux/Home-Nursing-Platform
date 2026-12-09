import { useMemo, useState } from 'react'
import { STATUS_LABEL } from '../../lib/bookings'

const TABS = [
  { id: 'all', ar: 'الكل', en: 'All' },
  { id: 'open', ar: 'الجارية', en: 'Open' },
  { id: 'done', ar: 'المكتملة', en: 'Completed' },
  { id: 'cancelled', ar: 'الملغاة', en: 'Cancelled' },
]

function BookingsSection({ bookings, loading, error, ar }) {
  const L = (a, e) => (ar ? a : e)
  const [tab, setTab] = useState('all')

  const rows = useMemo(() => {
    if (tab === 'open') return bookings.filter((b) => b.status !== 'done' && b.status !== 'cancelled')
    if (tab === 'done') return bookings.filter((b) => b.status === 'done')
    if (tab === 'cancelled') return bookings.filter((b) => b.status === 'cancelled')
    return bookings
  }, [bookings, tab])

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
