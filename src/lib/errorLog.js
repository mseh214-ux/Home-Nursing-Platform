/* تسجيل الأخطاء: أي خطأ في الصفحة أو أي نداء فاشل بيتبعت لجدول error_log،
   والسيرفر بيجمّع نفس الخطأ في صف واحد بعدّاد. فيه سقف للعدد في كل فتحة
   صفحة، وسقف تاني على السيرفر، فأي لوب مش هيغرق قاعدة البيانات.

   ده موقع طبي، فالسجل ممنوع يبقى مخزن تاني لبيانات المرضى. اللي بيتبعت
   بيتنضف هنا قبل ما يخرج: مسار من قايمة معروفة بس (مفيش query string ولا
   hash ولا كود حجز)، والرسالة والـstack بيتشال منهم أي رقم أو إيميل أو
   كود أو توكن. جسم الطلب بيتشال بالكامل، ومفيش أي URL خام بيتخزن. */

import { supabase } from './supabase.js'

const MAX_PER_PAGE = 8
let sent = 0
const seen = new Set()

/* المسارات المعروفة بس. أي حاجة تانية بتبقى /other، فمفيش طريقة
   يتسرب فيها كود حجز أو رقم من عنوان الصفحة. */
const ADMIN_SECTIONS = new Set([
  'bookings',
  'reviews',
  'complaints',
  'notifications',
  'broadcast',
  'monitoring',
  'trash',
  'settings',
  'visits',
  'maintenance',
])

const PUBLIC_ROUTES = new Set([
  '/booking',
  '/track',
  '/support',
  '/review',
  '/reviews',
  '/rights',
  '/settings',
  '/signup',
  '/login',
  '/privacy',
  '/account',
])

/* جداول وأبواب معروفة في الـAPI: بنسجل اسم الباب بس، مش الصف ولا الفلتر */
const API_TABLES = new Set([
  'bookings',
  'reviews',
  'complaints',
  'site_settings',
  'push_subscriptions',
  'fcm_tokens',
  'error_log',
  'trash_items',
  'broadcasts',
  'visits',
  'banners',
  'alert_config',
])

const API_ROUTES = new Set(['notify', 'chat', 'complaint-reply', 'review-reply', 'fcm-register', 'export'])

function cleanPath(value) {
  try {
    const raw = String(value || '')
    const path = raw.split('#')[0].split('?')[0].replace(/\/+$/, '')
    return path || '/'
  } catch (e) {
    return '/'
  }
}

/* مسار الصفحة اللي المستخدم واقف عليها، كاسم من القايمة */
export function routeLabel() {
  try {
    return labelForPath(window.location.pathname)
  } catch (e) {
    return '/other'
  }
}

function labelForPath(pathname) {
  const path = cleanPath(pathname)
  if (path === '' || path === '/') return '/'
  if (path === '/admin') return '/admin'
  if (path.startsWith('/admin/')) {
    const section = path.slice('/admin/'.length).split('/')[0]
    return ADMIN_SECTIONS.has(section) ? '/admin/' + section : '/admin'
  }
  if (/^\/services\/[^/]+$/.test(path)) return '/services/:slug'
  if (/^\/account(\/[a-z-]+)?$/.test(path)) return '/account'
  if (PUBLIC_ROUTES.has(path)) return path
  return '/other'
}

/* عنوان النداء الفاشل كاسم باب معروف، من غير أي فلتر أو كود */
export function labelForUrl(value) {
  let url = ''
  try {
    if (typeof value === 'string') url = value
    else if (value && typeof value.url === 'string') url = value.url
    else if (value && typeof value.toString === 'function') url = String(value)
  } catch (e) {
    return '/other'
  }

  let parsed
  try {
    parsed = new URL(url, 'https://site.local')
  } catch (e) {
    return '/other'
  }

  const path = cleanPath(parsed.pathname)

  if (/^\/(rest|auth|storage|functions)\/v1\//.test(path)) {
    const parts = path.split('/')
    const table = parts[3] || ''
    return API_TABLES.has(table) ? '/api/db/' + table : '/api/db'
  }

  if (path.startsWith('/api/')) {
    const name = path.slice('/api/'.length).split('/')[0]
    return API_ROUTES.has(name) ? '/api/' + name : '/api'
  }

  return labelForPath(path)
}

