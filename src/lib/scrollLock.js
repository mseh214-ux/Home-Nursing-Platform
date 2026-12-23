import { useEffect } from 'react'

/* قفل سكرول الصفحة لما يبقى فيه نافذة مفتوحة.
   عدّاد مش بوليان: نافذة القص بتفتح فوق نافذة العضو، فالقفل بيتفك بس لما
   آخر نافذة تتقفل. وموضع السكرول بيتحفظ ويرجع زي ما هو، وفرق عرض شريط
   السكرول بيتعوّض بـpadding عشان الصفحة ما تتحركش لحظة القفل. */

let locks = 0
let savedY = 0
let saved = null
let savedScrollers = []

/* أي حاوية جوّه الصفحة نفسها بتتمرّر (زي قايمة السايدبار) لازم تتقفل هي كمان،
   وإلا الصفحة اللي ورا النافذة تفضل تتحرك. النوافذ نفسها مستثناة عشان
   تمريرها الداخلي يفضل شغال. */
function lockInnerScrollers() {
  const found = []
  document.querySelectorAll('*').forEach((el) => {
    if (el === document.documentElement || el === document.body) return
    if (el.closest('[role="dialog"]')) return
    const style = getComputedStyle(el)
    if (style.overflowY !== 'auto' && style.overflowY !== 'scroll') return
    if (el.scrollHeight - el.clientHeight < 4) return
    found.push({ el, overflow: el.style.overflow, top: el.scrollTop })
    el.style.overflow = 'hidden'
  })
  savedScrollers = found
}

function unlockInnerScrollers() {
  savedScrollers.forEach(({ el, overflow, top }) => {
    el.style.overflow = overflow
    el.scrollTop = top
  })
  savedScrollers = []
}

export function lockScroll() {
  if (typeof document === 'undefined') return

  if (locks === 0) {
    const html = document.documentElement
    const body = document.body
    savedY = window.scrollY || html.scrollTop || 0
    const gap = window.innerWidth - html.clientWidth

    saved = {
      htmlOverflow: html.style.overflow,
      bodyOverflow: body.style.overflow,
      bodyPaddingRight: body.style.paddingRight,
    }

    html.style.overflow = 'hidden'
    body.style.overflow = 'hidden'
    if (gap > 0) body.style.paddingRight = `${gap}px`
    lockInnerScrollers()
  }

  locks += 1
}

export function unlockScroll() {
  if (typeof document === 'undefined') return

  locks = Math.max(0, locks - 1)
  if (locks > 0 || !saved) return

  const html = document.documentElement
  const body = document.body
  html.style.overflow = saved.htmlOverflow
  body.style.overflow = saved.bodyOverflow
  body.style.paddingRight = saved.bodyPaddingRight
  saved = null
  unlockInnerScrollers()

  window.scrollTo(0, savedY)
}

/* بيتنده من أي نافذة: بيفتح القفل وهي مفتوحة ويفكه لما تتقفل */
export function useScrollLock(active = true) {
  useEffect(() => {
    if (!active) return undefined
    lockScroll()
    return () => unlockScroll()
  }, [active])
}
