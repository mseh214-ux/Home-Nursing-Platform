import { useEffect, useRef } from 'react'
import { SECTIONS, SectionIcon } from './sections'

function DashboardShell({ name, ar, section, children, onSignOut }) {
  const L = (a, e) => (ar ? a : e)
  const active = section ? section.slug : 'overview'
  const activeRef = useRef(null)

  /* keep the current section visible in the mobile strip */
  useEffect(() => {
    if (activeRef.current) {
      activeRef.current.scrollIntoView({ block: 'nearest', inline: 'center' })
    }
  }, [active])

  return (
    <main className="dash">
      <section className="dash-hero">
        <span className="dash-avatar" aria-hidden="true">
          {(name || L('م', 'M')).trim().charAt(0)}
        </span>
        <div className="dash-hero-text">
          <h1 className="dash-hello">
            {L('أهلاً، ', 'Welcome, ')}
            {name || L('بيك', 'there')}
          </h1>
          <p className="dash-sub">
            {L('مرحباً بك في حسابك على Medcare', 'Welcome to your Medcare account')}
          </p>
        </div>
        <span className="dash-pill">{L('حساب نشط', 'Active account')}</span>
      </section>

      <div className="dash-body">
        <nav className="dash-nav" aria-label={L('أقسام الحساب', 'Account sections')}>
          <a
            href="/account"
            ref={active === 'overview' ? activeRef : undefined}
            className={`dash-link${active === 'overview' ? ' active' : ''}`}
            aria-current={active === 'overview' ? 'page' : undefined}
          >
            <SectionIcon name="home" />
            <span>{L('نظرة عامة', 'Overview')}</span>
          </a>

          {SECTIONS.map((item, index) => (
            <a
              key={item.slug}
              href={`/account/${item.slug}`}
              ref={active === item.slug ? activeRef : undefined}
              className={`dash-link${active === item.slug ? ' active' : ''}`}
              aria-current={active === item.slug ? 'page' : undefined}
            >
              <SectionIcon name={item.icon} />
              <span className="dash-link-text">
                <em>{String(index + 1).padStart(2, '0')}</em>
                <span>{ar ? item.ar : item.en}</span>
              </span>
              {item.soon && <b className="dash-soon">{L('قريبًا', 'Soon')}</b>}
            </a>
          ))}

          <button type="button" className="dash-link dash-signout" onClick={onSignOut}>
            <SectionIcon name="shield" />
            <span>{L('تسجيل الخروج', 'Sign out')}</span>
          </button>
        </nav>

        <div className="dash-content">{children}</div>
      </div>
    </main>
  )
}

export default DashboardShell
