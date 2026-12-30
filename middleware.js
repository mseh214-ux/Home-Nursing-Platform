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
  const phoneText = escapeHtml(prettyPhone(phone))

  return `<!doctype html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<meta name="theme-color" content="#001d4a" />
<meta name="robots" content="noindex" />
<title>الموقع تحت الصيانة | ميدكير</title>
<style>
  @font-face {
    font-family: 'Cairo';
    font-style: normal;
    font-weight: 400 800;
    font-display: swap;
    src: url('/fonts/cairo-arabic.woff2') format('woff2');
    unicode-range: U+0600-06FF, U+0750-077F, U+08A0-08FF, U+200C-200E, U+2010-2011,
      U+204F, U+2E41, U+FB50-FDFF, U+FE70-FE74, U+FE76-FEFC;
  }
  @font-face {
    font-family: 'Cairo';
    font-style: normal;
    font-weight: 400 800;
    font-display: swap;
    src: url('/fonts/cairo-latin.woff2') format('woff2');
    unicode-range: U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA,
      U+02DC, U+2000-206F, U+2074, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215,
      U+FEFF, U+FFFD;
  }

  :root { color-scheme: dark; }
  *, *::before, *::after { box-sizing: border-box; }
  html, body { margin: 0; padding: 0; background: #001029; }
  body {
    min-height: 100vh;
    min-height: 100dvh;
    display: flex;
    flex-direction: column;
    align-items: center;
    padding: 44px 24px 26px;
    background:
      radial-gradient(820px 430px at 50% -6%, rgba(0, 137, 144, 0.26), transparent 62%),
      radial-gradient(760px 460px at 86% 112%, rgba(0, 40, 104, 0.62), transparent 62%),
      linear-gradient(168deg, #00245c 0%, #001d4a 44%, #001029 100%);
    color: #e7eff8;
    text-align: center;
    font-family: 'Cairo', 'Segoe UI', Tahoma, Arial, sans-serif;
    -webkit-font-smoothing: antialiased;
    -moz-osx-font-smoothing: grayscale;
  }
  .inner {
    display: flex;
    flex-direction: column;
    align-items: center;
    width: 100%;
    max-width: 560px;
    margin: auto;
  }
  .logo {
    display: block;
    width: 208px;
    height: auto;
    margin-bottom: 34px;
    filter: drop-shadow(0 8px 22px rgba(0, 0, 0, 0.28));
  }
  .chip {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    margin-bottom: 22px;
    padding: 7px 14px;
    border: 1px solid rgba(127, 214, 221, 0.26);
    border-radius: 999px;
    background: rgba(0, 137, 144, 0.15);
    color: #9fe1e8;
    font-size: 0.78rem;
    font-weight: 600;
    line-height: 1;
  }
  .chip i {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: #4ec9d4;
    box-shadow: 0 0 0 3px rgba(78, 201, 212, 0.18);
  }
  h1 {
    margin: 0;
    color: #fff;
    font-size: clamp(1.8rem, 3.4vw, 2.5rem);
    font-weight: 700;
    line-height: 1.4;
    letter-spacing: -0.2px;
  }
  .lead {
    max-width: 470px;
    margin: 16px 0 0;
    color: #b6c8dc;
    font-size: 1.02rem;
    line-height: 1.95;
  }
  .actions {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 16px;
    width: 100%;
    margin-top: 32px;
  }
  .btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 10px;
    min-width: 268px;
    padding: 15px 30px;
    border-radius: 14px;
    font-size: 1rem;
    font-weight: 700;
    text-decoration: none;
    transition: transform 0.18s ease, box-shadow 0.18s ease, background 0.18s ease,
      border-color 0.18s ease;
  }
  .btn svg { width: 20px; height: 20px; flex: none; }
  .wa {
    background: linear-gradient(180deg, #009aa4, #00727c);
    box-shadow: 0 12px 26px rgba(0, 114, 124, 0.34), inset 0 1px 0 rgba(255, 255, 255, 0.18);
    color: #fff;
  }
  .wa:hover {
    transform: translateY(-1px);
    box-shadow: 0 16px 34px rgba(0, 114, 124, 0.42), inset 0 1px 0 rgba(255, 255, 255, 0.18);
  }
  .call {
    border: 1px solid rgba(127, 214, 221, 0.4);
    background: rgba(255, 255, 255, 0.045);
    color: #eaf2fa;
  }
  .call:hover {
    transform: translateY(-1px);
    border-color: rgba(127, 214, 221, 0.7);
    background: rgba(127, 214, 221, 0.12);
  }
  .call b { direction: ltr; unicode-bidi: isolate; letter-spacing: 0.4px; }
  .btn:focus-visible, .admin:focus-visible {
    outline: 2px solid #7fd6dd;
    outline-offset: 3px;
    border-radius: 8px;
  }
  .foot {
    display: flex;
    justify-content: center;
    width: 100%;
    max-width: 560px;
    margin-top: 44px;
    padding-top: 18px;
    border-top: 1px solid rgba(255, 255, 255, 0.09);
  }
  .admin {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    color: #7e94ac;
    font-size: 0.8rem;
    text-decoration: none;
    transition: color 0.18s ease;
  }
  .admin:hover { color: #cfdceb; }
  .admin svg { width: 13px; height: 13px; flex: none; }
  @media (min-width: 900px) {
    .logo { width: 240px; margin-bottom: 40px; }
    .chip { margin-bottom: 26px; padding: 8px 16px; font-size: 0.82rem; }
    h1 { font-size: 2.9rem; }
    .lead { max-width: 520px; margin-top: 20px; font-size: 1.1rem; }
    .actions { margin-top: 38px; gap: 18px; }
    .btn { min-width: 290px; padding: 16px 34px; font-size: 1.05rem; }
    .foot { margin-top: 56px; }
  }
  @media (max-width: 480px) {
    body { padding: 32px 22px 22px; }
    .logo { width: 172px; margin-bottom: 26px; }
    .chip { margin-bottom: 18px; }
    h1 { font-size: 1.62rem; }
    .lead { font-size: 0.95rem; line-height: 1.9; }
    .actions { margin-top: 26px; gap: 14px; }
    .btn { width: 100%; max-width: 330px; min-width: 0; }
    .foot { margin-top: 36px; }
  }
  @media (max-height: 620px) {
    body { padding: 18px 20px 14px; }
    .logo { width: 132px; margin-bottom: 14px; }
    .chip { margin-bottom: 14px; padding: 6px 12px; }
    h1 { font-size: 1.5rem; }
    .lead { margin-top: 10px; font-size: 0.92rem; line-height: 1.7; }
    .actions { margin-top: 18px; gap: 10px; }
    .btn { padding: 12px 26px; }
    .foot { margin-top: 18px; padding-top: 12px; }
  }
  @media (prefers-reduced-motion: reduce) {
    .btn, .admin { transition: none; }
  }
</style>
</head>
<body>
  <div class="inner">
    <img class="logo" src="/logo-medcare-light.webp" alt="ميدكير | تمريض منزلي" width="603" height="168" />
    <span class="chip"><i aria-hidden="true"></i>قيد التحديث</span>
    <h1>الموقع تحت الصيانة</h1>
    <p class="lead">${escapeHtml(message)}</p>
    <div class="actions">
      ${whatsapp ? `<a class="btn wa" href="https://wa.me/${whatsapp}"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false"><path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2 22l5.25-1.38c1.45.79 3.08 1.21 4.79 1.21h.01c5.46 0 9.91-4.45 9.91-9.91C21.96 6.45 17.5 2 12.04 2m0 18.15c-1.53 0-3.03-.41-4.34-1.19l-.31-.18-3.22.84.86-3.14-.2-.32a8.2 8.2 0 0 1-1.26-4.36c0-4.54 3.7-8.23 8.24-8.23 2.2 0 4.27.86 5.82 2.41a8.18 8.18 0 0 1 2.41 5.83c0 4.54-3.69 8.24-8.23 8.24m4.52-6.16c-.25-.12-1.47-.72-1.69-.81-.23-.08-.39-.12-.56.13-.16.25-.64.81-.79.97-.14.17-.29.19-.54.06-.25-.12-1.05-.39-1.99-1.23-.74-.66-1.23-1.47-1.38-1.72-.14-.25-.01-.38.11-.51.11-.11.25-.29.37-.43.13-.14.17-.25.25-.41.08-.17.04-.31-.02-.43-.06-.12-.56-1.34-.76-1.84-.2-.48-.4-.42-.56-.43h-.48c-.16 0-.43.06-.66.31-.22.25-.86.85-.86 2.07s.89 2.4 1.01 2.56c.12.17 1.75 2.67 4.23 3.74.59.26 1.05.41 1.41.52.59.19 1.13.16 1.56.1.48-.07 1.47-.6 1.67-1.18.21-.58.21-1.07.14-1.18-.06-.11-.22-.17-.47-.29"/></svg>كلمنا على واتساب</a>` : ''}
      ${phone ? `<a class="btn call" href="tel:+${phone}" aria-label="اتصل على ${phoneText}"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false"><path d="M6.6 10.8c1.2 2.4 3.2 4.4 5.6 5.6l1.9-1.9c.3-.3.7-.4 1-.2 1.1.4 2.3.6 3.5.6.6 0 1 .4 1 1V19c0 .6-.4 1-1 1C10.6 20 4 13.4 4 5.4c0-.6.4-1 1-1h3.1c.6 0 1 .4 1 1 0 1.2.2 2.4.6 3.5.1.4 0 .8-.2 1z"/></svg><b>${phoneText}</b></a>` : ''}
    </div>
  </div>
  <div class="foot">
    <a class="admin" href="/admin"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true" focusable="false"><rect x="4.5" y="10.5" width="15" height="10" rx="2.6"/><path d="M8.2 10.5V8a3.8 3.8 0 0 1 7.6 0v2.5"/></svg>دخول الإدارة</a>
  </div>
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