/* تنضيف أي نص قبل ما يتخزن: روابط، query strings، إيميلات، أرقام تليفونات،
   UUID، توكنات طويلة، وأكواد حجوزات. */
export function scrubText(value, max = 300) {
  let text = String(value == null ? '' : value)

  /* الروابط بتفضل زي ما هي (اسم الملف ومسار react.dev مفيدين في التشخيص)،
     واللي بيتشال منها الـquery string والـhash بس */
  text = text.replace(/https?:\/\/[^\s"'<>)]*/gi, (url) => url.split('#')[0].split('?')[0])
  text = text.replace(/([^\s"'<>)]*)\?[^\s"'<>)]*/g, '$1')
  text = text.replace(/\b[\w.+-]+@[\w-]+\.[\w.-]+\b/g, '[email]')
  text = text.replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, '[id]')
  text = text.replace(/\+?\d[\d\s()-]{6,}\d/g, '[number]')
  /* توكن طويل = سلسلة طويلة فيها أرقام (JWT أو مفتاح). أسماء النطاقات زي
     home-nursing-platform-tan مفيهاش أرقام فبتفضل زي ما هي */
  text = text.replace(/\b(?=[A-Za-z0-9_-]{24,}\b)(?=[A-Za-z0-9_-]*\d)[A-Za-z0-9_-]{24,}\b/g, '[token]')
  text = text.replace(/\b(?=[A-Z0-9]{6,10}\b)(?=[A-Z0-9]*\d)(?=[A-Z0-9]*[A-Z])[A-Z0-9]{6,10}\b/g, '[code]')
  /* أي نص عربي حر بيتشال: رسايل الأخطاء التقنية إنجليزي، والنص العربي في
     رسالة خطأ ممكن يكون فيه اسم أو خدمة، فمش بنخزنه */
  text = text.replace(/[\u0600-\u06FF\u0750-\u077F]{2,}/g, ' ')
  text = text.replace(/\s+/g, ' ').trim()

  return text.slice(0, max)
}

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

/* الميتا: مفاتيح معروفة بس، ومفيش أي URL خام ولا جسم طلب */
function safeMeta(input) {
  const meta = (input && input.meta) || null
  if (!meta) return null
  const out = {}
  const status = Number(meta.status)
  if (Number.isFinite(status) && status >= 100 && status <= 599) out.status = Math.round(status)
  if (meta.route) {
    const route = String(meta.route)
    out.route = route.startsWith('/api/') ? route : labelForPath(route)
  }
  const line = Number(meta.line)
  if (Number.isFinite(line) && line > 0 && line < 1000000) out.line = Math.round(line)
  if (meta.source) out.source = scrubText(String(meta.source).split('/').pop(), 60)
  return Object.keys(out).length ? out : null
}

export function logError(input) {
  if (!supabase) return
  const rawMessage = String((input && input.message) || '').trim()
  if (!rawMessage) return
  if (sent >= MAX_PER_PAGE) return

  const kind = String((input && input.kind) || 'error').slice(0, 24)
  const route = routeLabel()
  const message = scrubText(rawMessage, 300) || '[نص]'

  const key = kind + '|' + route + '|' + message
  if (seen.has(key)) return
  seen.add(key)
  sent += 1

  supabase
    .rpc('log_client_error', {
      p_message: message,
      p_kind: kind,
      p_stack: scrubText((input && input.stack) || '', 2000),
      p_route: route,
      p_browser: typeof navigator !== 'undefined' ? navigator.userAgent : '',
      p_session: sessionId(),
      p_meta: safeMeta(input),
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

  /* أي نداء سيرفر بيرجع ٥٠٠ أو أكتر، أو الشبكة وقعت، بيتسجل — بالباب بس،
     من غير الـURL ولا الفلتر ولا جسم الطلب */
  const original = window.fetch
  if (typeof original === 'function') {
    window.fetch = function loggedFetch(...args) {
      const route = labelForUrl(args[0])
      return original.apply(this, args).then(
        (response) => {
          if (response && response.status >= 500) {
            logError({
              kind: 'api',
              message: response.status + ' ' + (response.statusText || '') + ' ' + route,
              meta: { status: response.status, route },
            })
          }
          return response
        },
        (error) => {
          logError({
            kind: 'network',
            message: (error && error.message) || 'network error',
            stack: error && error.stack,
            meta: { route },
          })
          throw error
        },
      )
    }
  }
}
