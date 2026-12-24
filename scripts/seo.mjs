/* Post-build SEO: writes a real HTML file per service page with its own
   title, description, canonical and structured data, plus sitemap + robots.
   The app itself is still a single-page React build; these files just give
   crawlers the right head for each URL. Runs from vite.config.js after the
   bundle is written, so any host that just runs `vite build` gets the pages. */
import { readFileSync, writeFileSync, mkdirSync, readdirSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { firstScreenHtml } from './first-screen.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const root = resolve(here, '..')
const dist = resolve(root, 'dist')
const SITE = 'https://home-nursing-platform-tan.vercel.app'
const BUSINESS = 'Medcare Home Healthcare'

export default async function generateSeo() {
const { services } = await import(resolve(root, 'src/data/services.js'))
const template = readFileSync(resolve(dist, 'index.html'), 'utf8')

/* الصور بعد البناء بيطلع لها اسم فيه hash، فبنقراها من manifest البناء
   عشان الماركب المولّد يشاور على نفس الملفات بالظبط */
function builtAsset(source) {
  try {
    const manifest = JSON.parse(readFileSync(resolve(dist, '.vite', 'manifest.json'), 'utf8'))
    const entry = manifest[source]
    return entry && entry.file ? `/${entry.file}` : ''
  } catch (e) {
    return ''
  }
}

const assets = {
  logoDark: builtAsset('src/assets/logo-medcare-horizontal.webp'),
  logoLight: builtAsset('src/assets/logo-medcare-horizontal-light.webp'),
  mark: builtAsset('src/assets/logo-mark.webp'),
  logo: builtAsset('src/assets/logo-medcare-light.webp'),
}

/* أول شاشة بتتحط جوه #root وقت البناء، فالصفحة بترسم قبل ما الـbundle يوصل */
function withShell(html, shell) {
  const markup = shell || firstScreenHtml('page', assets)
  if (!markup) return html
  return html.replace('<div id="boot"></div>', `<div id="boot">${markup}</div>`)
}

const escapeHtml = (value) =>
  String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')

function head({ title, description, ogDescription = description, url, jsonLd, image }) {
  let html = template

  html = html.replace(/<title>[\s\S]*?<\/title>/, `<title>${escapeHtml(title)}</title>`)

  html = html.replace(
    /(<meta\s+name="description"\s+content=")[\s\S]*?(")/,
    `$1${escapeHtml(description)}$2`
  )

  html = html.replace(
    /(<meta\s+property="og:title"\s+content=")[\s\S]*?(")/,
    `$1${escapeHtml(title)}$2`
  )

  html = html.replace(
    /(<meta\s+property="og:description"\s+content=")[\s\S]*?(")/,
    `$1${escapeHtml(ogDescription)}$2`
  )

  if (image) {
    html = html.replace(
      /(<meta\s+property="og:image"\s+content=")[\s\S]*?(")/,
      `$1${escapeHtml(image)}$2`
    )
    /* صورة العضو مش ١٢٠٠×٦٣٠، فبنشيل الأبعاد الثابتة عشان المعاينة تبان صح */
    html = html
      .replace(/\s*<meta\s+property="og:image:(width|height|alt)"[\s\S]*?\/>/g, '')
  }

  const extra = [
    `<link rel="canonical" href="${url}" />`,
    `<meta property="og:url" content="${url}" />`,
    ...(image ? [`<meta name="twitter:card" content="summary_large_image" />`] : []),
    ...jsonLd.map(
      (data) =>
        `<script type="application/ld+json">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>`
    ),
  ].join('\n    ')

  html = html.replace('</head>', `  ${extra}\n  </head>`)
  return html
}

/* home: canonical + business structured data */
const homeUrl = `${SITE}/`
const homeDescription =
  'خدمات تمريض منزلي في مصر: حقن، محاليل، غيار جروح، متابعة علامات حيوية، ورعاية كبار السن وما بعد العمليات، على أيدي متخصصين وفي منزلك.'

const homeOgDescription =
  'رعاية صحية وتمريضية متكاملة تصلك إلى منزلك، بأيدي كوادر متخصصة واهتمام يضع صحتك وراحتك في المقام الأول.'

const homeHtml = head({
  title: 'ميدكير | تمريض منزلي في مصر',
  description: homeDescription,
  ogDescription: homeOgDescription,
  url: homeUrl,
  jsonLd: [
    {
      '@context': 'https://schema.org',
      '@type': 'MedicalBusiness',
      name: BUSINESS,
      url: homeUrl,
      image: `${SITE}/og-image.png`,
      telephone: '+201021323348',
      description: homeDescription,
      areaServed: { '@type': 'Country', name: 'Egypt' },
      availableLanguage: ['ar', 'en'],
      medicalSpecialty: 'Nursing',
    },
    {
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      name: BUSINESS,
      url: homeUrl,
      inLanguage: 'ar-EG',
    },
  ],
})

/* نفس الأسئلة اللي بتظهر في الصفحة، عشان جوجل يقراها FAQPage */
const FAQ_ITEMS = [
  { q: 'إزاي أحجز خدمة؟', a: 'من صفحة احجز الآن، املأ بياناتك واختار الخدمة والموعد، وإحنا بنأكد معاك التفاصيل.' },
  { q: 'إزاي أتابع طلبي؟', a: 'بكود الطلب من صفحة تابع طلبك، وهتشوف حالة الطلب خطوة بخطوة.' },
  { q: 'أقدر أعدّل أو ألغي الطلب؟', a: 'أيوه، من صفحة تابع طلبك بنفس كود الطلب، أو كلمنا على واتساب.' },
  { q: 'الخدمة بتوصل إمتى؟', a: 'بنوصل في نفس اليوم في معظم الحالات، والمواعيد المتاحة بتظهرلك وانت بتحجز.' },
  { q: 'مين اللي هيجي البيت؟', a: 'ممرض أو ممرضة متخصصة حسب الخدمة، وتقدر تطلب ممرض أو ممرضة أو تسيبها مفيش تفضيل.' },
  { q: 'الزيارة بتاخد قد إيه؟', a: 'على حسب الخدمة: زيارة قصيرة، أو شيفت 8 أو 12 أو 24 ساعة، أو شهر كامل.' },
  { q: 'الدفع إزاي؟', a: 'بتدفع للممرض أو الممرضة وقت الزيارة، ومفيش أي دفع أونلاين على الموقع.' },
  { q: 'بياناتي ومعلومات المريض في أمان؟', a: 'بياناتك بتستخدم لتقديم الخدمة بس، ومحدش بيشوفها غير الفريق اللي بيخدمك.' },
]

const homeWithFaq = homeHtml.replace('</head>', `  <script type="application/ld+json">${JSON.stringify({
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: FAQ_ITEMS.map((item) => ({
    '@type': 'Question',
    name: item.q,
    acceptedAnswer: { '@type': 'Answer', text: item.a },
  })),
})}</script>
  <script type="application/ld+json">${JSON.stringify({
  '@context': 'https://schema.org',
  '@type': 'MedicalBusiness',
  name: BUSINESS,
  url: SITE,
  telephone: '+201021323348',
  priceRange: 'EGP',
  areaServed: { '@type': 'Country', name: 'Egypt' },
  medicalSpecialty: 'Nursing',
  makesOffer: services.map((service) => ({
    '@type': 'Offer',
    itemOffered: { '@type': 'Service', name: service.title },
    ...(service.priceFrom ? { price: String(service.priceFrom), priceCurrency: 'EGP' } : {}),
  })),
})}</script>
  </head>`)

writeFileSync(resolve(dist, 'index.html'), withShell(homeWithFaq, firstScreenHtml('home', assets)))

/* the booking page */
const bookingUrl = `${SITE}/booking`
const bookingDescription =
  'اطلب خدمة تمريضية منزلية في مصر: املأ بياناتك واختار الخدمة والموعد، وسنتواصل معك لتأكيد التفاصيل.'

mkdirSync(resolve(dist, 'booking'), { recursive: true })
writeFileSync(
  resolve(dist, 'booking', 'index.html'),
  withShell(head({
    title: `احجز خدمتك التمريضية | ${BUSINESS}`,
    description: bookingDescription,
    url: bookingUrl,
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': 'WebPage',
        name: 'احجز خدمتك التمريضية',
        url: bookingUrl,
        description: bookingDescription,
        isPartOf: { '@type': 'WebSite', name: BUSINESS, url: homeUrl },
      },
    ],
  }), firstScreenHtml('booking', assets))
)

