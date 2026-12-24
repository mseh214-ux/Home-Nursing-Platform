import { useServices, getServices } from '../data/catalog'
import { useLang } from '../i18n'
import { useServiceAvailability } from '../lib/siteSettings'

function Services() {
  const services = useServices()
  const { t, lang } = useLang()
  const isSoonService = useServiceAvailability()
  const ar = lang === 'ar'

  return (
    <section className="services section" id="services">

      <svg
        className="services-curve"
        viewBox="0 0 1440 72"
        preserveAspectRatio="none"
        aria-hidden="true"
        focusable="false"
      >
        <path d="M0,72 C 420,6 1020,6 1440,72 Z" fill="currentColor" />
      </svg>

      <div className="section-title">
        <span className="services-tag">{t('خدماتنا الطبية')}</span>

        <h2>{t('رعاية تمريضية متكاملة في منزلك')}</h2>

        <p>{t('نوفر مجموعة متنوعة من الخدمات التمريضية لمساعدتك أنت وأسرتك على الحصول على الرعاية الصحية المناسبة بكل راحة واهتمام.')}</p>
      </div>

      <div className="services-grid services-grid--flat">

        {services.map((service) => {
          const isSoon = isSoonService(service)
          const body = (
            <span className="service-head">
              <span className="service-icon">
                {service.icon || '🩺'}
              </span>

              <span className="service-number">
                {String(service.id).padStart(2, '0')}
              </span>

              <span className="service-title-row">
                <h3>{t(service.title)}</h3>
                {isSoon ? (
                  <span className="service-soon">{t('قريبًا')}</span>
                ) : (
                  <span className="service-chevron" aria-hidden="true">
                    <svg viewBox="0 0 24 24" focusable="false">
                      <path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </span>
                )}
              </span>

              {service.desc && <span className="service-desc">{t(service.desc)}</span>}

              {Number(service.priceFrom) > 0 && (
                <span className="service-price">
                  {t('يبدأ من')} {Number(service.priceFrom)} {t('ج.م')}
                </span>
              )}

            </span>
          )

          /* a service he does not offer yet is shown, but it is not a link */
          if (isSoon) {
            return (
              <div className="service-card service-card--soon" key={service.id}>
                {body}
              </div>
            )
          }

          return (
            <a
              className="service-card service-card--link"
              key={service.id}
              href={`/services/${service.slug}`}
            >
              {body}
            </a>
          )
        })}

      </div>

      <div className="services-bottom">
        <p>{t('هل تحتاج إلى خدمة تمريضية أخرى؟')}</p>

        <a href="/booking">{t('تواصل معنا الآن')}</a>
      </div>

    </section>
  )
}

export default Services
