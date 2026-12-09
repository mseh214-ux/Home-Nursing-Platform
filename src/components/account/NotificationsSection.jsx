import { STATUS_LABEL } from '../../lib/bookings'

function NotificationsSection({ bookings, loading, ar }) {
  const L = (a, e) => (ar ? a : e)

  const items = bookings
    .map((b) => ({
      id: b.id || b.code,
      code: b.code,
      status: b.status,
      when: b.status_at || b.created_at,
      service: b.service,
    }))
    .sort((a, b) => new Date(b.when || 0) - new Date(a.when || 0))

  return (
    <section className="account-card">
      <h2>{L('الإشعارات', 'Notifications')}</h2>

      {loading && <p className="account-note">{L('لحظة…', 'One moment…')}</p>}

      {!loading && items.length === 0 && (
        <p className="account-note">
          {L('مفيش إشعارات لسه. أول ما تعمل حجز هتلاقي تحديثاته هنا.',
             'No notifications yet. Booking updates will show up here.')}
        </p>
      )}

      {!loading && items.length > 0 && (
        <ul className="dash-notes">
          {items.map((n) => (
            <li key={`${n.id}-${n.status}`}>
              <span className={`dash-dot s-${n.status}`} />
              <div>
                <strong>{L(STATUS_LABEL[n.status] || n.status, n.status)}</strong>
                <p className="account-note">
                  {n.service || L('حجز', 'Booking')} · <span dir="ltr">{n.code}</span>
                </p>
              </div>
              <time dir="ltr">{(n.when || '').slice(0, 10)}</time>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

export default NotificationsSection
