import { supabase } from './supabase.js'

/* A light visitor counter: one row per page opened, no cookies, no IP address,
   and it never blocks or breaks the page. The browser keeps a random id in
   localStorage so a returning person is not counted as new every time, and an
   admin session (the owner looking at his own site) is ignored server side. */

const VISITOR_KEY = 'medcare-visitor'
const SKIP_PREFIXES = ['/admin']

function visitorId() {
  try {
    let id = localStorage.getItem(VISITOR_KEY)
    if (!id || id.length < 16) {
      const bytes = new Uint8Array(16)
      if (window.crypto && window.crypto.getRandomValues) window.crypto.getRandomValues(bytes)
      else for (let i = 0; i < 16; i += 1) bytes[i] = Math.floor(Math.random() * 256)
      id = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')
      localStorage.setItem(VISITOR_KEY, id)
    }
    return id
  } catch (error) {
    return ''
  }
}

function deviceType() {
  const width = window.innerWidth || 0
  const ua = navigator.userAgent || ''
  if (/iPad|Tablet|PlayBook|Silk/i.test(ua) || (/Android/i.test(ua) && !/Mobile/i.test(ua))) {
    return 'tablet'
  }
  if (/Mobi|Android|iPhone|iPod/i.test(ua) || width < 720) return 'mobile'
  return 'desktop'
}

function sourceOf() {
  try {
    const referrer = document.referrer || ''
    if (!referrer) return 'direct'
    const url = new URL(referrer)
    if (url.hostname === window.location.hostname) return 'internal'
    return url.hostname.replace(/^www\./, '').slice(0, 120)
  } catch (error) {
    return 'direct'
  }
}

export function logVisit(pathname) {
  if (!supabase) return

  try {
    /* automated checks are not visitors */
    if (navigator.webdriver) return

    const path = pathname || window.location.pathname || '/'
    if (SKIP_PREFIXES.some((prefix) => path.startsWith(prefix))) return

    const send = () => {
      supabase
        .rpc('log_visit', {
          p_path: path,
          p_source: sourceOf(),
          p_device: deviceType(),
          p_visitor: visitorId(),
        })
        .then(
          () => {},
          () => {}
        )
    }

    /* a moment's delay: an owner who lands here from a sign-in link gets his
       session a beat after the page starts, and the server then knows to skip
       him instead of counting him as a visitor */
    window.setTimeout(send, 1200)
  } catch (error) {
    /* counting must never break the page */
  }
}

export async function visitsSummary() {
  if (!supabase) return null
  const { data, error } = await supabase.rpc('visits_summary')
  if (error) return null
  return data || null
}
