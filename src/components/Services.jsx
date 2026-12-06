import { services } from '../data/services'
import { useLang } from '../i18n'

function Services() {
  const { t } = useLang()
  return (
    <section className="services section" id="services">

      <div className="section-title">
        <span className="services-tag">{t('خدماتنا الطبية')}</span>

        <h2>{t('رعاية تمريضية متكاملة في منزلك')}</h2>

        <p>{t('نوفر مجموعة متنوعة من الخدمات التمريضية لمساعدتك أنت وأسرتك على الحصول على الرعاية الصحية المناسبة بكل راحة واهتمام.')}</p>
      </div>

      <div className="services-grid services-grid--flat">

        {services.map((service) => (
          <article className="service-card" key={service.id}>

            <div className="service-icon">
              {service.icon}
            </div>

            <span className="service-number">
              {String(service.id).padStart(2, '0')}
            </span>

            <h3>{t(service.title)}</h3>

            {service.desc && <p>{t(service.desc)}</p>}

            <a href="#booking" className="service-link">{t('احجز هذه الخدمة')}<span>←</span>
            </a>

          </article>
        ))}

      </div>

      <div className="services-bottom">
        <p>{t('هل تحتاج إلى خدمة تمريضية أخرى؟')}</p>

        <a href="#booking">{t('تواصل معنا الآن')}</a>
      </div>

    </section>
  )
}

export default Services
