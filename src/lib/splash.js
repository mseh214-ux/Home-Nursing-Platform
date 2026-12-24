/* شاشة الافتتاح: بترسم من index.html قبل أي JavaScript، وهنا بنشيلها في
   الوقت المناسب — بعد ما المحتوى يجهز، وبعد حد أدنى قصير عشان تبان فعلًا. */

let done = false

export function splashElapsed() {
  const start = typeof window !== 'undefined' ? window.__splashStart : 0
  return start ? performance.now() - start : 0
}

export function dismissSplash(immediate = false) {
  if (done) return
  const el = typeof document !== 'undefined' ? document.getElementById('splash') : null
  done = true
  if (!el) return

  if (immediate) {
    el.remove()
    return
  }

  el.classList.add('is-leaving')
  window.setTimeout(() => el.remove(), 380)
}

/* الحد الأدنى للعرض قصير عن قصد: تبان لحظة، وما تأخرش المحتوى ولا LCP */
export function scheduleSplashDismiss(minHold = 700) {
  if (typeof window === 'undefined') return

  const reduced =
    window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const hold = reduced ? Math.min(minHold, 250) : minHold
  const wait = Math.max(0, hold - splashElapsed())

  window.setTimeout(() => dismissSplash(), wait)
}
