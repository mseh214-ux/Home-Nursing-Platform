import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState } from 'react'
import './App.css'
import './admin-refresh.css'
import './account.css'
import { LangProvider, useLang } from './i18n'
import Navbar from './components/Navbar'
const BannerStrip = lazy(() => import('./components/Banners'))
const LastRequest = lazy(() => import('./components/LastRequest'))
import Hero from './components/Hero'
const Services = lazy(() => import('./components/Services'))
const About = lazy(() => import('./components/About'))
const BookingPage = lazy(() => import('./components/BookingPage'))
const Footer = lazy(() => import('./components/Footer'))
const Reviews = lazy(() => import('./components/Reviews'))
const AppDownload = lazy(() => import('./components/AppDownload'))
const Faq = lazy(() => import('./components/Faq'))
const Admin = lazy(() => import('./components/Admin'))
const NursePortal = lazy(() => import('./components/NursePortal'))
const NurseSetup = lazy(() => import('./components/NurseSetup'))
const BottomBar = lazy(() => import('./components/BottomBar'))
const ChatBot = lazy(() => import('./components/ChatBot'))
import Toaster from './components/Toaster'
const ServicePage = lazy(() => import('./components/ServicePage'))
const TrackPage = lazy(() => import('./components/TrackPage'))
const ReviewPage = lazy(() => import('./components/ReviewPage'))
const AllReviewsPage = lazy(() => import('./components/AllReviewsPage'))
const RightsPage = lazy(() => import('./components/RightsPage'))
const SettingsPage = lazy(() => import('./components/SettingsPage'))
const AuthPage = lazy(() => import('./components/AuthPage'))
const PasswordReset = lazy(() => import('./components/PasswordReset'))
const PrivacyPage = lazy(() => import('./components/PrivacyPage'))
const NotFoundPage = lazy(() => import('./components/NotFoundPage'))
const AccountPage = lazy(() => import('./components/AccountPage'))
const SupportPage = lazy(() => import('./components/SupportPage'))
const TeamPage = lazy(() => import('./components/TeamPage'))
const TeamMemberPage = lazy(() => import('./components/TeamMemberPage'))
const Store = lazy(() => import('./components/Store'))
const StoreProduct = lazy(() => import('./components/StoreProduct'))
const StoreCart = lazy(() => import('./components/StoreCart'))
import './store.css'
import { Analytics } from '@vercel/analytics/react'
import { loadSiteConfig, useSiteConfig, waHref } from './lib/siteSettings'
import { loadCatalog } from './data/catalog'
import logoMark from './assets/logo-mark.webp'
import logoWide from './assets/logo-medcare-horizontal-light.webp'
import { runDueAutoReplies, sweepLateReplies } from './lib/autoReply'
import { usePageMeta } from './lib/pageMeta'
import { PageSkeleton } from './components/PageSkeleton'
import { usePathname, navigate } from './lib/router'
import { STORE_ENABLED } from './lib/features'
import { logVisit } from './lib/visits'
import { dismissSplash } from './lib/splash'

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
      <div className="maintenance-inner">
        <img
          className="maintenance-logo"
          src={logoWide}
          alt={ar ? 'ميدكير | تمريض منزلي' : 'Medcare home healthcare'}
          width="603"
          height="168"
        />

        <span className="maintenance-chip">
          <i aria-hidden="true" />
          {ar ? 'قيد التحديث' : 'Updating'}
        </span>

        <h1>{ar ? 'الموقع تحت الصيانة' : 'The site is under maintenance'}</h1>

        <p className="maintenance-lead">
          {config.maintenance.message ||
            (ar
              ? 'الموقع بيتحدّث دلوقتي، وهنرجع نستقبل الحجوزات في أقرب وقت.'
              : 'The site is being updated. Bookings will be back shortly.')}
        </p>

        <div className="maintenance-actions">
          <a className="maintenance-wa" href={waHref(config)} target="_blank" rel="noreferrer">
            <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false">
              <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2 22l5.25-1.38c1.45.79 3.08 1.21 4.79 1.21h.01c5.46 0 9.91-4.45 9.91-9.91C21.96 6.45 17.5 2 12.04 2m0 18.15c-1.53 0-3.03-.41-4.34-1.19l-.31-.18-3.22.84.86-3.14-.2-.32a8.2 8.2 0 0 1-1.26-4.36c0-4.54 3.7-8.23 8.24-8.23 2.2 0 4.27.86 5.82 2.41a8.18 8.18 0 0 1 2.41 5.83c0 4.54-3.69 8.24-8.23 8.24m4.52-6.16c-.25-.12-1.47-.72-1.69-.81-.23-.08-.39-.12-.56.13-.16.25-.64.81-.79.97-.14.17-.29.19-.54.06-.25-.12-1.05-.39-1.99-1.23-.74-.66-1.23-1.47-1.38-1.72-.14-.25-.01-.38.11-.51.11-.11.25-.29.37-.43.13-.14.17-.25.25-.41.08-.17.04-.31-.02-.43-.06-.12-.56-1.34-.76-1.84-.2-.48-.4-.42-.56-.43h-.48c-.16 0-.43.06-.66.31-.22.25-.86.85-.86 2.07s.89 2.4 1.01 2.56c.12.17 1.75 2.67 4.23 3.74.59.26 1.05.41 1.41.52.59.19 1.13.16 1.56.1.48-.07 1.47-.6 1.67-1.18.21-.58.21-1.07.14-1.18-.06-.11-.22-.17-.47-.29" />
            </svg>
            {ar ? 'كلمنا على واتساب' : 'Message us on WhatsApp'}
          </a>

        </div>
      </div>

      <div className="maintenance-foot">
        <a className="maintenance-admin" href="/admin">
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            aria-hidden="true"
            focusable="false"
          >
            <rect x="4.5" y="10.5" width="15" height="10" rx="2.6" />
            <path d="M8.2 10.5V8a3.8 3.8 0 0 1 7.6 0v2.5" />
          </svg>
          {ar ? 'دخول الإدارة' : 'Admin sign in'}
        </a>
      </div>
    </div>
  )
}

