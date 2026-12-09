import { SectionIcon } from './sections'

/* The account area is one page now: the personal details, nothing else.
   The hero stays, the section menu is gone, and signing out sits at the
   bottom in red. */
function DashboardShell({ name, ar, children, onSignOut }) {
  const L = (a, e) => (ar ? a : e)

  return (
    <main className="dash dash-solo">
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
        <div className="dash-content">{children}</div>
      </div>

      <div className="dash-out">
        <button type="button" className="dash-row dash-row-out" onClick={onSignOut}>
          <span className="dash-row-icon">
            <SectionIcon name="logout" />
          </span>
          <span className="dash-row-mid">
            <span className="dash-row-label">{L('تسجيل الخروج', 'Sign out')}</span>
          </span>
          <span className="dash-row-end" aria-hidden="true" />
        </button>
      </div>
    </main>
  )
}

export default DashboardShell
