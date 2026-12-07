import { useEffect } from 'react'
import { useLang } from '../i18n'
import Navbar from './Navbar'
import Booking from './Booking'
import Footer from './Footer'
import BottomBar from './BottomBar'
import ChatBot from './ChatBot'

function BookingPage() {
  const { t, lang } = useLang()
  const ar = lang === 'ar'

  useEffect(() => {
    document.title = `${t('احجز الآن')} | Medcare`
  }, [ar])

  return (
    <div className="app" dir={ar ? 'rtl' : 'ltr'} lang={lang}>
      <Navbar />

      <div className="booking-page-top">
        <div className="service-page-wrap">
          <nav className="service-crumbs" aria-label={ar ? 'مسار الصفحة' : 'Breadcrumb'}>
            <a href="/">{ar ? 'الرئيسية' : 'Home'}</a>
            <span aria-hidden="true">/</span>
            <span>{t('احجز الآن')}</span>
          </nav>
        </div>
      </div>

      <Booking />

      <Footer />
      <BottomBar />
      <ChatBot />
    </div>
  )
}

export default BookingPage