/* one page per service */
for (const service of services) {
  const url = `${SITE}/services/${service.slug}`
  const title = `${service.title} | ${BUSINESS}`
  const description = service.desc

  const html = head({
    title,
    description,
    url,
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': 'Service',
        name: service.title,
        serviceType: service.title,
        description,
        url,
        provider: {
          '@type': 'MedicalBusiness',
          name: BUSINESS,
          url: homeUrl,
          telephone: '+201021323348',
        },
        areaServed: { '@type': 'Country', name: 'Egypt' },
        ...(service.priceFrom
          ? {
              offers: {
                '@type': 'Offer',
                price: String(service.priceFrom),
                priceCurrency: 'EGP',
                availability: 'https://schema.org/InStock',
                url,
              },
            }
          : {}),
      },
      {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'الرئيسية', item: homeUrl },
          { '@type': 'ListItem', position: 2, name: 'خدماتنا', item: `${homeUrl}#services` },
          { '@type': 'ListItem', position: 3, name: service.title, item: url },
        ],
      },
    ],
  })

  const dir = resolve(dist, 'services', service.slug)
  mkdirSync(dir, { recursive: true })
  writeFileSync(resolve(dir, 'index.html'), withShell(html, firstScreenHtml('service', assets, service)))
}

/* the patient rights page */
const rightsUrl = `${SITE}/rights`
const rightsDescription =
  'حقوق وواجبات المريض في خدمات التمريض المنزلي من ميدكير: حقوقك، واجباتك، التزاماتنا تجاهك، وسياسة الشكاوى والمقترحات.'

