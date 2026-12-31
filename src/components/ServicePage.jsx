import { useEffect, useState } from 'react'
import { useServices, getServices } from '../data/catalog'
import { useLang } from '../i18n'
import Navbar from './Navbar'
import Footer from './Footer'
import BottomBar from './BottomBar'
import ChatBot from './ChatBot'
import { toast } from '../lib/toast'
import DocUpload from './DocUpload'
import Accordion from './Accordion'
import { getSiteConfig, useServiceAvailability, waNumber } from '../lib/siteSettings'
import PageHeader from './PageHeader'

function ServicePage({ slug }) {
  const services = useServices()
  const { t, lang } = useLang()
  const isSoonService = useServiceAvailability()
  const ar = lang === 'ar'

  const service = services.find((item) => item.slug === slug)
  const pick = (obj) => (obj ? (ar ? obj.ar : obj.en) : '')

  /* لو الحقول فاضية بنحط محتوى افتراضي معقول بدل قسم فاضي */
  const DEFAULT_NEEDS = ar
    ? ['روشتة الطبيب أو تقرير الحالة', 'مكان مريح للزيارة', 'رقم للتواصل في حالة الطوارئ']
    : ['The doctor prescription or a case report', 'A comfortable place for the visit', 'A contact number for emergencies']

  const DEFAULT_FAQ = ar
    ? [
        { q: 'إزاي أحجز الخدمة؟', a: 'من صفحة الحجز أو على واتساب، وبنأكد الموعد والسعر قبل الزيارة.' },
        { q: 'السعر ثابت؟', a: 'السعر بيبدأ من الرقم المعروض، والمواصلات حسب المنطقة، وبنأكد السعر النهائي قبل الزيارة.' },
        { q: 'أقدر أغيّر الموعد؟', a: 'أيوه، كلّمنا قبل الموعد بـ48 ساعة على الأقل ونظبطه.' },
      ]
    : [
        { q: 'How do I book?', a: 'From the booking page or on WhatsApp, and we confirm the time and price before the visit.' },
        { q: 'Is the price final?', a: 'The price starts from the figure shown; transport depends on the area and we confirm the final price before the visit.' },
        { q: 'Can I change the time?', a: 'Yes, tell us at least 48 hours before the visit and we will reschedule.' },
      ]

  /* المدة المختارة: بتيجي من أسعار الخدمة في الإدارة (service_prices)، والسعر
     بيتغير معاها على طول */
  const [pickedDuration, setPickedDuration] = useState(null)

  /* the files stay in the session so the booking form keeps them */
  const [docs, setDocs] = useState(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem('medcare-pick-docs') || '[]')
      return Array.isArray(saved) ? saved : []
    } catch (e) {
      return []
    }
  })

  useEffect(() => {
    try {
      if (docs.length) sessionStorage.setItem('medcare-pick-docs', JSON.stringify(docs))
      else sessionStorage.removeItem('medcare-pick-docs')
    } catch (e) {
      /* storage blocked, the files still ride along in this tab */
    }
  }, [docs])

  useEffect(() => {
    if (!service) return
    document.title = `${ar ? t(service.title) : service.titleEn || t(service.title)} | ${t('ميدكير')}`
    const desc = (ar ? service.desc : service.descEn || service.desc) || ''
    let tag = document.querySelector('meta[name="description"]')
    if (!tag) {
      tag = document.createElement('meta')
      tag.setAttribute('name', 'description')
      document.head.appendChild(tag)
    }
    tag.setAttribute('content', String(desc).slice(0, 160))
  }, [service, ar])

  if (!service) {
    return (
      <div className="app" dir={ar ? 'rtl' : 'ltr'} lang={lang}>
        <Navbar />
        <section className="service-page section">
          <div className="service-page-wrap">
            <h1>{ar ? 'الصفحة مش موجودة' : 'Page not found'}</h1>
            <p>
              {ar
                ? 'الخدمة اللي بتدور عليها مش موجودة. تقدر تشوف كل الخدمات من الصفحة الرئيسية.'
                : 'The service you are looking for is not here. You can see all services on the home page.'}
            </p>
            <a className="service-page-cta" href="/">
              {ar ? 'الرجوع للرئيسية' : 'Back to home'}
            </a>
          </div>
        </section>
        <Footer />
        <BottomBar />
        <ChatBot />
      </div>
    )
  }

  const title = ar ? t(service.title) : service.titleEn || t(service.title)
  const others = services.filter((item) => item.id !== service.id)

  /* أسعار الخدمة بتيجي من قسم «الأسعار» في الإدارة بس (service_prices).
     مفيش أي سعر مكتوب في الكود. */
  const priceRows = Array.isArray(service.prices) ? service.prices : []
  const activeRow = priceRows.find((row) => row.duration === pickedDuration) || priceRows[0] || null
  const activePrice = activeRow ? activeRow.price : null
  const minPrice = priceRows.length ? Math.min(...priceRows.map((row) => row.price)) : null

  const book = () => {
    try {
      sessionStorage.setItem('medcare-pick-service', String(service.id))
      if (activeRow) {
        sessionStorage.setItem('medcare-pick-shift', activeRow.duration)
      } else {
        sessionStorage.removeItem('medcare-pick-shift')
      }
    } catch (e) {
      /* storage blocked: الـquery params تحت هي اللي بتنقل الاختيار */
    }

    /* الاختيار بيمشي مع اللينك نفسه، فيشتغل مع الريفريش والرجوع والـdeep link */
    const params = new URLSearchParams()
    if (service.slug) params.set('service', service.slug)
    if (activeRow) params.set('duration', activeRow.duration)
    const query = params.toString()
    window.location.href = query ? `/booking?${query}` : '/booking'
  }

  const askOnWhatsApp = `https://wa.me/${waNumber(getSiteConfig())}?text=${encodeURIComponent(
    ar
      ? `مرحبًا، عايز أعرف تفاصيل وسعر خدمة: ${title}${activeRow ? ` (${activeRow.duration})` : ''}`
      : `Hello, I would like the details and price for: ${title}${activeRow ? ` (${activeRow.duration})` : ''}`,
  )}`

  return (
    <div className="app" dir={ar ? 'rtl' : 'ltr'} lang={lang}>
      <Navbar />
      <PageHeader title={ar ? 'خدماتنا' : 'Our services'} />
      <main>

      <section className="service-page section">
        <div className="service-page-wrap">
          <nav className="service-crumbs" aria-label={ar ? 'مسار الصفحة' : 'Breadcrumb'}>
            <a href="/">{ar ? 'الرئيسية' : 'Home'}</a>
            <span aria-hidden="true">/</span>
            <a href="/#services">{ar ? 'خدماتنا' : 'Services'}</a>
            <span aria-hidden="true">/</span>
            <span>{title}</span>
          </nav>

          <header className="service-page-head">
            <span className="service-page-icon" aria-hidden="true">{service.icon || '🩺'}</span>
            <h1>{title}</h1>
            {(ar ? service.desc : service.descEn || service.desc) && (
              <p className="service-page-desc">
                {ar ? t(service.desc) : service.descEn || t(service.desc)}
              </p>
            )}

          </header>

          <div className="service-page-grid">
            <div className="service-page-card service-page-card--needs">
              <span className="service-page-label">{ar ? 'اللي محتاجينه منك' : 'What we need from you'}</span>
              <ul>
                {(pick(service.requirements) || []).length
                  ? pick(service.requirements).map((item, i) => <li key={i}>{item}</li>)
                  : DEFAULT_NEEDS.map((item, i) => <li key={i}>{item}</li>)}
              </ul>

              <DocUpload ar={ar} docs={docs} setDocs={setDocs} />
            </div>

            <div className="service-page-card">
              <span className="service-page-label">{ar ? 'المدة' : 'Duration'}</span>
              {priceRows.length > 1 ? (
                <>
                  <p className="shift-hint">
                    {ar
                      ? 'اختار المدة اللي تناسبك، والسعر بيتحدد على طول.'
                      : 'Pick the duration you need and the price follows.'}
                  </p>
                  <div className="shift-choice" role="radiogroup" aria-label={ar ? 'مدة الخدمة' : 'Duration'}>
                    {priceRows.map((row) => (
                      <button
                        key={row.duration}
                        type="button"
                        role="radio"
                        aria-checked={activeRow?.duration === row.duration}
                        className={activeRow?.duration === row.duration ? 'shift-option selected' : 'shift-option'}
                        onClick={() => setPickedDuration(row.duration)}
                      >
                        {t(row.duration)}
                      </button>
                    ))}
                  </div>
                </>
              ) : (
                <p>{pick(service.duration)}</p>
              )}
            </div>

            {/* خدمة «قريبًا» مش بتعرض سعر خالص: مفيش حجز ومفيش وعد بسعر */}
            {!isSoonService(service) && (
            <div className="service-page-card service-page-card--price">
              <span className="service-page-label">{ar ? 'السعر' : 'Price'}</span>
              {activePrice ? (
                <>
                  <p className="service-page-price-value">
                    {activePrice === minPrice && (
                      <small>{ar ? 'يبدأ من' : 'from'}</small>
                    )}
                    {activePrice || 0}
                    <small>{ar ? 'ج.م' : 'EGP'}</small>
                  </p>
                  {activeRow && priceRows.length > 1 && (
                    <p className="service-page-price-note">
                      {ar ? `سعر مدة: ${t(activeRow.duration)}` : `Price for: ${t(activeRow.duration)}`}
                    </p>
                  )}
                  <p className="service-page-price-note">
                    {ar
                      ? 'المواصلات حسب المنطقة، والسعر النهائي بنأكده معاك قبل الزيارة.'
                      : 'Transport depends on the area, and we confirm the final price before the visit.'}
                  </p>
                </>
              ) : (
                <p>
                  {ar
                    ? 'بيتحدد حسب المدة والمنطقة، وبنقولك السعر قبل ما نبدأ.'
                    : 'It depends on the duration and the area, and we tell you the price before we start.'}
                </p>
              )}
            </div>
            )}
          </div>

          {(pick(service.includes) || []).length > 0 && (
            <div className="service-page-card service-page-card--includes">
              <span className="service-page-label">{ar ? 'اللي بتشمله الخدمة' : 'What the service includes'}</span>
              <ul className="service-page-includes">
                {(pick(service.includes) || []).map((item, i) => (
                  <li key={i}>{item}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="service-page-actions">
            {isSoonService(service) ? (
              <p className="service-page-soon">
                {ar
                  ? 'الخدمة دي لسه مش متاحة للحجز، وهنعلن عنها قريبًا. تقدر تسألنا عليها على واتساب.'
                  : 'This service is not open for booking yet and is coming soon. You can ask us about it on WhatsApp.'}
              </p>
            ) : (
              <button type="button" className="service-page-cta" onClick={book}>
                {ar ? 'احجز الخدمة دي' : 'Book this service'}
              </button>
            )}

            <a
              className="service-page-wa"
              href={askOnWhatsApp}
              target="_blank"
              rel="noopener noreferrer"
            >
              {ar ? 'اسأل على واتساب' : 'Ask on WhatsApp'}
            </a>
          </div>

          <div className="service-page-faq">
            <h2>{ar ? 'أسئلة شائعة' : 'Frequently asked questions'}</h2>
            <Accordion
              items={(isSoonService(service)
                ? (pick(service.faq) || DEFAULT_FAQ).filter(
                    (item) => !/أحجز|الحجز|أغيّر الموعد|السعر|book|booking|change the time|price/i.test(item.q)
                  )
                : (pick(service.faq) || DEFAULT_FAQ)
              ).map((item, i) => ({
                key: i,
                title: item.q,
                body: <p>{item.a}</p>,
              }))}
            />
          </div>

          <div className="service-page-others">
            <Accordion
              headingLevel={2}
              itemClassName="acc-item--section"
              items={[
                {
                  key: 'others',
                  title: ar ? 'خدمات تانية' : 'Other services',
                  body: (
                    <ul>
                      {others.map((item) => (
                        <li key={item.id}>
                          <a href={`/services/${item.slug}`}>
                            <span className="service-page-others-icon" aria-hidden="true">{item.icon}</span>
                            <span>{ar ? t(item.title) : item.titleEn || t(item.title)}</span>
                          </a>
                        </li>
                      ))}
                    </ul>
                  ),
                },
              ]}
            />
          </div>
        </div>
      </section>

      </main>
      <Footer />
      <BottomBar />
      <ChatBot />
    </div>
  )
}

export default ServicePage
