/* تسجيل الأخطاء: أي خطأ في الصفحة أو أي نداء فاشل بيتبعت لجدول error_log،
   والسيرفر بيجمّع نفس الخطأ في صف واحد بعدّاد. فيه سقف للعدد في كل فتحة
   صفحة، وسقف تاني على السيرفر، فأي لوب مش هيغرق قاعدة البيانات. */

import { supabase } from './supabase.js'

const MAX_PER_PAGE = 8
let sent = 0
const seen = new Set()

function sessionId() {
  try {
    let id = sessionStorage.getItem('medcare-sid')
    if (!id) {
      id = Math.random().toString(36).slice(2) + Date.now().toString(36)
      sessionStorage.setItem('medcare-sid', id)
    }
    return id
  } catch (e) {
    return ''
  }
}

function currentRoute() {
  try {
    return window.location.pathname + (window.location.hash || '')
  } catch (e) {
    return '/'
  }
}

function urlOf(value) {
  try {
    if (typeof value === 'string') return value
    if (value && typeof value.url === 'string') return value.url
    if (value && typeof value.toString === 'function') return String(value)
  } catch (e) {
    /* ignore */
  }
  return ''
}

export function logError(input) {
  if (!supabase) return
  const message = String((input && input.message) || '').trim()
  if (!message) return
  if (sent >= MAX_PER_PAGE) return

  const kind = String((input && input.kind) || 'error').slice(0, 24)
  const route = currentRoute()
  const key = kind + '|' + route + '|' + message.slice(0, 200)
  if (seen.has(key)) return
  seen.add(key)
  sent += 1

  supabase
    .rpc('log_client_error', {
      p_message: message.slice(0, 400),
      p_kind: kind,
      p_stack: String((input && input.stack) || '').slice(0, 4000),
      p_route: route,
      p_browser: typeof navigator !== 'undefined' ? navigator.userAgent : '',
      p_session: sessionId(),
      p_meta: input && input.meta ? input.meta : null,
    })
    .then(() => {})
    .catch(() => {})
}

/* بيتنده مرة واحدة عند فتح الموقع */
export function installErrorLogging() {
  if (typeof window === 'undefined' || window.__medcareErrorLog) return
  window.__medcareErrorLog = true

  window.addEventListener('error', (event) => {
    if (!event || !event.message) return
    logError({
      kind: 'error',
      message: event.message,
      stack: event.error && event.error.stack,
      meta: { source: event.filename || '', line: event.lineno || 0 },
    })
  })

  window.addEventListener('unhandledrejection', (event) => {
    const reason = event && event.reason
    const message = (reason && (reason.message || String(reason))) || 'unhandled rejection'
    logError({ kind: 'promise', message, stack: reason && reason.stack })
  })

  /* أي نداء سيرفر بيرجع ٥٠٠ أو أكتر، أو الشبكة وقعت، بيتسجل */
  const original = window.fetch
  if (typeof original === 'function') {
    window.fetch = function loggedFetch(...args) {
      const url = urlOf(args[0])
      return original.apply(this, args).then(
        (response) => {
          if (response && response.status >= 500) {
            logError({
              kind: 'api',
              message: response.status + ' ' + (response.statusText || '') + ' ' + url,
              meta: { status: response.status, url },
            })
          }
          return response
        },
        (error) => {
          logError({
            kind: 'network',
            message: (error && error.message) || 'network error',
            stack: error && error.stack,
            meta: { url },
          })
          throw error
        },
      )
    }
  }
}
