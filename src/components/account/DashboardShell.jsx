import { useEffect, useRef } from 'react'
import { GROUPS, sectionsOfGroup, SectionIcon } from './sections'

function Row({ href, active, icon, label, soon, soonLabel, onClick, variant }) {
  const Tag = href ? 'a' : 'button'
  const props = href
    ? { href, 'aria-current': active ? 'page' : undefined }
    : { type: 'button', onClick }
  return (
    <Tag
      className={`dash-row${active ? ' active' : ''}${variant ? ` ${variant}` : ''}`}
      {...props}
    >
      <span className="dash-row-icon">
        <SectionIcon name={icon} />
      </span>
      <span className="dash-row-mid">
        <span className="dash-row-label">{label}</span>
        {soon && <b className="dash-soon">{soonLabel}</b>}
      </span>
      <span className="dash-row-end" aria-hidden="true">
        <SectionIcon name="chevron" className="dash-row-arrow" />
      </span>
    </Tag>
  )
}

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
          <div className="dash-group">
            <a
              href="/account"
              ref={active === 'overview' ? activeRef : undefined}
              className={`dash-row${active === 'overview' ? ' active' : ''}`}
              aria-current={active === 'overview' ? 'page' : undefined}
            >
              <span className="dash-row-icon">
                <SectionIcon name="home" />
              </span>
              <span className="dash-row-mid">
                <span className="dash-row-label">{L('نظرة عامة', 'Overview')}</span>
              </span>
              <span className="dash-row-end" aria-hidden="true">
                <SectionIcon name="chevron" className="dash-row-arrow" />
              </span>
            </a>
          </div>

          {GROUPS.map((group) => (
            <div className="dash-group" key={group.id}>
              <h2 className="dash-group-title">{ar ? group.ar : group.en}</h2>
              {sectionsOfGroup(group.id).map((item) => (
                <div key={item.slug} ref={active === item.slug ? activeRef : undefined}>
                  <Row
                    href={`/account/${item.slug}`}
                    active={active === item.slug}
                    icon={item.icon}
                    label={ar ? item.ar : item.en}
                    soon={item.soon}
                    soonLabel={L('قريباً', 'Soon')}
                  />
                </div>
              ))}
            </div>
          ))}

          <div className="dash-nav-out">
            <Row
              icon="logout"
              label={L('تسجيل الخروج', 'Sign out')}
              onClick={onSignOut}
              variant="dash-row-out"
            />
          </div>
        </nav>

        <div className="dash-content">{children}</div>
      </div>
    </main>
  )
}

export default DashboardShell
