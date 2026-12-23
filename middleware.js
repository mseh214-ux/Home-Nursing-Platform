import { next } from '@vercel/edge'

/* وضع الصيانة من عند الحافة (edge).

   لو الإعداد مفتوح، الطلب بيرجع صفحة الصيانة نفسها قبل أي JavaScript، فالزائر
   ما بيشوفش الموقع خالص ولا لمحة. الإعداد بيتقري من نفس مكان إعدادات الموقع
   (public_site_config)، فتشغيله أو إطفاؤه بيأثر على الطلب اللي بعده من غير
   نشر جديد. لو القراءة فشلت أو اتأخرت، الموقع بيفضل شغال (fail-open). */

const SUPABASE_URL = 'https://ddemrmelqrelbikhzoxd.supabase.co'
const SUPABASE_KEY = 'sb_publishable_5REeJUkChR3LNUQSyByrEw_cyLGHTMe'

/* قراءة الإعداد مش أكتر من ثانيتين، ومحفوظة في الذاكرة لثانيتين كمان عشان
   الضغط ما يضربش قاعدة البيانات، والتفعيل يبان على الطلب اللي بعده */
const TTL_MS = 2000
const TIMEOUT_MS = 900
let cached = { at: 0, value: null }

async function readConfig() {
  const now = Date.now()
  if (cached.value && now - cached.at < TTL_MS) return cached.value

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS)

  try {
    const response = await fetch(`${SUPABASE_URL}/rest/v1/rpc/public_site_config`, {
      method: 'POST',
      headers: {
        apikey: SUPABASE_KEY,
        Authorization: `Bearer ${SUPABASE_KEY}`,
        'Content-Type': 'application/json',
        'Accept-Profile': 'public',
        'Content-Profile': 'public',
      },
      body: '{}',
      signal: controller.signal,
      cache: 'no-store',
    })

    if (!response.ok) return cached.value
    const value = await response.json()
    cached = { at: Date.now(), value }
    return value
  } catch (error) {
    return cached.value
  } finally {
    clearTimeout(timer)
  }
}

const escapeHtml = (value) =>
  String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')

/* رقم دولي بشكل مقروء: 201021323348 -> +20 102 132 3348 */
function prettyPhone(raw) {
  const digits = String(raw || '').replace(/[^\d]/g, '')
  if (!digits) return ''
  if (digits.startsWith('20') && digits.length === 12) {
    return `+20 ${digits.slice(2, 5)} ${digits.slice(5, 8)} ${digits.slice(8)}`
  }
  if (digits.length === 11 && digits.startsWith('0')) {
    return `${digits.slice(0, 3)} ${digits.slice(3, 6)} ${digits.slice(6)}`
  }
  return `+${digits}`
}

function maintenancePage(config) {
  const contact = config.contact || {}
  const message =
    (config.maintenance && config.maintenance.message) ||
    'الموقع بيتحدّث دلوقتي، وهنرجع نستقبل الحجوزات في أقرب وقت.'

  const whatsapp = String(contact.whatsapp || '').replace(/[^\d]/g, '')
  const phone = String(contact.phone || '').replace(/[^\d]/g, '')

  return `<!doctype html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<meta name="theme-color" content="#002868" />
<meta name="robots" content="noindex" />
<title>الموقع تحت الصيانة | ميدكير</title>
<style>
  :root { color-scheme: light; }
  * { box-sizing: border-box; }
  body {
    margin: 0;
    min-height: 100vh;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 24px;
    background: #f4f7fb;
    color: #1b2b3f;
    font-family: 'Cairo', 'Segoe UI', Tahoma, Arial, sans-serif;
  }
  .card {
    width: 100%;
    max-width: 520px;
    padding: 34px 26px;
    border: 1px solid #e2e8f0;
    border-radius: 20px;
    background: #fff;
    text-align: center;
    box-shadow: 0 20px 50px rgba(0, 29, 74, 0.12);
  }
  .card img { width: 104px; height: auto; }
  h1 { margin: 14px 0 0; font-size: 1.35rem; color: #002868; }
  p { margin: 14px 0 0; font-size: 0.95rem; line-height: 1.75; color: #5f7183; }
  .actions { display: flex; flex-wrap: wrap; gap: 10px; justify-content: center; margin-top: 22px; }
  .actions a {
    display: inline-block;
    padding: 11px 20px;
    border-radius: 12px;
    font-size: 0.9rem;
    font-weight: 700;
    text-decoration: none;
  }
  .wa { background: #0f7d4f; color: #fff; }
  .call { border: 1px solid #dde5ee; color: #1b2b3f; }
  .admin { display: inline-block; margin-top: 18px; font-size: 0.78rem; color: #64778a; text-decoration: underline; }
</style>
</head>
<body>
  <main class="card">
    <img src="/icons/icon-192.png" alt="" aria-hidden="true" />
    <h1>الموقع تحت الصيانة</h1>
    <p>${escapeHtml(message)}</p>
    <div class="actions">
      ${whatsapp ? `<a class="wa" href="https://wa.me/${whatsapp}">كلمنا على واتساب</a>` : ''}
      ${phone ? `<a class="call" href="tel:+${phone}" dir="ltr">${escapeHtml(prettyPhone(phone))}</a>` : ''}
    </div>
    <a class="admin" href="/admin">دخول الإدارة</a>
  </main>
</body>
</html>`
}

async function handler(request) {
  if (request.method !== 'GET' && request.method !== 'HEAD') return next()

  const { pathname } = new URL(request.url)

  /* لوحة الإدارة والـ API والملفات (apk، صور، manifest، service worker) ما
     بيوقفهاش وضع الصيانة */
  if (pathname.startsWith('/admin')) return next()
  if (pathname.startsWith('/api/')) return next()
  if (/\.[a-z0-9]{2,8}$/i.test(pathname)) return next()

  const accept = request.headers.get('accept') || ''
  if (!accept.includes('text/html')) return next()

  const config = await readConfig()
  if (!config || !config.maintenance || !config.maintenance.on) return next()

  return new Response(request.method === 'HEAD' ? null : maintenancePage(config), {
    status: 503,
    headers: {
      'content-type': 'text/html; charset=utf-8',
      'cache-control': 'no-store, max-age=0',
      'retry-after': '3600',
      'x-robots-tag': 'noindex',
    },
  })
}

export default handler
export { handler as middleware }

export const config = {
  matcher: ['/((?!api|assets|icons|audio|images|\\.well-known).*)'],
}