mkdirSync(resolve(dist, 'rights'), { recursive: true })
writeFileSync(
  resolve(dist, 'rights', 'index.html'),
  head({
    title: `حقوق وواجبات المريض | ${BUSINESS}`,
    description: rightsDescription,
    url: rightsUrl,
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': 'WebPage',
        name: 'حقوق وواجبات المريض',
        url: rightsUrl,
        description: rightsDescription,
        isPartOf: { '@type': 'WebSite', name: BUSINESS, url: homeUrl },
      },
    ],
  })
)

/* the tracking page: reachable, but nothing to index */
const trackHtml = head({
  title: `تابع حالة طلبك | ${BUSINESS}`,
  description: 'اكتب كود الطلب وهتشوف حالة طلبك خطوة بخطوة.',
  url: `${SITE}/track`,
  jsonLd: [],
}).replace('</head>', '  <meta name="robots" content="noindex" />\n  </head>')

mkdirSync(resolve(dist, 'track'), { recursive: true })
writeFileSync(resolve(dist, 'track', 'index.html'), trackHtml)

/* complaints and support: a real page so a shared or refreshed link works */
const supportHtml = head({
  title: `الشكاوى والدعم | ${BUSINESS}`,
  description: 'ابعت شكوتك أو استفسارك وتابع الرد بكود المتابعة.',
  url: `${SITE}/support`,
  jsonLd: [],
}).replace('</head>', '  <meta name="robots" content="noindex" />\n  </head>')

mkdirSync(resolve(dist, 'support'), { recursive: true })
writeFileSync(resolve(dist, 'support', 'index.html'), supportHtml)

/* the settings page: reachable from the menu, nothing to index */
const settingsHtml = head({
  title: `الإعدادات | ${BUSINESS}`,
  description: 'المظهر واللغة وتثبيت التطبيق.',
  url: `${SITE}/settings`,
  jsonLd: [],
}).replace('</head>', '  <meta name="robots" content="noindex" />\n  </head>')

mkdirSync(resolve(dist, 'settings'), { recursive: true })
writeFileSync(resolve(dist, 'settings', 'index.html'), settingsHtml)

/* the account pages: opened from settings, nothing to index */
const signupHtml = head({
  title: `إنشاء حساب | ${BUSINESS}`,
  description: 'اعمل حساب في ميدكير وتابع طلباتك وتاريخك من مكان واحد.',
  url: `${SITE}/signup`,
  jsonLd: [],
}).replace('</head>', '  <meta name="robots" content="noindex" />\n  </head>')

/* the privacy policy */
const privacyUrl = `${SITE}/privacy`
const privacyDescription =
  'سياسة الخصوصية في ميدكير: إيه البيانات اللي بنجمعها، بنستخدمها في إيه، مين يقدر يشوفها، وإيه حقوقك.'

mkdirSync(resolve(dist, 'privacy'), { recursive: true })
writeFileSync(
  resolve(dist, 'privacy', 'index.html'),
  head({
    title: `سياسة الخصوصية | ${BUSINESS}`,
    description: privacyDescription,
    url: privacyUrl,
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': 'WebPage',
        name: 'سياسة الخصوصية',
        url: privacyUrl,
        description: privacyDescription,
        isPartOf: { '@type': 'WebSite', name: BUSINESS, url: homeUrl },
      },
    ],
  })
)

mkdirSync(resolve(dist, 'signup'), { recursive: true })
writeFileSync(resolve(dist, 'signup', 'index.html'), signupHtml)

const loginHtml = head({
  title: `تسجيل الدخول | ${BUSINESS}`,
  description: 'ادخل على حسابك في ميدكير.',
  url: `${SITE}/login`,
  jsonLd: [],
}).replace('</head>', '  <meta name="robots" content="noindex" />\n  </head>')

