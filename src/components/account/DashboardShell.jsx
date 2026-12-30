import { useEffect, useState } from 'react'
import { toast } from '../../lib/toast'
import { GROUPS, SECTIONS, SectionIcon, sectionHref, sectionsOfGroup } from './sections'

/* الهيكل الجديد للوحة الحساب: قائمة جانبية بالأقسام على الكمبيوتر، ودرج
   بينفتح من زرار القائمة على الموبايل. تسجيل الخروج وحذف الحساب في آخر
   القائمة، والحذف مش بينفذ غير بعد تأكيد صريح. */
function DashboardShell({
  name,
  email,
  avatarUrl,
  ar,
  section,
  unread,
  onSignOut,
  onDeleteAccount,
  children,
}) {
  const L = (a, e) => (ar ? a : e)
  const first = (name || '').trim().split(/\s+/)[0]
  const [menu, setMenu] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const current = section || SECTIONS[0]

  /* الدرج بيتقفل مع أي تنقل، والقائمة مش بتسكر الصفحة وراها على الكمبيوتر */
  useEffect(() => {
    setMenu(false)
  }, [current.slug])

  useEffect(() => {
    if (!menu) return
    const onKey = (event) => {
      if (event.key === 'Escape') setMenu(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [menu])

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

  const nav = (
    <nav className="acc-nav" aria-label={L('أقسام الحساب', 'Account sections')}>
      {GROUPS.map((group) => (
        <div className="acc-nav-group" key={group.id}>
          <p className="acc-nav-title">{ar ? group.ar : group.en}</p>
          {sectionsOfGroup(group.id).map((item) => {
            const active = item.slug === current.slug
            return (
              <a
                key={item.slug || 'overview'}
                className={`acc-nav-link${active ? ' active' : ''}`}
                href={sectionHref(item.slug)}
                aria-current={active ? 'page' : undefined}
              >
                <span className="acc-nav-icon">
                  <SectionIcon name={item.icon} />
                </span>
                <span className="acc-nav-text">{ar ? item.ar : item.en}</span>
                {item.slug === 'notifications' && unread > 0 && (
                  <span className="acc-nav-badge">{unread > 9 ? '9+' : unread}</span>
                )}
              </a>
            )
          })}
        </div>
      ))}
    </nav>
  )

  return (
    <div className="acc-shell">
      {menu && (
        <button
          type="button"
          className="acc-scrim"
          aria-label={L('إغلاق القائمة', 'Close menu')}
          onClick={() => setMenu(false)}
        />
      )}

      <aside className={`acc-side${menu ? ' open' : ''}`}>
        <div className="acc-side-head">
          <button
            type="button"
            className="acc-side-close"
            onClick={() => setMenu(false)}
            aria-label={L('إغلاق القائمة', 'Close menu')}
          >
            <SectionIcon name="close" />
          </button>
          <a className="acc-side-user" href="/account/personal">
            <span className="acc-side-avatar" aria-hidden="true">
              {avatarUrl ? <img src={avatarUrl} alt="" /> : (name || L('م', 'M')).trim().charAt(0)}
            </span>
            <span className="acc-side-id">
              <strong>{first || L('حسابي', 'My account')}</strong>
              <small dir="ltr">{email}</small>
            </span>
          </a>
        </div>

        {nav}

        <div className="acc-side-foot">
          <button type="button" className="acc-side-action" onClick={onSignOut}>
            <SectionIcon name="logout" />
            <span>{L('تسجيل الخروج', 'Sign out')}</span>
          </button>
          <button
            type="button"
            className="acc-side-action danger"
            onClick={() => setConfirming(true)}
          >
            <SectionIcon name="trash" />
            <span>{L('حذف الحساب', 'Delete account')}</span>
          </button>
        </div>
      </aside>

      <div className="acc-main">
        <header className="acc-top">
          {/* زرار الدرج بياخد صورة العميل نفسها اللي في السايدبار، عشان ما
              يتلخبطش مع زرار منيو الموقع اللي جنبه في الهيدر */}
          <button
            type="button"
            className="acc-menu-btn"
            onClick={() => setMenu(true)}
            aria-expanded={menu}
            aria-label={L('أقسام الحساب', 'Account sections')}
          >
            <span className="acc-menu-avatar" aria-hidden="true">
              {avatarUrl ? <img src={avatarUrl} alt="" /> : (name || L('م', 'M')).trim().charAt(0)}
            </span>
          </button>

          <div className="acc-top-text">
            <h1 className="acc-title">{ar ? current.ar : current.en}</h1>
          </div>

          <button
            type="button"
            className="acc-assist"
            onClick={() => {
              const launcher = document.querySelector('.chat-launcher')
              if (launcher) launcher.click()
            }}
            aria-label={L('مساعد ميدكير', 'Medcare assistant')}
          >
            <SectionIcon name="help" />
          </button>

          <a className="acc-home" href="/">
            <SectionIcon name="home" />
            <span>{L('الموقع', 'Site')}</span>
          </a>
        </header>

        <div className="acc-content">{children}</div>
      </div>

      {confirming && (
        <div className="acc-modal" role="alertdialog" aria-modal="true" aria-labelledby="acc-del-title">
          <div className="acc-modal-card">
            <h2 id="acc-del-title">{L('حذف الحساب نهائيًا', 'Delete the account for good')}</h2>
            <p>
              {L(
                'هيتحذف حسابك وبياناتك الشخصية وملفك الطبي وأفراد أسرتك وعناوينك نهائيًا، ومش هتقدر ترجعهم تاني.',
                'Your account, personal details, medical file, family members and addresses will be deleted for good and cannot be recovered.',
              )}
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
        </div>
      )}
    </div>
  )
}

export default DashboardShell
