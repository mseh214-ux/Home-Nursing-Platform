import { useState } from 'react'
import { services } from '../data/services'
import { useLang } from '../i18n'
import { toast } from '../lib/toast'

const WHATSAPP_NUMBER = '201021323348'

function Services() {
  const { t, lang } = useLang()
  const ar = lang === 'ar'
  const [openId, setOpenId] = useState(null)

  const pick = (obj) => (ar ? obj.ar : obj.en)

  const askOnWhatsApp = (title) =>
    `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(
      ar
        ? `مرحبًا، عايز أعرف تفاصيل وسعر خدمة: ${title}`
        : `Hello, I would like the details and price for: ${title}`,
    )}`

  const bookService = (id) => {
    window.dispatchEvent(new CustomEvent('medcare:book-service', { detail: id }))
    document.getElementById('booking')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    toast.success(
      lang === 'ar' ? 'تم اختيار الخدمة' : 'Service selected',
      lang === 'ar' ? 'كمّل بياناتك تحت لإرسال الطلب' : 'Fill in your details below to send the request'
    )
  }

  return (
    <section className="services section" id="services">

      <div className="section-title">
        <span className="services-tag">{t('خدماتنا الطبية')}</span>

        <h2>{t('رعاية تمريضية متكاملة في منزلك')}</h2>

        <p>{t('نوفر مجموعة متنوعة من الخدمات التمريضية لمساعدتك أنت وأسرتك على الحصول على الرعاية الصحية المناسبة بكل راحة واهتمام.')}</p>
      </div>

      <div className="services-grid services-grid--flat">

        {services.map((service) => {
          const open = openId === service.id
          const title = t(service.title)

          return (
            <article
              className={open ? 'service-card service-card--open' : 'service-card'}
              key={service.id}
            >
              <button
                type="button"
                className="service-head"
                onClick={() => setOpenId(open ? null : service.id)}
                aria-expanded={open}
                aria-controls={`service-details-${service.id}`}
              >
                <span className="service-icon">
                  {service.icon}
                </span>

                <span className="service-number">
                  {String(service.id).padStart(2, '0')}
                </span>

                <span className="service-title-row">
                  <h3>{title}</h3>
                  <span className={open ? 'service-chevron open' : 'service-chevron'} aria-hidden="true">
                    <svg viewBox="0 0 24 24" focusable="false">
                      <path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </span>
                </span>

                {service.desc && <span className="service-desc">{t(service.desc)}</span>}
              </button>

              {open && (
                <div className="service-details" id={`service-details-${service.id}`}>
                  <div className="service-detail-row">
                    <span className="service-detail-label">{ar ? 'المدة' : 'Duration'}</span>
                    <p>{pick(service.duration)}</p>
                  </div>

                  <div className="service-detail-row">
                    <span className="service-detail-label">{ar ? 'المتطلبات' : 'What we need'}</span>
                    <ul>
                      {pick(service.requirements).map((item, i) => (
                        <li key={i}>{item}</li>
                      ))}
                    </ul>
                  </div>

                  <div className="service-detail-row">
                    <span className="service-detail-label">{ar ? 'السعر' : 'Price'}</span>
                    <p>
                      {ar
                        ? 'بيتحدد حسب المدة والمنطقة، وبنقولك السعر قبل ما نبدأ. كلّمنا على واتساب.'
                        : 'It depends on the duration and the area, and we tell you the price before we start. Message us on WhatsApp.'}
                    </p>
                  </div>

                  <div className="service-detail-actions">
                    <button type="button" className="service-book" onClick={() => bookService(service.id)}>
                      {ar ? 'احجز الخدمة دي' : 'Book this service'}
                    </button>

                    <a
                      className="service-wa"
                      href={askOnWhatsApp(title)}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {ar ? 'اسأل على واتساب' : 'Ask on WhatsApp'}
                    </a>

                    <a className="service-more" href={`/services/${service.slug}`}>
                      {ar ? 'صفحة الخدمة' : 'Service page'}
                    </a>
                  </div>
                </div>
              )}
            </article>
          )
        })}

      </div>

      <div className="services-bottom">
        <p>{t('هل تحتاج إلى خدمة تمريضية أخرى؟')}</p>

        <a href="#booking">{t('تواصل معنا الآن')}</a>
      </div>

    </section>
  )
}

export default Services
