import './App.css'
import { LangProvider, useLang } from './i18n'
import Navbar from './components/Navbar'
import Hero from './components/Hero'
import Services from './components/Services'
import About from './components/About'
import Booking from './components/Booking'
import Footer from './components/Footer'
import Reviews from './components/Reviews'
import Admin from './components/Admin'
import BottomBar from './components/BottomBar'
import ChatBot from './components/ChatBot'
import Toaster from './components/Toaster'

function App() {
 const isAdminPage = window.location.pathname.replace(/\/+$/, '') === '/admin'

  if (isAdminPage) {
    return (
      <LangProvider>
        <Admin />
        <Toaster />
      </LangProvider>
    )
  }

  return (
    <LangProvider>
      <Shell />
    </LangProvider>
  )
}

function Shell() {
  const { lang } = useLang()

  return (
    <div className="app" dir={lang === 'ar' ? 'rtl' : 'ltr'} lang={lang}>
      <Navbar />
      <Hero />
      <Services />
      <About />
      <Booking />
      <Reviews />
      <Footer />
      <BottomBar />
      <ChatBot />
      <Toaster />
    </div>
  )
}

export default App