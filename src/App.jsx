import './App.css'
import { LangProvider, useLang } from './i18n'
import Navbar from './components/Navbar'
import LastRequest from './components/LastRequest'
import Hero from './components/Hero'
import Services from './components/Services'
import About from './components/About'
import BookingPage from './components/BookingPage'
import Footer from './components/Footer'
import Reviews from './components/Reviews'
import Admin from './components/Admin'
import BottomBar from './components/BottomBar'
import ChatBot from './components/ChatBot'
import Toaster from './components/Toaster'
import ServicePage from './components/ServicePage'
import TrackPage from './components/TrackPage'
import ReviewPage from './components/ReviewPage'
import RightsPage from './components/RightsPage'
import SettingsPage from './components/SettingsPage'
import AuthPage from './components/AuthPage'
import PrivacyPage from './components/PrivacyPage'
import NotFoundPage from './components/NotFoundPage'
import AccountPage from './components/AccountPage'

function App() {
  const path = window.location.pathname.replace(/\/+$/, '')
  const isAdminPage = path === '/admin'
  const serviceMatch = path.match(/^\/services\/([^/]+)$/)
  const isBookingPage = path === '/booking'
  const isTrackPage = path === '/track'
  const isReviewPage = path === '/review'
  const isRightsPage = path === '/rights'
  const isSettingsPage = path === '/settings'
  const isSignupPage = path === '/signup'
  const isLoginPage = path === '/login'
  const isPrivacyPage = path === '/privacy'
  const isAccountPage = /^\/account(\/[a-z-]+)?$/.test(path)

  if (isAdminPage) {
    return (
      <LangProvider>
        <Admin />
        <Toaster />
      </LangProvider>
    )
  }

  if (isReviewPage) {
    return (
      <LangProvider>
        <ReviewPage />
        <Toaster />
      </LangProvider>
    )
  }

  if (isAccountPage) {
    return (
      <LangProvider>
        <AccountPage />
        <Toaster />
      </LangProvider>
    )
  }

  if (isPrivacyPage) {
    return (
      <LangProvider>
        <PrivacyPage />
        <Toaster />
      </LangProvider>
    )
  }

  if (isSignupPage || isLoginPage) {
    return (
      <LangProvider>
        <AuthPage mode={isSignupPage ? 'signup' : 'login'} />
        <Toaster />
      </LangProvider>
    )
  }

  if (isSettingsPage) {
    return (
      <LangProvider>
        <SettingsPage />
        <Toaster />
      </LangProvider>
    )
  }

  if (isRightsPage) {
    return (
      <LangProvider>
        <RightsPage />
        <Toaster />
      </LangProvider>
    )
  }

  if (isTrackPage) {
    return (
      <LangProvider>
        <TrackPage />
        <Toaster />
      </LangProvider>
    )
  }

  if (isBookingPage) {
    return (
      <LangProvider>
        <BookingPage />
        <Toaster />
      </LangProvider>
    )
  }

  if (serviceMatch) {
    return (
      <LangProvider>
        <ServicePage slug={serviceMatch[1]} />
        <Toaster />
      </LangProvider>
    )
  }

  if (path === '' || path === '/') {
    return (
      <LangProvider>
        <Shell />
      </LangProvider>
    )
  }

  return (
    <LangProvider>
      <NotFoundPage />
      <Toaster />
    </LangProvider>
  )
}

function Shell() {
  const { lang } = useLang()

  return (
    <div className="app" dir={lang === 'ar' ? 'rtl' : 'ltr'} lang={lang}>
      <Navbar />
      <LastRequest />
      <Hero />
      <Services />
      <About />
      <Reviews />
      <Footer />
      <BottomBar />
      <ChatBot />
      <Toaster />
    </div>
  )
}

export default App