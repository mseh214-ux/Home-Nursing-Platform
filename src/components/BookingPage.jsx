import { useEffect, useState } from 'react'
import { useLang } from '../i18n'
import { services } from '../data/services'
import Navbar from './Navbar'
import Booking from './Booking'
import Footer from './Footer'
import BottomBar from './BottomBar'
import ChatBot from './ChatBot'

function BookingPage() {
  const { t, lang } = useLang()
  const ar = lang === 'ar'

  /* the service picked on its page rides along so the trail stays complete */
  const [picked] = useState(() => {
    try {
      const saved = sessionStorage.getItem('medcare-pick-service')
      if (!saved) return null
      return services.find((item) => item.id === Number(saved)) || null
    } catch (e) {
      return null
    }
  })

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
            <a href="/#services">{ar ? 'خدماتنا' : 'Services'}</a>
            <span aria-hidden="true">/</span>
            {picked && (
              <>
                <a href={`/services/${picked.slug}`}>{t(picked.title)}</a>
                <span aria-hidden="true">/</span>
              </>
            )}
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
