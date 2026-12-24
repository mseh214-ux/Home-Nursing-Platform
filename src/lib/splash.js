/* شاشة التحميل: بترسم من index.html قبل أي JavaScript، وبتتشال لما المحتوى
   يجهز فعلًا (load + الخطوط) مع مهلة أمان قصيرة عشان ما تعلقش أبدًا. */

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
  window.setTimeout(() => el.remove(), 260)
}

/* بتختفي لما التحميل يخلص: load + الخطوط، وبحد أدنى قصير جدًا عشان ما تعملش وميض.
   مهلة الأمان 8 ثواني مهما حصل. */
export function scheduleSplashDismiss() {
  if (typeof window === 'undefined') return

  const MIN_VISIBLE = 250
  const SAFETY = 8000
  const FONT_WAIT = 1500

  let closed = false
  const close = (immediate = false) => {
    if (closed) return
    closed = true
    const wait = Math.max(0, MIN_VISIBLE - splashElapsed())
    window.setTimeout(() => dismissSplash(immediate), wait)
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

  Promise.all([loaded, fonts]).then(() => close())

  /* مهلة الأمان: لو حاجة علّقت التحميل، الشاشة بتتشال مهما حصل */
  window.setTimeout(() => close(true), SAFETY)
}