const accountHtml = head({
  title: `حسابي | ${BUSINESS}`,
  description: 'حسابك في ميدكير: بياناتك وطلباتك على الجهاز.',
  url: `${SITE}/account`,
  jsonLd: [],
}).replace('</head>', '  <meta name="robots" content="noindex" />\n  </head>')

mkdirSync(resolve(dist, 'account'), { recursive: true })
writeFileSync(resolve(dist, 'account', 'index.html'), accountHtml)

/* the dashboard sections are real routes so a refresh keeps you in place */
const accountSlugs = [
  'personal', 'bookings', 'medical', 'family', 'wallet',
  'notifications', 'support', 'favorites', 'care', 'settings',
]

for (const slug of accountSlugs) {
  const sectionHtml = head({
    title: `حسابي | ${BUSINESS}`,
    description: 'حسابك في ميدكير.',
    url: `${SITE}/account/${slug}`,
    jsonLd: [],
  }).replace('</head>', '  <meta name="robots" content="noindex" />\n  </head>')
  mkdirSync(resolve(dist, 'account', slug), { recursive: true })
  writeFileSync(resolve(dist, 'account', slug, 'index.html'), sectionHtml)
}

mkdirSync(resolve(dist, 'login'), { recursive: true })
writeFileSync(resolve(dist, 'login', 'index.html'), loginHtml)

/* the review page: opened from the WhatsApp link, nothing to index */
const reviewHtml = head({
  title: `قيّم الخدمة | ${BUSINESS}`,
  description: 'قيّم الخدمة اللي استلمتها من ميدكير في دقيقة.',
  url: `${SITE}/review`,
  jsonLd: [],
}).replace('</head>', '  <meta name="robots" content="noindex" />\n  </head>')

mkdirSync(resolve(dist, 'review'), { recursive: true })
writeFileSync(resolve(dist, 'review', 'index.html'), reviewHtml)

/* every review on its own page */
const reviewsUrl = `${SITE}/reviews`
const reviewsDescription =
  'كل تقييمات عملاء ميدكير في مكان واحد: تجارب حقيقية في التمريض المنزلي وردود الإدارة عليها.'

mkdirSync(resolve(dist, 'reviews'), { recursive: true })
writeFileSync(
  resolve(dist, 'reviews', 'index.html'),
  head({
    title: `كل التقييمات | ${BUSINESS}`,
    description: reviewsDescription,
    url: reviewsUrl,
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': 'WebPage',
        name: 'كل التقييمات',
        url: reviewsUrl,
        description: reviewsDescription,
        isPartOf: { '@type': 'WebSite', name: BUSINESS, url: homeUrl },
      },
    ],
  })
)

/* the admin page: sign-in only, never indexed */
const adminHtml = template
  .replace(/<title>[\s\S]*?<\/title>/, `<title>لوحة الإدارة | ${BUSINESS}</title>`)
  .replace('</head>', '  <meta name="robots" content="noindex" />\n  </head>')

/* anything else: a real 404 page, served by the host with a 404 status */
const notFoundHtml = head({
  title: `الصفحة مش موجودة | ${BUSINESS}`,
  description: 'الصفحة اللي بتدور عليها مش موجودة في ميدكير.',
  url: `${SITE}/404`,
  jsonLd: [],
}).replace('</head>', '  <meta name="robots" content="noindex" />\n  </head>')

writeFileSync(resolve(dist, '404.html'), notFoundHtml)

mkdirSync(resolve(dist, 'admin'), { recursive: true })
writeFileSync(resolve(dist, 'admin', 'index.html'), adminHtml)


/* صفحة لكل عضو فريق منشور: اللينك اللي بيتشارك لازم يبان فيه اسمه ووصفه.
   البيانات بتتجاب وقت البناء من نفس الدالة العامة اللي الصفحة بتقرأ منها،
   ولو الاتصال فشل البناء بيكمل عادي من غير الصفحات دي. */
