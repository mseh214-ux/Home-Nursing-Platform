import { useEffect, useState } from 'react'
import logo from '../assets/logo-medcare-horizontal.webp'
import logoLight from '../assets/logo-medcare-horizontal-light.webp'
import { useLang } from '../i18n'
import Notifications from './Notifications'
import NavSettings from './NavSettings'

const PHONE_NUMBER = '+201021323348'





function Navbar() {
  const { t } = useLang()
  const [menuOpen, setMenuOpen] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [openRow, setOpenRow] = useState(null)
  const [installPrompt, setInstallPrompt] = useState(null)
  const [active, setActive] = useState('')
  const [dark, setDark] = useState(
    () => document.documentElement.getAttribute('data-theme') === 'dark'
  )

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

        <NavSettings
          settingsOpen={settingsOpen}
          setSettingsOpen={setSettingsOpen}
          openRow={openRow}
          setOpenRow={setOpenRow}
          dark={dark}
          applyTheme={applyTheme}
          installPrompt={installPrompt}
          installApp={installApp}
        />
      </nav>

      <div className="nav-actions">

        <Notifications />


        <a
          href="/booking"
          className="nav-button"
          onClick={closeMenu}
        >{t('احجز الآن')}</a>

        <a
          href={`tel:${PHONE_NUMBER}`}
          className="nav-call"
          onClick={closeMenu}
          aria-label={t('اتصل بنا على 01021323348')}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
            <path
              d="M6.62 10.79c1.44 2.83 3.76 5.14 6.59 6.59l2.2-2.2c.27-.27.67-.36 1.02-.24 1.12.37 2.33.57 3.57.57.55 0 1 .45 1 1V20c0 .55-.45 1-1 1-9.39 0-17-7.61-17-17 0-.55.45-1 1-1h3.5c.55 0 1 .45 1 1 0 1.25.2 2.45.57 3.57.11.35.03.74-.25 1.02l-2.2 2.2z"
              fill="currentColor"
            />
          </svg>
          <span>{t('اتصل بنا')}</span>
        </a>

      </div>

    </header>
  )
}

export default Navbar
