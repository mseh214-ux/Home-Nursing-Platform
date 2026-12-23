import { useEffect, useState } from 'react'
import { useLang } from '../i18n'
import { inAppShell } from '../lib/appShell'

function AndroidIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M7.4 4.9 6.2 3.1M16.6 4.9l1.2-1.8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" fill="none" />
      <path d="M7.6 4.2h8.8a2 2 0 0 1 2 2v2.8H5.6V6.2a2 2 0 0 1 2-2z" fill="currentColor" />
      <path d="M6.5 10.2h11v7.2a1.8 1.8 0 0 1-1.8 1.8H8.3a1.8 1.8 0 0 1-1.8-1.8z" fill="currentColor" />
      <rect x="3.2" y="10.2" width="2.2" height="6.6" rx="1.1" fill="currentColor" />
      <rect x="18.6" y="10.2" width="2.2" height="6.6" rx="1.1" fill="currentColor" />
    </svg>
  )
}

function DownloadIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M12 3.6v10.2" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" fill="none" />
      <path d="M7.9 9.9 12 14l4.1-4.1" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <path d="M5.2 17.4v1.4a1.6 1.6 0 0 0 1.6 1.6h10.4a1.6 1.6 0 0 0 1.6-1.6v-1.4" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" fill="none" />
    </svg>
  )
}

/* the Android app is installed straight from the site: one strip on the home
   page, plus the footer link, and the file itself sits in public/ */
function AppDownload() {
  const { t } = useLang()

  /* nobody inside the installed app needs a link to install it. The check runs
     on mount and the strip stays hidden until it says otherwise, so the card
     never flashes in the app. */
  const [hidden, setHidden] = useState(true)

  useEffect(() => {
    setHidden(inAppShell())
  }, [])

  if (hidden) return null

  return (
    <section className="app-download" id="app">
      <div className="app-download-card">
        <span className="app-download-icon" aria-hidden="true">
          <AndroidIcon />
        </span>

        <div className="app-download-text">
          <h2>{t('حمّل تطبيق ميدكير')}</h2>
          <p>{t('تطبيق ميدكير لأندرويد: احجز خدمتك وتابع طلبك من الموبايل.')}</p>
        </div>

        <div className="app-download-action">
          <a className="app-download-btn" href="/medcare.apk" download="Medcare.apk">
            <DownloadIcon />
            {t('تحميل التطبيق')}
          </a>
          <span className="app-download-note">
            {t('أندرويد هيقولك إن التثبيت من خارج المتجر، اختار «سماح».')}
          </span>
        </div>
      </div>
    </section>
  )
}

export default AppDownload
