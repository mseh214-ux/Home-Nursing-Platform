import { serviceGroups, priceNote } from '../data/services'

function Services() {
  return (
    <section className="services section" id="services">

      <div className="section-title">
        <span className="services-tag">خدماتنا الطبية</span>

        <h2>رعاية تمريضية متكاملة في منزلك</h2>

        <p>
          نوفر مجموعة متنوعة من الخدمات التمريضية
          لمساعدتك أنت وأسرتك على الحصول على الرعاية
          الصحية المناسبة بكل راحة واهتمام.
        </p>
      </div>

      <div className="services-grid services-grid--flat">

        {serviceGroups.map((group) =>
          group.items.map((service) => (
            <article className="service-card" key={service.id}>

              <div className="service-icon">
                {service.icon}
              </div>

              <span className="service-number">
                {String(service.id).padStart(2, '0')}
              </span>

              <span className="service-group-chip">{group.title}</span>

              <h3>{service.title}</h3>

              <p>{service.desc}</p>

              <span className="service-price">
                {/\d/.test(service.price) ? (
                  <>
                    <bdi className="service-price-num" dir="ltr">
                      {service.price.replace(/\s*ج$/, '').replace('–', '-')}
                    </bdi>
                    <span className="service-price-unit">ج{service.unit ? ` / ${service.unit}` : ''}</span>
                  </>
                ) : (
                  <span className="service-price-unit">{service.price}</span>
                )}
              </span>

              <a href="#booking" className="service-link">
                احجز هذه الخدمة
                <span>←</span>
              </a>

            </article>
          ))
        )}

      </div>

      <p className="services-note">{priceNote}</p>

      <div className="services-bottom">
        <p>
          هل تحتاج إلى خدمة تمريضية أخرى؟
        </p>

        <a href="#booking">
          تواصل معنا الآن
        </a>
      </div>

    </section>
  )
}

export default Services
