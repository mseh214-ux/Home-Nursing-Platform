/* الشاشة الأولى اللي بتتولد مع الـHTML وقت البناء.
   الهدف: الزائر يشوف النافبار والهيرو قبل ما حزمة الجافاسكريبت توصل خالص،
   بدل ما الصفحة تفضل فاضية لحد ما React يشتغل.

   الماركب ده نسخة من اللي بتطلعه المكونات: Navbar.jsx وHero.jsx
   وBookingPage.jsx/Booking.jsx وServicePage.jsx. أي تغيير في النصوص أو
   الكلاسات هناك لازم يتعمل هنا كمان، وtests/first-screen.test.mjs بيمسك
   الفرق لو حصل.

   النصوص عربي بس: الصفحة الافتراضية عربي، ولما اللغة المحفوظة تكون إنجليزي
   الـCSS بيخفي الشاشة دي (html[lang='en'] .boot-screen) فمفيش نص عربي بيلمع
   لحد بيتكلم إنجليزي. */

const GEAR_ICON = `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><g fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="3.1"/><path d="M12 3.3l1.5 2.2 2.6-.7.6 2.7 2.5 1.2-1.2 2.4 1.2 2.4-2.5 1.2-.6 2.7-2.6-.7L12 20.7l-1.5-2.2-2.6.7-.6-2.7L4.8 15.3 6 12.9 4.8 10.5l2.5-1.2.6-2.7 2.6.7L12 3.3z"/></g></svg>`

const BELL_ICON = `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 3.2a5.6 5.6 0 0 0-5.6 5.6v3.1L4.7 15.4h14.6l-1.7-3.5V8.8A5.6 5.6 0 0 0 12 3.2z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M9.6 18.2a2.5 2.5 0 0 0 4.8 0" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>`

const USER_ICON = `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm0 2c-4.42 0-8 2.24-8 5v1h16v-1c0-2.76-3.58-5-8-5z" fill="currentColor"/></svg>`

const CHEVRON_ICON = `<span class="nav-chevron" aria-hidden="true"><svg viewBox="0 0 24 24" focusable="false"><path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/></svg></span>`

/* نفس ترتيب النافبار في Navbar.jsx */
function navbar({ logoDark, logoLight }) {
  return `<header class="navbar">
  <a href="/#home" class="logo" aria-label="Medcare Home Healthcare - الرئيسية">
    <img class="boot-logo-dark" src="${logoDark}" alt="Medcare Home Healthcare - تمريض منزلي" width="603" height="168" />
    <img class="boot-logo-light" src="${logoLight}" alt="Medcare Home Healthcare - تمريض منزلي" width="603" height="168" />
  </a>
  <button type="button" class="menu-toggle" aria-label="فتح القائمة" aria-expanded="false">☰</button>
  <nav class="nav-links">
    <a href="/#home">الرئيسية</a>
    <a href="/#services">خدماتنا</a>
    <a href="/#about">من نحن</a>
    <a href="/#contact">تواصل معنا</a>
    <a href="/rights">حقوق وواجبات المريض</a>
    <a href="/support">الشكاوى والدعم</a>
    <div class="nav-settings"><a href="/settings" class="nav-settings-toggle"><span class="nav-setting-icon">${GEAR_ICON}</span><span class="nav-setting-text">الإعدادات</span></a></div>
  </nav>
  <div class="nav-actions">
    <div class="notif"><button type="button" class="notif-btn" aria-label="الإشعارات" aria-expanded="false">${BELL_ICON}</button></div>
    <a href="/booking" class="nav-button">احجز الآن</a>
    <a href="/login" class="nav-call">${USER_ICON}<span>تسجيل الدخول</span></a>
  </div>
</header>`
}

