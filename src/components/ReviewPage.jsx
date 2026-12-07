import { useEffect } from 'react'
import { useLang } from '../i18n'
import Navbar from './Navbar'
import Reviews from './Reviews'
import Footer from './Footer'
import BottomBar from './BottomBar'
import ChatBot from './ChatBot'

/* the link customers get on WhatsApp once the service is done: straight to the form */
function ReviewPage() {
  const { t, lang } = useLang()
  const ar = lang === 'ar'

  useEffect(() => {
    document.title = `${t('قيّم الخدمة')} | Medcare`
  }, [ar])

  return (
    <div className="app" dir={ar ? 'rtl' : 'ltr'} lang={lang}>
      <Navbar />

      <Reviews />

      <Footer />
      <BottomBar />
      <ChatBot />
    </div>
  )
}

export default ReviewPage
