import { useEffect, useState } from 'react'

/* تنقّل داخل الموقع من غير تحميل صفحة جديدة: بنعترض دوسة اللينكات الداخلية،
   بنعمل pushState، وبنبلّغ التطبيق يغيّر الصفحة. اللينكات الخارجية (واتساب،
   تليفون، أي دومين تاني) سايبينها للبراوزر زي ما هي. */

const NAVIGATE = 'medcare:navigate'

export function currentPath() {
  const path = window.location.pathname.replace(/\/+$/, '')
  return path || '/'
}

function sameOriginLink(url) {
  return url.origin === window.location.origin && /^https?:$/.test(url.protocol)
}

/* بنحفظ موضع السكرول مع كل خطوة في الهيستوري عشان الرجوع يرجّعه */
function saveScroll() {
  try {
    window.history.replaceState({ ...(window.history.state || {}), medcareScroll: window.scrollY }, '')
  } catch (error) {
    /* history state blocked: التنقّل بيفضل شغال من غير حفظ السكرول */
  }
}

export function navigate(to, { replace = false } = {}) {
  let url
  try {
    url = new URL(to, window.location.origin)
  } catch (error) {
    return
  }

  if (!sameOriginLink(url)) {
    window.location.assign(url.href)
    return
  }

  const next = url.pathname.replace(/\/+$/, '') || '/'
  const samePage = next === currentPath()

  if (samePage && url.hash) {
    const target = document.querySelector(url.hash)
    if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' })
    else window.location.hash = url.hash
    return
  }

  if (samePage) return

  saveScroll()
  const href = url.pathname + url.search + url.hash
  if (replace) window.history.replaceState({ medcareScroll: 0 }, '', href)
  else window.history.pushState({ medcareScroll: 0 }, '', href)

  window.dispatchEvent(new Event(NAVIGATE))
  window.scrollTo(0, 0)

  if (url.hash) {
    requestAnimationFrame(() => {
      const target = document.querySelector(url.hash)
      if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' })
    })
  }
}

export function usePathname() {
  const [path, setPath] = useState(() => currentPath())

  useEffect(() => {
    const update = () => setPath(currentPath())
    window.addEventListener(NAVIGATE, update)
    window.addEventListener('popstate', update)
    return () => {
      window.removeEventListener(NAVIGATE, update)
      window.removeEventListener('popstate', update)
    }
  }, [])

  return path
}

/* بترجّع true لو المسار ده بتاعنا واتنقّل فعلًا */
function handleLinkClick(event) {
  if (event.defaultPrevented || event.button !== 0) return
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return

  const anchor = event.target && event.target.closest ? event.target.closest('a') : null
  if (!anchor) return
  if (anchor.target && anchor.target !== '_self') return
  if (anchor.hasAttribute('download')) return
  if (anchor.dataset && anchor.dataset.native === 'true') return

  const href = anchor.getAttribute('href')
  if (!href) return
  if (/^(mailto:|tel:|sms:|whatsapp:)/i.test(href)) return

  let url
  try {
    url = new URL(href, window.location.href)
  } catch (error) {
    return
  }
  if (!sameOriginLink(url)) return

  event.preventDefault()
  navigate(url.href)
}

/* كل اللينكات الداخلية بقت client-side، مع تحميل مسبق عند اللمس/المرور */
export function installRouter() {
  if (typeof window === 'undefined' || window.__medcareRouter) return
  window.__medcareRouter = true

  document.addEventListener('click', handleLinkClick)

  /* الرجوع/التقدّم: بنرجّع موضع السكرول اللي اتسجل مع الخطوة */
  window.addEventListener('popstate', () => {
    const saved = window.history.state && window.history.state.medcareScroll
    if (typeof saved === 'number') {
      requestAnimationFrame(() => window.scrollTo(0, saved))
    }
  })

  /* بنحفظ موضع السكرول قبل ما الصفحة تتقفل أو تتنقّل */
  window.addEventListener('pagehide', saveScroll)
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') saveScroll()
  })
}