/* نفس ماركب Hero.jsx */
function hero({ mark }) {
  return `<main>
  <section class="hero" id="home">
    <div class="hero-content">
      <span class="hero-tag">✚ رعايتك الصحية تبدأ من منزلك</span>
      <h1>صحتك وراحة بالك<span>أولويتنا دائمًا</span></h1>
      <p>نوفر لك خدمات تمريضية منزلية متكاملة على أيدي متخصصين، مع الاهتمام براحتك وسلامتك وتقديم الرعاية التي تستحقها أنت وأسرتك.</p>
      <div class="hero-buttons">
        <a href="/booking" class="main-button">احجز خدمتك الآن<span> ← </span></a>
        <a href="#services" class="secondary-button">اكتشف خدماتنا</a>
      </div>
      <div class="hero-features">
        <div class="hero-feature"><span>✓</span>رعاية منزلية</div>
        <div class="hero-feature"><span>✓</span>اهتمام بالمريض</div>
        <div class="hero-feature"><span>✓</span>خدمات تمريضية</div>
      </div>
    </div>
    <div class="hero-visual">
      <div class="hero-illustration">
        <span class="hero-ring hero-ring-1"></span>
        <span class="hero-ring hero-ring-2"></span>
        <img class="hero-mark" src="${mark}" alt="Medcare" width="199" height="226" />
        <div class="hero-float hero-float-a">
          <span class="hero-float-icon hero-float-icon--heart">♥</span>
          <div><strong>رعاية باهتمام</strong><small>في راحة بيتك</small></div>
        </div>
        <div class="hero-float hero-float-b">
          <span class="hero-float-icon hero-float-icon--check">✓</span>
          <div><strong>خدمة تمريض</strong><small>لحد باب البيت</small></div>
        </div>
      </div>
    </div>
  </section>
</main>`
}

function crumbs(parts) {
  return `<nav class="service-crumbs" aria-label="مسار الصفحة">${parts.join('')}</nav>`
}

const crumb = (href, text) => `<a href="${href}">${text}</a><span aria-hidden="true">/</span>`

/* نفس ماركب BookingPage.jsx + أول عمود من Booking.jsx */
function bookingPage({ logo }) {
  return `<main>
  <h1 class="visually-hidden">احجز خدمتك التمريضية</h1>
  <div class="booking-page-top">
    <div class="service-page-wrap">
      ${crumbs([crumb('/', 'الرئيسية'), crumb('/#services', 'خدماتنا'), '<span>احجز الآن</span>'])}
    </div>
  </div>
  <section class="booking section" id="booking">
    <div class="section-title">
      <span>احجز الآن</span>
      <h2>اطلب خدمتك التمريضية</h2>
      <p>املأ بياناتك وسنتواصل معك لتأكيد تفاصيل الخدمة</p>
    </div>
    <div class="booking-container">
      <div class="booking-info">
        <img class="booking-info-logo" src="${logo}" alt="Medcare Home Healthcare" width="345" height="320" />
        <h3>نحن هنا لمساعدتك</h3>
        <p>احصل على الرعاية التمريضية التي تحتاجها داخل منزلك. أرسل طلبك وسنتواصل معك لمناقشة التفاصيل وتأكيد الموعد.</p>
        <div class="booking-info-item"><span>✓</span>سهولة طلب الخدمة</div>
        <div class="booking-info-item"><span>✓</span>تحديد الموعد المناسب</div>
        <div class="booking-info-item"><span>✓</span>تأكيد تفاصيل الطلب</div>
      </div>
    </div>
  </section>
</main>`
}

/* نفس ماركب ServicePage.jsx من أول الصفحة لحد العنوان والوصف */
function servicePage({ service }) {
  const title = service.title
  const desc = service.desc || ''
  return `<main>
  <section class="service-page section">
    <div class="service-page-wrap">
      ${crumbs([crumb('/', 'الرئيسية'), crumb('/#services', 'خدماتنا'), `<span>${title}</span>`])}
      <header class="service-page-head">
        <span class="service-page-icon" aria-hidden="true">${service.icon || '🩺'}</span>
        <h1>${title}</h1>
        ${desc ? `<p class="service-page-desc">${desc}</p>` : ''}
      </header>
    </div>
  </section>
</main>`
}

/* هيكل خفيف لأي صفحة تانية: النافبار + بلوكات، عشان ما تبدأش بيضا */
function pageSkeleton() {
  return `<main class="boot-skeleton" aria-hidden="true">
  <div class="boot-bar boot-bar--title"></div>
  <div class="boot-bar"></div>
  <div class="boot-bar boot-bar--short"></div>
  <div class="boot-card"></div>
  <div class="boot-card"></div>
</main>`
}

/* body الماركب اللي بيتحط جوه #boot */
export function firstScreenHtml(kind, assets, service) {
  let inner
  if (kind === 'home') inner = navbar(assets) + hero(assets)
  else if (kind === 'booking') inner = navbar(assets) + bookingPage(assets)
  else if (kind === 'service') inner = navbar(assets) + servicePage({ service })
  else if (kind === 'page') inner = navbar(assets) + pageSkeleton()
  else return ''

  return `<div class="app boot-screen" dir="rtl" lang="ar">
${inner}
</div>`
}
