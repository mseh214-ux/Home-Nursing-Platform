import { useEffect, useState } from 'react'
import logo from '../assets/logo-medcare-horizontal.webp'
import logoLight from '../assets/logo-medcare-horizontal-light.webp'
import { useLang } from '../i18n'
import Notifications from './Notifications'

const PHONE_NUMBER = '+201021323348'

function SunIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <circle cx="12" cy="12" r="4.4" fill="currentColor" />
      <g stroke="currentColor" strokeWidth="1.9" strokeLinecap="round">
        <path d="M12 2.6v2.2M12 19.2v2.2M2.6 12h2.2M19.2 12h2.2" />
        <path d="M5.4 5.4l1.6 1.6M17 17l1.6 1.6M18.6 5.4L17 7M7 17l-1.6 1.6" />
      </g>
    </svg>
  )
}

function MoonIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path
        d="M20.5 14.3a8.5 8.5 0 0 1-10.8-10.8 8.6 8.6 0 1 0 10.8 10.8z"
        fill="currentColor"
      />
    </svg>
  )
}

function GearIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <g fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
        <circle cx="12" cy="12" r="3.1" />
        <path d="M12 3.3l1.5 2.2 2.6-.7.6 2.7 2.5 1.2-1.2 2.4 1.2 2.4-2.5 1.2-.6 2.7-2.6-.7L12 20.7l-1.5-2.2-2.6.7-.6-2.7L4.8 15.3 6 12.9 4.8 10.5l2.5-1.2.6-2.7 2.6.7L12 3.3z" />
      </g>
    </svg>
  )
}

function GlobeIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <g fill="none" stroke="currentColor" strokeWidth="1.8">
        <circle cx="12" cy="12" r="9" />
        <path d="M3.5 9h17M3.5 15h17" />
        <path d="M12 3c2.5 2.6 3.8 5.7 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.7-3.8-9S9.5 5.6 12 3z" />
      </g>
    </svg>
  )
}

function Navbar() {
  const { t, lang, setLang } = useLang()
  const [menuOpen, setMenuOpen] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [openRow, setOpenRow] = useState(null)
  const [installPrompt, setInstallPrompt] = useState(null)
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

  const toggleTheme = () => applyTheme(!dark)

  const Chevron = ({ open }) => (
    <span className={open ? 'nav-chevron open' : 'nav-chevron'} aria-hidden="true">
      <svg viewBox="0 0 24 24" focusable="false">
        <path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </span>
  )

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

  const closeMenu = () => setMenuOpen(false)

  return (
    <header className="navbar">

      <a
        href="#home"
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
        <a href="#home" onClick={closeMenu}>{t('الرئيسية')}</a>
        <a href="#services" onClick={closeMenu}>{t('خدماتنا')}</a>
        <a href="#about" onClick={closeMenu}>{t('من نحن')}</a>
        <a href="#contact" onClick={closeMenu}>{t('تواصل معنا')}</a>

        <div className="nav-settings">
          <button
            type="button"
            className="nav-settings-toggle"
            onClick={() => setSettingsOpen(!settingsOpen)}
            aria-expanded={settingsOpen}
          >
            <span className="nav-setting-icon"><GearIcon /></span>
            <span className="nav-setting-text">{t('الإعدادات')}</span>
            <span className={settingsOpen ? 'nav-chevron open' : 'nav-chevron'} aria-hidden="true">
              <svg viewBox="0 0 24 24" focusable="false">
                <path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </span>
          </button>

          {settingsOpen && (
            <div className="nav-settings-panel">
              <div className="nav-setting-group">
                <button
                  type="button"
                  className={openRow === 'theme' ? 'nav-setting open' : 'nav-setting'}
                  onClick={() => setOpenRow(openRow === 'theme' ? null : 'theme')}
                  aria-expanded={openRow === 'theme'}
                >
                  <span className="nav-setting-icon">{dark ? <SunIcon /> : <MoonIcon />}</span>
                  <span className="nav-setting-text">{t('المظهر')}</span>
                  <span className="nav-setting-value">{dark ? t('ليلي') : t('نهاري')}</span>
                  <Chevron open={openRow === 'theme'} />
                </button>

                {openRow === 'theme' && (
                  <div className="nav-setting-options">
                    <button
                      type="button"
                      className={dark ? 'nav-option' : 'nav-option active'}
                      onClick={() => applyTheme(false)}
                    >
                      <span className="nav-option-dot" aria-hidden="true" />
                      <span className="nav-option-text">{t('نهاري')}</span>
                    </button>
                    <button
                      type="button"
                      className={dark ? 'nav-option active' : 'nav-option'}
                      onClick={() => applyTheme(true)}
                    >
                      <span className="nav-option-dot" aria-hidden="true" />
                      <span className="nav-option-text">{t('ليلي')}</span>
                    </button>
                  </div>
                )}
              </div>

              <div className="nav-setting-group">
                <button
                  type="button"
                  className={openRow === 'lang' ? 'nav-setting open' : 'nav-setting'}
                  onClick={() => setOpenRow(openRow === 'lang' ? null : 'lang')}
                  aria-expanded={openRow === 'lang'}
                >
                  <span className="nav-setting-icon"><GlobeIcon /></span>
                  <span className="nav-setting-text">{t('اللغة')}</span>
                  <span className="nav-setting-value">{lang === 'ar' ? 'العربية' : 'English'}</span>
                  <Chevron open={openRow === 'lang'} />
                </button>

                {openRow === 'lang' && (
                  <div className="nav-setting-options">
                    <button
                      type="button"
                      className={lang === 'ar' ? 'nav-option active' : 'nav-option'}
                      onClick={() => setLang('ar')}
                    >
                      <span className="nav-option-dot" aria-hidden="true" />
                      <span className="nav-option-text">العربية</span>
                    </button>
                    <button
                      type="button"
                      className={lang === 'en' ? 'nav-option active' : 'nav-option'}
                      onClick={() => setLang('en')}
                    >
                      <span className="nav-option-dot" aria-hidden="true" />
                      <span className="nav-option-text">English</span>
                    </button>
                  </div>
                )}
              </div>

              {installPrompt && (
                <button type="button" className="nav-setting" onClick={installApp}>
                  <span className="nav-setting-icon">
                    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                      <path
                        d="M12 3.5v11m0 0 4-4m-4 4-4-4M4.5 16v3.5h15V16"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.9"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </span>
                  <span className="nav-setting-text">{t('تثبيت التطبيق')}</span>
                </button>
              )}
            </div>
          )}
        </div>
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

        <button
          type="button"
          className="theme-toggle"
          onClick={toggleTheme}
          aria-label={dark ? t('الوضع النهاري') : t('الوضع الليلي')}
          title={dark ? t('الوضع النهاري') : t('الوضع الليلي')}
        >
          {dark ? <SunIcon /> : <MoonIcon />}
        </button>

        <button
          type="button"
          className="lang-toggle"
          onClick={() => setLang(lang === 'ar' ? 'en' : 'ar')}
          aria-label={lang === 'ar' ? 'Switch to English' : 'التبديل إلى العربية'}
        >
          {lang === 'ar' ? 'EN' : 'ع'}
        </button>
      </div>

    </header>
  )
}

export default Navbar
