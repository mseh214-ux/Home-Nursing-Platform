import { useEffect, useState } from 'react'
import { useLang } from '../i18n'
import Navbar from './Navbar'
import Footer from './Footer'
import BottomBar from './BottomBar'
import ChatBot from './ChatBot'
import { SunIcon, MoonIcon, GlobeIcon } from './NavSettings'

function OptionGroup({ value, onChange, options }) {
  return (
    <div className="settings-options">
      {options.map((o) => (
        <button
          type="button"
          key={o.value}
          className={value === o.value ? 'nav-option active' : 'nav-option'}
          onClick={() => onChange(o.value)}
        >
          <span className="nav-option-dot" aria-hidden="true" />
          <span className="nav-option-text">{o.label}</span>
        </button>
      ))}
    </div>
  )
}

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

  /* Every settings group is one entry here. To add a new one, add an object:
     { id, icon, title, render }, and it shows up as its own card. */
  const sections = [
    {
      id: 'theme',
      icon: dark ? <SunIcon /> : <MoonIcon />,
      title: t('المظهر'),
      render: () => (
        <OptionGroup
          value={dark ? 'dark' : 'light'}
          onChange={(v) => applyTheme(v === 'dark')}
          options={[
            { value: 'light', label: t('نهاري') },
            { value: 'dark', label: t('ليلي') },
          ]}
        />
      ),
    },
    {
      id: 'lang',
      icon: <GlobeIcon />,
      title: t('اللغة'),
      render: () => (
        <OptionGroup
          value={lang}
          onChange={setLang}
          options={[
            { value: 'ar', label: 'العربية' },
            { value: 'en', label: 'English' },
          ]}
        />
      ),
    },
    installPrompt && {
      id: 'install',
      title: t('تثبيت التطبيق'),
      render: () => (
        <button type="button" className="main-button" onClick={installApp}>
          {t('تثبيت التطبيق')}
        </button>
      ),
    },
  ].filter(Boolean)

  return (
    <div className="app" dir={ar ? 'rtl' : 'ltr'} lang={lang}>
      <Navbar />

      <main className="settings-page">
        <h1>{t('الإعدادات')}</h1>

        {sections.map((section) => (
          <section className="settings-card" key={section.id}>
            <div className="settings-card-title">
              {section.icon && <span className="nav-setting-icon">{section.icon}</span>}
              <h2>{section.title}</h2>
            </div>
            {section.render()}
          </section>
        ))}
      </main>

      <Footer />
      <BottomBar />
      <ChatBot />
    </div>
  )
}

export default SettingsPage
