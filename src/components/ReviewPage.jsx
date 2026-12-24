import { useEffect } from 'react'
import { useLang } from '../i18n'
import { usePageMeta } from '../lib/pageMeta'
import Navbar from './Navbar'
import BackHome from './BackHome'
import Reviews from './Reviews'
import Footer from './Footer'
import BottomBar from './BottomBar'
import ChatBot from './ChatBot'

/* the link customers get on WhatsApp once the service is done: straight to the form */
function ReviewPage() {
  const { t, lang } = useLang()
  const ar = lang === 'ar'
  usePageMeta(ar ? 'ar' : 'en')

  useEffect(() => {
    document.title = `${t('قيّم الخدمة')} | ميدكير`
  }, [ar])

  return (
    <div className="app" dir={ar ? 'rtl' : 'ltr'} lang={lang}>
      <Navbar />
      <main>

      <h1 className="visually-hidden">{ar ? 'قيّم خدمتك' : 'Rate your service'}</h1>

      <div className="back-home-wrap">
        <BackHome />
      </div>

      <Reviews />

      </main>
      <Footer />
      <BottomBar />
      <ChatBot />
    </div>
  )
}

export default ReviewPage
