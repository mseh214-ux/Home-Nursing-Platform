import { useEffect, useState } from 'react'
import logo from '../assets/logo-medcare-horizontal.webp'
import logoLight from '../assets/logo-medcare-horizontal-light.webp'
import { useLang } from '../i18n'
import Notifications from './Notifications'
import NavSettings from './NavSettings'
import { currentSession, onAuthChange } from '../lib/auth'






function Navbar() {
  const { t } = useLang()
  const [menuOpen, setMenuOpen] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [openRow, setOpenRow] = useState(null)
  const [installPrompt, setInstallPrompt] = useState(null)
  const [active, setActive] = useState('')
  const [signedIn, setSignedIn] = useState(false)
  const [dark, setDark] = useState(
    () => document.documentElement.getAttribute('data-theme') === 'dark'
  )

  const here = window.location.pathname.replace(/\/+$/, '')
  const isHome = here === ''
  /* the account area carries its own back link, so no second one here */
  const isAccountArea = here === '/account' || here.startsWith('/account/')
  /* logging in is a screen of its own: no sign-in button, no bell */
  const isAuthPage = here === '/login' || here === '/signup'

  const applyTheme = (next) => {
    setDark(next)
    document.documentElement.setAttribute('data-theme', next ? 'dark' : 'light')
    try {
      localStorage.setItem('medcare-theme', next ? 'dark' : 'light')
    } catch (e) {
      /* storage blocked, theme still applies for this visit */
    }
  }


  useEffect(() => {
    currentSession()
      .then((s) => setSignedIn(Boolean(s && s.user)))
      .catch(() => {})
    return onAuthChange((s) => setSignedIn(Boolean(s && s.user)))
  }, [])

  useEffect(() => {
    const onPrompt = (e) => {
      e.preventDefault()
      setInstallPrompt(e)
    }
    const onInstalled = () => setInstallPrompt(null)

    window.addEventListener('beforeinstallprompt', onPrompt)
    window.addEventListener('appinstalled', onInstalled)

    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt)
      window.removeEventListener('appinstalled', onInstalled)
    }
  }, [])

  const installApp = async () => {
    if (!installPrompt) return
    installPrompt.prompt()
    try {
      const choice = await installPrompt.userChoice
      if (choice && choice.outcome === 'accepted') setInstallPrompt(null)
    } catch (e) {
      /* the browser dismissed it, nothing to do */
    }
  }

  /* البند اللي هو واقف عليه في القائمة بيتحدد لوحده */
  useEffect(() => {
    const path = window.location.pathname.replace(/\/+$/, '')

    if (path === '/rights') {
      setActive('rights')
      return
    }

    if (path === '/settings') {
      setActive('')
      return
    }

    if (path === '/account') {
      setActive('account')
      return
    }

    if (path === '/track') {
      setActive('track')
      return
    }

    if (path !== '') {
      setActive('')
      return
    }

    const ids = ['home', 'services', 'about', 'contact']
    const sections = ids
      .map((id) => document.getElementById(id))
      .filter(Boolean)

    if (!sections.length) return

    const onScroll = () => {
      const line = window.scrollY + window.innerHeight * 0.35
      let current = 'home'

      sections.forEach((section) => {
        if (section.offsetTop <= line) current = section.id
      })

      setActive(current)
    }

    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })

    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  const closeMenu = () => setMenuOpen(false)

  return (
    <header className="navbar">

      <a
        href="/#home"
        className="logo"
        onClick={closeMenu}
        aria-label={t('Medcare Home Healthcare - الرئيسية')}
      >
        <img
          src={dark ? logoLight : logo}
          alt={t('Medcare Home Healthcare - تمريض منزلي')}
          width="603"
          height="168"
        />
      </a>

      <button
        type="button"
        className="menu-toggle"
        onClick={() => setMenuOpen(!menuOpen)}
        aria-label={menuOpen ? t('إغلاق القائمة') : t('فتح القائمة')}
        aria-expanded={menuOpen}
      >
        {menuOpen ? '✕' : '☰'}
      </button>

      <nav className={menuOpen ? 'nav-links active' : 'nav-links'}>
        <a
          href="/#home"
          className={active === 'home' ? 'nav-link-active' : ''}
          aria-current={active === 'home' ? 'page' : undefined}
          onClick={closeMenu}
        >{t('الرئيسية')}</a>
        <a
          href="/#services"
          className={active === 'services' ? 'nav-link-active' : ''}
          aria-current={active === 'services' ? 'true' : undefined}
          onClick={closeMenu}
        >{t('خدماتنا')}</a>
        <a
          href="/#about"
          className={active === 'about' ? 'nav-link-active' : ''}
          aria-current={active === 'about' ? 'true' : undefined}
          onClick={closeMenu}
        >{t('من نحن')}</a>
        <a
          href="/#contact"
          className={active === 'contact' ? 'nav-link-active' : ''}
          aria-current={active === 'contact' ? 'true' : undefined}
          onClick={closeMenu}
        >{t('تواصل معنا')}</a>
        <a
          href="/rights"
          className={active === 'rights' ? 'nav-link-active' : ''}
          aria-current={active === 'rights' ? 'page' : undefined}
          onClick={closeMenu}
        >{t('حقوق واجبات المريض')}</a>
        <a
          href="/track"
          className={active === 'track' ? 'nav-link-active' : ''}
          aria-current={active === 'track' ? 'page' : undefined}
          onClick={closeMenu}
        >{t('متابعة الطلب')}</a>
        <a
          href="/account"
          className={active === 'account' ? 'nav-link-active' : ''}
          aria-current={active === 'account' ? 'page' : undefined}
          onClick={closeMenu}
        >{t('حسابي')}</a>

        <NavSettings />
      </nav>

      <div className="nav-actions">

        {!isHome && !isAccountArea && (
          <a href="/" className="nav-home" onClick={closeMenu} aria-label={t('الرئيسية')}>
            <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
              <path
                d="M12 3.2 3 10.4V21h6.4v-6.2h5.2V21H21V10.4z"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinejoin="round"
              />
            </svg>
            <span>{t('الرئيسية')}</span>
          </a>
        )}

        {!isAuthPage && <Notifications />}


        <a
          href="/booking"
          className="nav-button"
          onClick={closeMenu}
        >{t('احجز الآن')}</a>

        {!isAuthPage && !(signedIn && active === 'account') && (
          <a
            href={signedIn ? '/account' : '/login'}
            className="nav-call"
            onClick={closeMenu}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
              <path
                d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm0 2c-4.42 0-8 2.24-8 5v1h16v-1c0-2.76-3.58-5-8-5z"
                fill="currentColor"
              />
            </svg>
            <span>{signedIn ? t('حسابي') : t('تسجيل الدخول')}</span>
          </a>
        )}

      </div>

    </header>
  )
}

export default Navbar
