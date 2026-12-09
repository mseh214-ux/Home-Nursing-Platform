import { SECTIONS, SectionIcon } from './sections'

function Overview({ bookings, loading, ar }) {
  const L = (a, e) => (ar ? a : e)
  const total = bookings.length
  const upcoming = bookings.filter((b) => b.status === 'received' || b.status === 'confirmed' || b.status === 'on_the_way')
  const next = upcoming[0] || null

  const stats = [
    { label: L('إجمالي الحجوزات', 'Total bookings'), value: loading ? '…' : String(total).padStart(2, '0'), icon: 'calendar', href: '/account/bookings' },
    { label: L('حجوزات جارية', 'Open bookings'), value: loading ? '…' : String(upcoming.length).padStart(2, '0'), icon: 'pulse', href: '/account/bookings' },
    { label: L('ملفي الطبي', 'Medical file'), value: L('قريبًا', 'Soon'), icon: 'heart', href: '/account/medical', soon: true },
    { label: L('المحفظة', 'Wallet'), value: L('قريبًا', 'Soon'), icon: 'wallet', href: '/account/wallet', soon: true },
  ]

  return (
    <>
      <div className="dash-stats">
        {stats.map((s) => (
          <a key={s.label} className="dash-stat" href={s.href}>
            <span className="dash-stat-icon"><SectionIcon name={s.icon} /></span>
            <strong>{s.value}</strong>
            <small>{s.label}</small>
          </a>
        ))}
      </div>

      {next && (
        <section className="account-card">
          <h2>{L('أقرب حجز', 'Next booking')}</h2>
          <dl className="account-rows">
            <div>
              <dt>{L('الخدمة', 'Service')}</dt>
              <dd>{next.service || '—'}</dd>
            </div>
            <div>
              <dt>{L('الموعد', 'When')}</dt>
              <dd dir="ltr">{[next.scheduled_date, next.scheduled_time].filter(Boolean).join(' ') || '—'}</dd>
            </div>
            <div>
              <dt>{L('الحالة', 'Status')}</dt>
              <dd>{L('قيد المتابعة', 'In progress')}</dd>
            </div>
          </dl>
          <a className="account-ghost" href={`/track?code=${encodeURIComponent(next.code || '')}`}>
            {L('متابعة الطلب', 'Track this booking')}
          </a>
        </section>
      )}

      <section className="account-card">
        <h2>{L('محتاج مساعدة؟', 'Need a hand?')}</h2>
        <p className="account-note">
          {L('فريق ميدكير معاك على واتساب أو على التليفون في أي وقت.',
             'The Medcare team is on WhatsApp or the phone whenever you need it.')}
        </p>
        <div className="profile-actions">
          <a className="main-button" href="https://wa.me/201021323348" target="_blank" rel="noreferrer">
            {L('كلمنا واتساب', 'Message us on WhatsApp')}
          </a>
          <a className="account-ghost" href="/account/support">
            {L('الدعم الفني', 'Support')}
          </a>
        </div>
      </section>
    </>
  )
}

export default Overview
