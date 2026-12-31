import { useEffect, useState } from 'react'
import { useLang } from '../i18n'
import { usePageMeta } from '../lib/pageMeta'
import { useServices, getServices } from '../data/catalog'
import Navbar from './Navbar'
import Booking from './Booking'
import { takeBookingPick } from '../lib/bookingPick'
import Footer from './Footer'
import BottomBar from './BottomBar'
import ChatBot from './ChatBot'
import PageHeader from './PageHeader'

function BookingPage() {
  const services = getServices()
  const { t, lang } = useLang()
  const ar = lang === 'ar'
  usePageMeta(ar ? 'ar' : 'en')

  /* the service picked on its page rides along so the trail stays complete */
  const [picked] = useState(() => {
    const id = takeBookingPick().serviceId
    if (!id) return null
    return services.find((item) => item.id === id) || null
  })

  useEffect(() => {
    document.title = `${t('احجز الآن')} | ميدكير`
  }, [ar])

  return (
    <div className="app" dir={ar ? 'rtl' : 'ltr'} lang={lang}>
      <Navbar />
      <PageHeader title={ar ? 'احجز خدمتك' : 'Book your service'} />
      <main>

      <h1 className="visually-hidden">{ar ? 'احجز خدمتك التمريضية' : 'Book your nursing service'}</h1>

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

      </main>
      <Footer />
      <BottomBar />
      <ChatBot />
    </div>
  )
}

export default BookingPage
