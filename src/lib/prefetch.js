/* تحميل مسبق لحزمة الصفحة قبل ما الزائر يدوس: عند المرور بالماوس أو اللمس،
   وكمان في وقت الفراغ لأكتر الصفحات استخدامًا. الهدف إن الدوسة تفتح فورًا. */

const loaders = {
  '/booking': () => import('../components/BookingPage'),
  '/track': () => import('../components/TrackPage'),
  '/support': () => import('../components/SupportPage'),
  '/reviews': () => import('../components/AllReviewsPage'),
  '/review': () => import('../components/ReviewPage'),
  '/rights': () => import('../components/RightsPage'),
  '/privacy': () => import('../components/PrivacyPage'),
  '/settings': () => import('../components/SettingsPage'),
  '/login': () => import('../components/AuthPage'),
  '/signup': () => import('../components/AuthPage'),
  '/account': () => import('../components/AccountPage'),
  '/nurse': () => import('../components/NursePortal'),
  '/admin': () => import('../components/Admin'),
  '/services': () => import('../components/ServicePage'),
  '/404': () => import('../components/NotFoundPage'),
}

const started = new Set()

export function loaderFor(path) {
  if (!path) return null
  if (loaders[path]) return loaders[path]
  if (path.startsWith('/services/')) return loaders['/services']
  if (path.startsWith('/account/')) return loaders['/account']
  if (path.startsWith('/admin/')) return loaders['/admin']
  if (path.startsWith('/nurse/')) return loaders['/nurse']
  if (path.startsWith('/team')) return loaders['/404']
  return loaders['/404']
}

export function prefetchPath(path) {
  const load = loaderFor(path)
  if (!load || started.has(path)) return
  started.add(path)
  try {
    load().catch(() => started.delete(path))
  } catch (error) {
    started.delete(path)
  }
}

export function prefetchHref(href) {
  if (!href) return
  try {
    const url = new URL(href, window.location.origin)
    if (url.origin !== window.location.origin) return
    prefetchPath(url.pathname.replace(/\/+$/, '') || '/')
  } catch (error) {
    /* لينك غريب: مش بنعمل له تحميل مسبق */
  }
}

/* أكتر الصفحات اللي الزائر بيفتحها بعد الرئيسية */
export function prefetchCommon() {
  const idle = window.requestIdleCallback || ((fn) => window.setTimeout(fn, 1200))
  idle(() => {
    for (const path of ['/booking', '/services', '/reviews', '/rights', '/track', '/support', '/privacy']) {
      prefetchPath(path)
    }
  })
}

export function installPrefetch() {
  if (typeof window === 'undefined' || window.__medcarePrefetch) return
  window.__medcarePrefetch = true

  const onPointer = (event) => {
    const anchor = event.target && event.target.closest ? event.target.closest('a[href]') : null
    if (anchor) prefetchHref(anchor.getAttribute('href'))
  }

  document.addEventListener('pointerover', onPointer, { passive: true })
  document.addEventListener('touchstart', onPointer, { passive: true })
  document.addEventListener('focusin', onPointer)
  prefetchCommon()
}
