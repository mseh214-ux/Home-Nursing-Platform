import { useEffect, useRef, useState } from 'react'
import logo from '../assets/logo-medcare-horizontal.webp'
import logoLight from '../assets/logo-medcare-horizontal-light.webp'
import { useLang } from '../i18n'
import Notifications from './Notifications'
import NavSettings from './NavSettings'
import { currentSession, onAuthChange } from '../lib/auth'
import { useTheme } from '../lib/display'
import { STORE_ENABLED } from '../lib/features'
import { navigate, usePathname } from '../lib/router'






function Navbar() {
  const { t } = useLang()
  const [menuOpen, setMenuOpen] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [openRow, setOpenRow] = useState(null)
  const [installPrompt, setInstallPrompt] = useState(null)
  const [active, setActive] = useState('')
  const navRef = useRef(null)
  const menuButtonRef = useRef(null)
  const [signedIn, setSignedIn] = useState(false)
  const { theme } = useTheme()
  const dark = theme === 'dark'

  /* على الموبايل البار العلوي بيتشال من كل صفحة غير الرئيسية (App.css)،
     وبيفضل زرار رجوع صغير فوق المحتوى. صفحة الحساب ليها هيدرها الخاص،
     وصفحة الحقوق ليها شريط رجوع جوه الصفحة، فالاتنين من غير الزرار ده. */
  const here = usePathname()
  const showMobileBack = here !== '/' && here !== '/rights' && !here.startsWith('/account')

  const goBack = () => {
    /* لو الزائر اتنقل جوه الموقع، الرجوع بيرجّعه للصفحة اللي قبلها بنفس
       موضع السكرول. لو فتح الصفحة على طول (من واتساب أو جوجل) بيروح للرئيسية. */
    const state = window.history.state
    if (state && typeof state.medcareScroll === 'number' && window.history.length > 1) {
      window.history.back()
      return
    }
    navigate('/')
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

    if (path === '/support') {
      setActive('support')
      return
    }

    if (path === '/team') {
      setActive('team')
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
      /* a short footer never reaches the reading line, so the bottom of the
         page always counts as the last section */
      const atBottom =
        window.innerHeight + window.scrollY >=
        document.documentElement.scrollHeight - 4

      if (atBottom) {
        setActive(sections[sections.length - 1].id)
        return
      }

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

  /* tapping anywhere off the panel closes it, the same as the ✕ */
  useEffect(() => {
    if (!menuOpen) return

    const onPointerDown = (event) => {
      const panel = navRef.current
      const button = menuButtonRef.current
      if (panel && panel.contains(event.target)) return
      if (button && button.contains(event.target)) return
      setMenuOpen(false)
    }

    document.addEventListener('pointerdown', onPointerDown, true)
    return () => document.removeEventListener('pointerdown', onPointerDown, true)
  }, [menuOpen])

  /* tapping a section in the menu closes it first, then scrolls, so the
     menu closing never swallows the jump */
  const goToSection = (event, id) => {
    setMenuOpen(false)

    const onHome =
      window.location.pathname === '/' || window.location.pathname === '/index.html'
    if (!onHome) return

    const target = document.getElementById(id)
    if (!target) return

    event.preventDefault()
    window.setTimeout(() => {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' })
      window.history.replaceState(null, '', id === 'home' ? '/' : '/#' + id)
    }, 90)
  }

  return (
    <header className="navbar">

      {showMobileBack && (
        <button type="button" className="mobile-back" onClick={goBack}>
          <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
            <path d="M9.3 6.3 8 7.6l4.4 4.4L8 16.4l1.3 1.3L15 12z" fill="currentColor" />
          </svg>
          <span>{t('رجوع')}</span>
        </button>
      )}

      {/* على لوحة الحساب اللوجو بيتشال ويتحول لسهم رجوع للرئيسية،
          وباقي الموقع بيفضل بلوجو ميدكير زي ما هو */}
      <a
        href="/"
        className="nav-back"
        onClick={closeMenu}
        aria-label={t('رجوع للرئيسية')}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
          <path d="M9.3 6.3 8 7.6l4.4 4.4L8 16.4l1.3 1.3L15 12z" fill="currentColor" />
        </svg>
      </a>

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
        ref={menuButtonRef}
        onClick={() => setMenuOpen(!menuOpen)}
        aria-label={menuOpen ? t('إغلاق القائمة') : t('فتح القائمة')}
        aria-expanded={menuOpen}
      >
        {menuOpen ? '✕' : '☰'}
      </button>

      <nav ref={navRef} className={menuOpen ? 'nav-links active' : 'nav-links'}>
        <a
          href="/#home"
          onClick={(event) => goToSection(event, 'home')}
          className={active === 'home' ? 'nav-link-active' : ''}
          aria-current={active === 'home' ? 'page' : undefined}
        >{t('الرئيسية')}</a>
        <a
          href="/#services"
          onClick={(event) => goToSection(event, 'services')}
          className={active === 'services' ? 'nav-link-active' : ''}
          aria-current={active === 'services' ? 'true' : undefined}
        >{t('خدماتنا')}</a>
        {STORE_ENABLED && (
          <a
            href="/store"
            className={active === 'store' ? 'nav-link-active' : ''}
            aria-current={active === 'store' ? 'page' : undefined}
            onClick={closeMenu}
          >{t('المتجر')}</a>
        )}
        <a
          href="/#about"
          onClick={(event) => goToSection(event, 'about')}
          className={active === 'about' ? 'nav-link-active' : ''}
          aria-current={active === 'about' ? 'true' : undefined}
        >{t('من نحن')}</a>
        <a
          href="/#contact"
          onClick={(event) => goToSection(event, 'contact')}
          className={active === 'contact' ? 'nav-link-active' : ''}
          aria-current={active === 'contact' ? 'true' : undefined}
        >{t('تواصل معنا')}</a>
        <a
          href="/rights"
          className={active === 'rights' ? 'nav-link-active' : ''}
          aria-current={active === 'rights' ? 'page' : undefined}
          onClick={closeMenu}
        >{t('حقوق وواجبات المريض')}</a>
        <a
          href="/support"
          className={active === 'support' ? 'nav-link-active' : ''}
          aria-current={active === 'support' ? 'page' : undefined}
          onClick={closeMenu}
        >{t('الشكاوى والدعم')}</a>

        <NavSettings />
      </nav>

      <div className="nav-actions">

        <Notifications />


        <a
          href="/booking"
          className="nav-button"
          onClick={closeMenu}
        >{t('احجز الآن')}</a>

        {/* صفحة الحساب هي صفحة الدخول أصلاً، فزرار الدخول مش بيتعرض عليها
            لا للزائر ولا للمسجل (المسجل عنده اللوحة نفسها) */}
        {active !== 'account' && (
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
