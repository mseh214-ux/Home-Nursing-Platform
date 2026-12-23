/* شاشة الافتتاح: بتترسم من index.html قبل أي JavaScript، وهنا بنشيلها في
   الوقت المناسب — مرة واحدة مع كل فتح للتطبيق. */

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
  window.setTimeout(() => el.remove(), 420)
}

/* بتتقفل بعد ما التطبيق يرسم، وبعد مدة قصيرة عشان الحركة تكمل */
export function scheduleSplashDismiss(minHold = 1100) {
  if (typeof window === 'undefined') return

  const reduced =
    window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const hold = reduced ? Math.min(minHold, 450) : minHold
  const wait = Math.max(0, hold - splashElapsed())

  window.setTimeout(() => dismissSplash(), wait)
}
