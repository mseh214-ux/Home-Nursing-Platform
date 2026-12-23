/* True when the page is running inside the installed Android app (the TWA)
   rather than a normal browser tab. The app opens the site with an
   android-app:// referrer, and an installed web app reports a standalone
   display mode; iOS reports navigator.standalone. */
export function inAppShell() {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false

  try {
    if (String(document.referrer || '').startsWith('android-app://')) return true

    if (typeof window.matchMedia === 'function') {
      if (window.matchMedia('(display-mode: standalone)').matches) return true
      if (window.matchMedia('(display-mode: minimal-ui)').matches) return true
    }

    if (window.navigator && window.navigator.standalone === true) return true
  } catch (error) {
    return false
  }

  return false
}
