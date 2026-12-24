import { useEffect } from 'react'
import './App.css'
import { LangProvider, useLang } from './i18n'
import Navbar from './components/Navbar'
import BannerStrip from './components/Banners'
import LastRequest from './components/LastRequest'
import Hero from './components/Hero'
import Services from './components/Services'
import About from './components/About'
import BookingPage from './components/BookingPage'
import Footer from './components/Footer'
import Reviews from './components/Reviews'
import AppDownload from './components/AppDownload'
import Faq from './components/Faq'
import Admin from './components/Admin'
import NursePortal from './components/NursePortal'
import NurseSetup from './components/NurseSetup'
import BottomBar from './components/BottomBar'
import ChatBot from './components/ChatBot'
import Toaster from './components/Toaster'
import IntroAudio from './components/IntroAudio'
import ServicePage from './components/ServicePage'
import TrackPage from './components/TrackPage'
import ReviewPage from './components/ReviewPage'
import AllReviewsPage from './components/AllReviewsPage'
import RightsPage from './components/RightsPage'
import SettingsPage from './components/SettingsPage'
import AuthPage from './components/AuthPage'
import PrivacyPage from './components/PrivacyPage'
import NotFoundPage from './components/NotFoundPage'
import AccountPage from './components/AccountPage'
import SupportPage from './components/SupportPage'
import TeamPage from './components/TeamPage'
import TeamMemberPage from './components/TeamMemberPage'
import { Analytics } from '@vercel/analytics/react'
import { refreshPushSubscription } from './lib/push'
import { loadSiteConfig, prettyPhone, telHref, useSiteConfig, waHref } from './lib/siteSettings'
import { loadCatalog } from './data/catalog'
import logoMark from './assets/logo-mark.png'
import { runDueAutoReplies, sweepLateReplies } from './lib/autoReply'

/* The rights page is left exactly as it is; the way back sits in the gap
   above its hero so the page never starts without a route home. */
function RightsBackBar() {
  const { lang } = useLang()
  const ar = lang !== 'en'
  return (
    <div className="rights-back-bar" dir={ar ? 'rtl' : 'ltr'}>
      <a className="dash-back" href="/">
        <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
          <path d="M9.3 6.3 8 7.6l4.4 4.4L8 16.4l1.3 1.3L15 12z" fill="currentColor" />
        </svg>
        {ar ? 'رجوع للرئيسية' : 'Back to home'}
      </a>
    </div>
  )
}

/* وضع الصيانة: الزوار بيشوفوا رسالة بدل الموقع، ولوحة الإدارة بتفضل شغالة.
   الإعداد بيتقري من صفحة إعدادات الموقع، والافتراضي إنه مقفول. */
function MaintenanceScreen({ config }) {
  const { lang } = useLang()
  const ar = lang !== 'en'

  return (
    <div className="maintenance-shell" dir={ar ? 'rtl' : 'ltr'} lang={ar ? 'ar' : 'en'}>
      <div className="maintenance-card">
        <img src={logoMark} alt="" aria-hidden="true" />

        <h1>{ar ? 'الموقع تحت الصيانة' : 'The site is under maintenance'}</h1>

        <p>
          {config.maintenance.message ||
            (ar
              ? 'الموقع بيتحدّث دلوقتي، وهنرجع نستقبل الحجوزات في أقرب وقت.'
              : 'The site is being updated. Bookings will be back shortly.')}
        </p>

        <div className="maintenance-actions">
          <a className="maintenance-wa" href={waHref(config)} target="_blank" rel="noreferrer">
            {ar ? 'كلمنا على واتساب' : 'Message us on WhatsApp'}
          </a>

          <a className="maintenance-call" href={telHref(config)} dir="ltr">
            {prettyPhone(config.contact.phone)}
          </a>
        </div>

        <a className="maintenance-admin" href="/admin">
          {ar ? 'دخول الإدارة' : 'Admin sign in'}
        </a>
      </div>
    </div>
  )
}

function App() {
  /* a saved subscription that is missing from the database would leave the
     device silent, so it is re-saved quietly on every load */
  const siteConfig = useSiteConfig()

  useEffect(() => {
    refreshPushSubscription()
    runDueAutoReplies()
    sweepLateReplies()
    loadSiteConfig()
    loadCatalog()
  }, [])

  const path = window.location.pathname.replace(/\/+$/, '')
  const isAdminPage = path === '/admin' || path.startsWith('/admin/')
  const serviceMatch = path.match(/^\/services\/([^/]+)$/)
  const isBookingPage = path === '/booking'
  const isTrackPage = path === '/track'
  const isSupportPage = path === '/support'
  const isReviewPage = path === '/review'
  const isAllReviewsPage = path === '/reviews'
  const isRightsPage = path === '/rights'
  const isSettingsPage = path === '/settings'
  const isSignupPage = path === '/signup'
  const isLoginPage = path === '/login'
  const isPrivacyPage = path === '/privacy'
  const isTeamPage = path === '/team'
  const teamMemberMatch = path.match(/^\/team\/([^/]+)$/)
  const isAccountPage = /^\/account(\/[a-z-]+)?$/.test(path)
  const isNurseSetup = path === '/nurse/setup'
  const isNursePage = path === '/nurse' || (path.startsWith('/nurse/') && !isNurseSetup)

  if (siteConfig.maintenance.on && !isAdminPage) {
    return (
      <LangProvider>
        <MaintenanceScreen config={siteConfig} />
        <Toaster />
      </LangProvider>
    )
  }

  if (isAdminPage) {
    return (
      <LangProvider>
        <Admin />
        <Toaster />
      </LangProvider>
    )
  }

  if (isAllReviewsPage) {
    return (
      <LangProvider>
        <AllReviewsPage />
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

  if (isNurseSetup) {
    return (
      <LangProvider>
        <NurseSetup />
        <Toaster />
      </LangProvider>
    )
  }

  if (isNursePage) {
    return (
      <LangProvider>
        <NursePortal />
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

  if (teamMemberMatch) {
    let memberSlug = teamMemberMatch[1]
    try {
      memberSlug = decodeURIComponent(memberSlug)
    } catch (e) {
      /* اللينك ممكن يكون متشفر بشكل غلط، بنستخدمه زي ما هو */
    }
    return (
      <LangProvider>
        <TeamMemberPage slug={memberSlug} />
        <Toaster />
      </LangProvider>
    )
  }

  if (isTeamPage) {
    return (
      <LangProvider>
        <TeamPage />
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
        <div className="rights-shell">
          <RightsPage />
          <RightsBackBar />
        </div>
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

  if (isSupportPage) {
    return (
      <LangProvider>
        <SupportPage />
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
      <BannerStrip />
      <LastRequest />
      <Hero />
      <Services />
      <About />
      <Reviews />
      <AppDownload />
      <Faq />
      <Footer />
      <BottomBar />
      <ChatBot />
      <IntroAudio />
      <Toaster />
      <Analytics />
    </div>
  )
}

export default App