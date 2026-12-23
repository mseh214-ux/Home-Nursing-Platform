import { useEffect } from 'react'
import { useLang } from '../i18n'
import { getSiteConfig, waHref } from '../lib/siteSettings'
import Navbar from './Navbar'
import Footer from './Footer'
import BottomBar from './BottomBar'
import ChatBot from './ChatBot'

function NotFoundPage() {
  const { t, lang } = useLang()
  const ar = lang === 'ar'

  useEffect(() => {
    document.title = `${t('الصفحة مش موجودة')} | ميدكير`
  }, [ar])

  return (
    <div className="app" dir={ar ? 'rtl' : 'ltr'} lang={lang}>
      <Navbar />

      <main className="nf-page">
        <div className="nf-card">
          <span className="nf-code" aria-hidden="true">404</span>
          <h1>{t('الصفحة اللي بتدور عليها مش موجودة')}</h1>
          <p>{t('يمكن اللينك قديم أو فيه غلطة. تقدر تكمل من هنا:')}</p>

          <div className="nf-actions">
            <a className="main-button" href="/">{t('الرئيسية')}</a>
            <a className="nf-ghost" href="/booking">{t('احجز خدمة')}</a>
            <a className="nf-ghost" href="/track">{t('تابع طلبك')}</a>
          </div>

          <p className="nf-help">
            {t('محتاج مساعدة؟')}{' '}
            <a href={waHref(getSiteConfig())} target="_blank" rel="noreferrer">
              {t('كلمنا واتساب')}
            </a>
          </p>
        </div>
      </main>

      <Footer />
      <BottomBar />
      <ChatBot />
    </div>
  )
}

export default NotFoundPage
