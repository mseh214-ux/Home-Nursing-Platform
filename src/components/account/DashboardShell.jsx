import { useState } from 'react'
import { toast } from '../../lib/toast'
import { SectionIcon } from './sections'

/* The account area is one page now: the personal details, nothing else.
   Signing out and deleting the account sit together at the bottom, and the
   delete only runs after a second, explicit confirmation. */
function DashboardShell({ name, ar, children, onSignOut, onDeleteAccount }) {
  const L = (a, e) => (ar ? a : e)
  /* the greeting uses the first name only, the way people are greeted */
  const first = (name || '').trim().split(/\s+/)[0]
  const [confirming, setConfirming] = useState(false)
  const [deleting, setDeleting] = useState(false)

  const remove = async () => {
    setDeleting(true)
    try {
      await onDeleteAccount()
    } catch (err) {
      toast.error(err && err.message ? err.message : L('مقدرناش نحذف الحساب', 'Could not delete the account'))
      setDeleting(false)
      setConfirming(false)
    }
  }

  return (
    <main className="dash dash-solo">
      <div className="dash-top">
        <a className="dash-back" href="/">
          <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
            <path d="M9.3 6.3 8 7.6l4.4 4.4L8 16.4l1.3 1.3L15 12z" fill="currentColor" />
          </svg>
          {L('رجوع للرئيسية', 'Back to home')}
        </a>
      </div>

      <section className="dash-hero">
        <span className="dash-avatar" aria-hidden="true">
          {(name || L('م', 'M')).trim().charAt(0)}
        </span>
        <div className="dash-hero-text">
          <h1 className="dash-hello">
            {first ? L(`أهلاً ${first}`, `Welcome, ${first}`) : L('أهلاً بيك', 'Welcome')}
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

      <div className="dash-shortcut">
        <a className="dash-row" href="/account/bookings">
          <span className="dash-row-icon">
            <SectionIcon name="calendar" />
          </span>
          <span className="dash-row-mid">
            <span className="dash-row-label">{L('حجوزاتي', 'My bookings')}</span>
          </span>
          <span className="dash-row-end" aria-hidden="true">
            <SectionIcon name="chevron" className="dash-row-arrow" />
          </span>
        </a>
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

        {!confirming ? (
          <button
            type="button"
            className="dash-row dash-row-out dash-row-danger"
            onClick={() => setConfirming(true)}
          >
            <span className="dash-row-icon">
              <SectionIcon name="trash" />
            </span>
            <span className="dash-row-mid">
              <span className="dash-row-label">{L('حذف الحساب', 'Delete account')}</span>
            </span>
            <span className="dash-row-end" aria-hidden="true" />
          </button>
        ) : (
          <div className="dash-confirm" role="alertdialog" aria-live="polite">
            <p>
              {L('هيتحذف حسابك وبياناتك الشخصية وملفك الطبي نهائيًا، ومش هتقدر ترجعهم تاني.',
                 'Your account, personal details and medical file will be deleted for good, and cannot be recovered.')}
            </p>
            <div className="profile-actions">
              <button type="button" className="danger-button" onClick={remove} disabled={deleting}>
                {deleting ? L('بيتحذف…', 'Deleting…') : L('حذف نهائي', 'Delete for good')}
              </button>
              <button
                type="button"
                className="account-ghost"
                onClick={() => setConfirming(false)}
                disabled={deleting}
              >
                {L('إلغاء', 'Cancel')}
              </button>
            </div>
          </div>
        )}
      </div>
    </main>
  )
}

export default DashboardShell
