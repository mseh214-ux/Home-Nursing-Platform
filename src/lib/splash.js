/* شاشة التحميل: بترسم من index.html قبل أي JavaScript، ومخفية افتراضيًا.
   بتظهر بس لو تحميل المستند نفسه اتأخر أكتر من 700ms، وبتتشال أول ما المحتوى
   يجهز. التنقّل جوه الموقع (SPA) مش بيعيد تشغيلها لأنها جزء من المستند بس. */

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
  window.setTimeout(() => el.remove(), 220)
}

export function scheduleSplashDismiss() {
  if (typeof window === 'undefined') return

  const SHOW_AFTER = 700
  const SAFETY = 8000
  const FONT_WAIT = 1500

  const el = document.getElementById('splash')
  if (!el) return

  let visible = false
  let closed = false

  const showTimer = window.setTimeout(() => {
    if (closed) return
    visible = true
    el.classList.add('is-slow')
  }, Math.max(0, SHOW_AFTER - splashElapsed()))

  const finish = () => {
    if (closed) return
    closed = true
    window.clearTimeout(showTimer)
    dismissSplash(!visible)
  }

  const loaded = new Promise((resolve) => {
    if (document.readyState === 'complete') return resolve()
    window.addEventListener('load', resolve, { once: true })
  })

  const fonts = new Promise((resolve) => {
    if (!document.fonts || !document.fonts.ready) return resolve()
    const cap = window.setTimeout(resolve, FONT_WAIT)
    document.fonts.ready.then(() => {
      window.clearTimeout(cap)
      resolve()
    }, () => {
      window.clearTimeout(cap)
      resolve()
    })
  })

  Promise.all([loaded, fonts]).then(finish)

  window.setTimeout(() => {
    if (closed) return
    closed = true
    window.clearTimeout(showTimer)
    dismissSplash(true)
  }, SAFETY)
}