function App() {
  const siteConfig = useSiteConfig()

  useEffect(() => {
    runDueAutoReplies()
    sweepLateReplies()
    loadSiteConfig()
    loadCatalog()
  }, [])

  const path = usePathname()

  /* المتجر مقفول من المفتاح (src/lib/features.js): أي مسار من مساراته بيرجع
     للرئيسية، وصفحات المتجر نفسها مش بتترسم خالص */
  const storeHidden = !STORE_ENABLED && (path === '/store' || path.startsWith('/store/'))

  /* كل صفحة بتتفتح بتتسجل مرة، سواء بتحميل مباشر أو بتنقّل داخل الموقع */
  useEffect(() => {
    logVisit(path)
  }, [path])

  /* على الموبايل البار العلوي والشريط السفلي وزرار المساعد بيظهروا في
     الرئيسية بس (App.css). الصفحة بتعرّف نفسها هنا عشان القاعدة تبقى واحدة
     في كل الصفحات بدل ما تتكرر في كل كومبوننت. */
  useLayoutEffect(() => {
    let kind = 'inner'
    if (path === '/') kind = 'home'
    /* لوحة الحساب هيدرها هو هيدر الموقع نفسه، فمش بتدخل في قاعدة الإخفاء */
    else if (path === '/account' || path.startsWith('/account/')) kind = 'account'
    document.documentElement.dataset.page = kind
  }, [path])

  /* المسار القديم بيتشال من العنوان بدل ما يفضل /store والرئيسية معروضة */
  useEffect(() => {
    if (storeHidden) navigate('/', { replace: true })
  }, [storeHidden])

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
  const isForgotPage = path === '/forgot-password'
  const isResetPage = path === '/reset-password'
  const isPrivacyPage = path === '/privacy'
  const isTeamPage = path === '/team'
  const teamMemberMatch = path.match(/^\/team\/([^/]+)$/)
  const isAccountPage = /^\/account(\/[a-z-]+)?$/.test(path)
  const isStorePage = path === '/store' || path === '/store/'
  const isStoreCartPage = path === '/store/cart'
  const storeProductMatch = path.match(/^\/store\/([^/]+)$/)
  const isNurseSetup = path === '/nurse/setup'
  const isNursePage = path === '/nurse' || (path.startsWith('/nurse/') && !isNurseSetup)

  /* الصيانة أهم من شاشة الافتتاح: بتتشال فورًا عشان ما تتغطاش */
  if (siteConfig.maintenance.on && !isAdminPage) {
    dismissSplash(true)
  }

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
        <Suspense fallback={<PageSkeleton />}>
          <Admin />
        </Suspense>
        <Toaster />
      </LangProvider>
    )
  }

  if (storeHidden) {
    return (
      <LangProvider>
        <Shell />
      </LangProvider>
    )
  }

  if (isStorePage) {
    return (
      <LangProvider>
        <Suspense fallback={<PageSkeleton />}>
          <Store />
        </Suspense>
        <Toaster />
      </LangProvider>
    )
  }

  if (isStoreCartPage) {
    return (
      <LangProvider>
        <Suspense fallback={<PageSkeleton />}>
          <StoreCart />
        </Suspense>
        <Toaster />
      </LangProvider>
    )
  }

  if (storeProductMatch && storeProductMatch[1] !== 'cart') {
    return (
      <LangProvider>
        <Suspense fallback={<PageSkeleton />}>
          <StoreProduct slug={storeProductMatch[1]} />
        </Suspense>
        <Toaster />
      </LangProvider>
    )
  }

  if (isAllReviewsPage) {
    return (
      <LangProvider>
        <Suspense fallback={<PageSkeleton />}>
          <AllReviewsPage />
        </Suspense>
        <Toaster />
      </LangProvider>
    )
  }

  if (isReviewPage) {
    return (
      <LangProvider>
        <Suspense fallback={<PageSkeleton />}>
          <ReviewPage />
        </Suspense>
        <Toaster />
      </LangProvider>
    )
  }

  if (isNurseSetup) {
    return (
      <LangProvider>
        <Suspense fallback={<PageSkeleton />}>
          <NurseSetup />
        </Suspense>
        <Toaster />
      </LangProvider>
    )
  }

  if (isNursePage) {
    return (
      <LangProvider>
        <Suspense fallback={<PageSkeleton />}>
          <NursePortal />
        </Suspense>
        <Toaster />
      </LangProvider>
    )
  }

  if (isAccountPage) {
    return (
      <LangProvider>
        <Suspense fallback={<PageSkeleton />}>
          <AccountPage />
        </Suspense>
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
        <Suspense fallback={<PageSkeleton />}>
          <TeamMemberPage slug={memberSlug} />
        </Suspense>
        <Toaster />
      </LangProvider>
    )
  }

  if (isTeamPage) {
    return (
      <LangProvider>
        <Suspense fallback={<PageSkeleton />}>
          <TeamPage />
        </Suspense>
        <Toaster />
      </LangProvider>
    )
  }

  if (isPrivacyPage) {
    return (
      <LangProvider>
        <Suspense fallback={<PageSkeleton />}>
          <PrivacyPage />
        </Suspense>
        <Toaster />
      </LangProvider>
    )
  }

  if (isForgotPage || isResetPage) {
    return (
      <LangProvider>
        <Suspense fallback={<PageSkeleton />}>
          <PasswordReset mode={isResetPage ? 'reset' : 'request'} />
        </Suspense>
        <Toaster />
      </LangProvider>
    )
  }

  if (isSignupPage || isLoginPage) {
    return (
      <LangProvider>
        <Suspense fallback={<PageSkeleton />}>
          <AuthPage mode={isSignupPage ? 'signup' : 'login'} />
        </Suspense>
        <Toaster />
      </LangProvider>
    )
  }

  if (isSettingsPage) {
    return (
      <LangProvider>
        <Suspense fallback={<PageSkeleton />}>
          <SettingsPage />
        </Suspense>
        <Toaster />
      </LangProvider>
    )
  }

  if (isRightsPage) {
    return (
      <LangProvider>
        <div className="rights-shell">
          <Suspense fallback={<PageSkeleton />}>
            <RightsPage />
          </Suspense>
          <RightsBackBar />
        </div>
        <Toaster />
      </LangProvider>
    )
  }

  if (isTrackPage) {
    return (
      <LangProvider>
        <Suspense fallback={<PageSkeleton />}>
          <TrackPage />
        </Suspense>
        <Toaster />
      </LangProvider>
    )
  }

  if (isSupportPage) {
    return (
      <LangProvider>
        <Suspense fallback={<PageSkeleton />}>
          <SupportPage />
        </Suspense>
        <Toaster />
      </LangProvider>
    )
  }

  if (isBookingPage) {
    return (
      <LangProvider>
        <Suspense fallback={<PageSkeleton />}>
          <BookingPage />
        </Suspense>
        <Toaster />
      </LangProvider>
    )
  }

  if (serviceMatch) {
    return (
      <LangProvider>
        <Suspense fallback={<PageSkeleton />}>
          <ServicePage slug={serviceMatch[1]} />
        </Suspense>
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
      <Suspense fallback={<PageSkeleton />}>
        <NotFoundPage />
      </Suspense>
      <Toaster />
    </LangProvider>
  )
}