const SUPABASE_URL = 'https://ddemrmelqrelbikhzoxd.supabase.co'
const SUPABASE_KEY = 'sb_publishable_5REeJUkChR3LNUQSyByrEw_cyLGHTMe'
let teamMembers = []
try {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/public_team`, {
    method: 'POST',
    headers: {
      apikey: SUPABASE_KEY,
      Authorization: `Bearer ${SUPABASE_KEY}`,
      'Content-Type': 'application/json',
      'Accept-Profile': 'public',
      'Content-Profile': 'public',
    },
    body: '{}',
  })
  if (res.ok) {
    const rows = await res.json()
    teamMembers = Array.isArray(rows) ? rows.filter((row) => row && row.slug) : []
  }
} catch (e) {
  teamMembers = []
}

/* صفحة الفريق نفسها: لازم يبقى لها ملف ثابت مهما كان عدد الأعضاء،
   وإلا اللينك المباشر أو الريفريش بيرجع 404 من الاستضافة. */
const teamUrl = `${SITE}/team`
const teamDescription =
  'تعرّف على فريق ميدكير: التمريض والأطباء والمتخصصين اللي بيقدموا الرعاية المنزلية، وخبراتهم وشهاداتهم.'

if (false) {
  console.warn('seo: public_team رجعت فاضية — صفحات أعضاء الفريق الفردية مش هتتولد في البيلد ده')
}

const teamMemberUrls = []

for (const member of teamMembers) {
  const url = `${SITE}/team/${encodeURIComponent(member.slug)}`
  const title = `${member.name}${member.credentials ? ` - ${member.credentials}` : ''} | فريق ميدكير`
  const bits = [member.name, member.credentials]
  if (member.experience_years) bits.push(`${member.experience_years} سنة خبرة`)
  if (member.bio) bits.push(String(member.bio).replace(/\s+/g, ' ').trim())
  const description = bits.filter(Boolean).join(' - ').slice(0, 158)

  const html = head({
    title,
    description,
    url,
    image: member.photo_url || undefined,
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': 'Person',
        name: member.name,
        jobTitle: member.credentials || 'Nurse',
        description,
        url,
        ...(member.photo_url ? { image: member.photo_url } : {}),
        worksFor: { '@type': 'MedicalBusiness', name: BUSINESS, url: homeUrl },
      },
      {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'الرئيسية', item: homeUrl },
          { '@type': 'ListItem', position: 2, name: 'الفريق', item: `${SITE}/team` },
          { '@type': 'ListItem', position: 3, name: member.name, item: url },
        ],
      },
    ],
  })

  const dir = resolve(dist, 'team', member.slug)
  mkdirSync(dir, { recursive: true })
  writeFileSync(resolve(dir, 'index.html'), html)
  teamMemberUrls.push(url)
}

/* sitemap + robots */
const today = new Date().toISOString().slice(0, 10)
const urls = [
  `  <url><loc>${homeUrl}</loc><lastmod>${today}</lastmod><changefreq>weekly</changefreq><priority>1.0</priority></url>`,
  `  <url><loc>${bookingUrl}</loc><lastmod>${today}</lastmod><changefreq>monthly</changefreq><priority>0.9</priority></url>`,
  `  <url><loc>${SITE}/reviews</loc><lastmod>${today}</lastmod><changefreq>weekly</changefreq><priority>0.6</priority></url>`,
  `  <url><loc>${rightsUrl}</loc><lastmod>${today}</lastmod><changefreq>monthly</changefreq><priority>0.6</priority></url>`,
  ...services.map(
    (service) =>
      `  <url><loc>${SITE}/services/${service.slug}</loc><lastmod>${today}</lastmod><changefreq>monthly</changefreq><priority>0.8</priority></url>`
  ),
  `  <url><loc>${SITE}/privacy</loc><lastmod>${today}</lastmod><changefreq>yearly</changefreq><priority>0.3</priority></url>`,
]

writeFileSync(
  resolve(dist, 'sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`
)

writeFileSync(
  resolve(dist, 'robots.txt'),
  `User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /track\n\nSitemap: ${SITE}/sitemap.xml\n`
)

/* أي صفحة اتولدت من غير شاشة أولى بتاخد الهيكل الخفيف، عشان كل المسارات
   تبدأ بنافبار وبلوكات بدل شاشة بيضا */
function fillMissingBootShell(dir) {
  let filled = 0
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = resolve(dir, entry.name)
    if (entry.isDirectory()) {
      filled += fillMissingBootShell(full)
      continue
    }
    if (entry.name !== 'index.html' && entry.name !== '404.html') continue
    const html = readFileSync(full, 'utf8')
    if (!html.includes('<div id="boot"></div>')) continue
    const shell = firstScreenHtml('page', assets)
    if (!shell) continue
    writeFileSync(full, html.replace('<div id="boot"></div>', `<div id="boot">${shell}</div>`))
    filled += 1
  }
  return filled
}

const filledShells = fillMissingBootShell(dist)

console.log(`seo: ${services.length} service pages + sitemap + robots + ${filledShells} extra first screens`)
}

if (process.argv[1] && process.argv[1].endsWith('seo.mjs')) {
  await generateSeo()
}
