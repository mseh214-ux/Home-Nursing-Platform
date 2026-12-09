import { useEffect, useState } from 'react'
import { useLang } from '../i18n'
import Navbar from './Navbar'
import Footer from './Footer'
import BottomBar from './BottomBar'
import ChatBot from './ChatBot'
import { SunIcon, MoonIcon, GlobeIcon } from './NavSettings'

function SettingsPage() {
  const { t, lang, setLang } = useLang()
  const ar = lang === 'ar'
  const [dark, setDark] = useState(
    () => document.documentElement.getAttribute('data-theme') === 'dark'
  )
  const [installPrompt, setInstallPrompt] = useState(null)

  useEffect(() => {
    document.title = `${t('الإعدادات')} | ميدكير`
  }, [ar])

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

  const applyTheme = (next) => {
    setDark(next)
    document.documentElement.setAttribute('data-theme', next ? 'dark' : 'light')
    try {
      localStorage.setItem('medcare-theme', next ? 'dark' : 'light')
    } catch (e) {
      /* storage blocked, theme still applies for this visit */
    }
  }

  const installApp = async () => {
    if (!installPrompt) return
    installPrompt.prompt()
    try {
      const choice = await installPrompt.userChoice
      if (choice && choice.outcome === 'accepted') setInstallPrompt(null)
    } catch (e) {
      /* dismissed */
    }
  }

  return (
    <div className="app" dir={ar ? 'rtl' : 'ltr'} lang={lang}>
      <Navbar />

      <main className="settings-page">
        <h1>{t('الإعدادات')}</h1>

        <section className="settings-card">
          <div className="settings-card-title">
            <span className="nav-setting-icon">{dark ? <SunIcon /> : <MoonIcon />}</span>
            <h2>{t('المظهر')}</h2>
          </div>
          <div className="settings-options">
            <button type="button" className={dark ? 'nav-option' : 'nav-option active'} onClick={() => applyTheme(false)}>
              <span className="nav-option-dot" aria-hidden="true" />
              <span className="nav-option-text">{t('نهاري')}</span>
            </button>
            <button type="button" className={dark ? 'nav-option active' : 'nav-option'} onClick={() => applyTheme(true)}>
              <span className="nav-option-dot" aria-hidden="true" />
              <span className="nav-option-text">{t('ليلي')}</span>
            </button>
          </div>
        </section>

        <section className="settings-card">
          <div className="settings-card-title">
            <span className="nav-setting-icon"><GlobeIcon /></span>
            <h2>{t('اللغة')}</h2>
          </div>
          <div className="settings-options">
            <button type="button" className={lang === 'ar' ? 'nav-option active' : 'nav-option'} onClick={() => setLang('ar')}>
              <span className="nav-option-dot" aria-hidden="true" />
              <span className="nav-option-text">العربية</span>
            </button>
            <button type="button" className={lang === 'en' ? 'nav-option active' : 'nav-option'} onClick={() => setLang('en')}>
              <span className="nav-option-dot" aria-hidden="true" />
              <span className="nav-option-text">English</span>
            </button>
          </div>
        </section>

        {installPrompt && (
          <section className="settings-card">
            <div className="settings-card-title">
              <h2>{t('تثبيت التطبيق')}</h2>
            </div>
            <button type="button" className="main-button" onClick={installApp}>
              {t('تثبيت التطبيق')}
            </button>
          </section>
        )}
      </main>

      <Footer />
      <BottomBar />
      <ChatBot />
    </div>
  )
}

export default SettingsPage