/* الشاشة المولّدة وقت البناء بتتشال أول ما يبقى في المحتوى حقيقي جوه #root،
   مش بمجرد أول إطار — عشان ما تتشالش قبل ما React يرسم حاجة ويبان فراغ. */
function BootClear() {
  useEffect(() => {
    const boot = document.getElementById('boot')
    if (!boot) return undefined
    let frames = 0
    let raf = 0
    const tick = () => {
      const root = document.getElementById('root')
      const filled = root && root.textContent.trim().length > 40
      if (filled || frames > 120) {
        boot.remove()
        return
      }
      frames += 1
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [])
  return null
}

/* قسم تحت الطية ما بيتبنيش غير لما يقرّب من الشاشة: بيوفر شغل في أول تحميل
   (وبالتالي LCP أسرع)، وأول ما المستخدم ينزل بيظهر عادي. الحاوية بتاخد
   ارتفاع مبدئي بسيط عشان مايحصلش زق للمحتوى اللي فوقها. */
function InView({ children, minHeight = 320 }) {
  const ref = useRef(null)
  const [show, setShow] = useState(false)

  useEffect(() => {
    if (show) return undefined
    const el = ref.current
    if (!el) return undefined
    if (typeof IntersectionObserver === 'undefined') {
      setShow(true)
      return undefined
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setShow(true)
          io.disconnect()
        }
      },
      { rootMargin: '400px 0px' },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [show])

  return (
    <div ref={ref} className="inview-slot" style={show ? undefined : { minHeight }}>
      {show ? children : null}
    </div>
  )
}

function Shell() {
  const { lang } = useLang()
  usePageMeta(lang)

  return (
    <div className="app" dir={lang === 'ar' ? 'rtl' : 'ltr'} lang={lang}>
      <Navbar />
      {/* الهيرو مش lazy ومش جوه أي boundary: أول حاجة بتترسم فورًا.
          كل قسم تحتيه ليه boundary لوحده بهيكل خفيف، فقسم بطيء ما يفضّيش الصفحة. */}
      <main>
        <Suspense fallback={null}>
          <BannerStrip />
        </Suspense>
        <Suspense fallback={null}>
          <LastRequest />
        </Suspense>
        <Hero />
        <Suspense fallback={null}>
          <Services />
        </Suspense>
        <Suspense fallback={null}>
          <About />
        </Suspense>
        <InView minHeight={520}>
          <Suspense fallback={null}>
            <Reviews />
          </Suspense>
        </InView>
        <InView minHeight={320}>
          <Suspense fallback={null}>
            <AppDownload />
          </Suspense>
        </InView>
        <InView minHeight={320}>
          <Suspense fallback={null}>
            <Faq />
          </Suspense>
        </InView>
      </main>
      <Suspense fallback={null}>
        <Footer />
      </Suspense>
      <Suspense fallback={null}>
        <BottomBar />
      </Suspense>
      <Suspense fallback={null}>
        <ChatBot />
      </Suspense>
      <Toaster />
      <Analytics />
    </div>
  )
}

function AppWithBoot() {
  return (
    <>
      <BootClear />
      <App />
    </>
  )
}

export default AppWithBoot