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

      <div className="service-groups">

        {serviceGroups.map((group) => (
          <div className="service-group" key={group.title}>

            <h3 className="service-group-title">{group.title}</h3>

            <div className="services-grid">

              {group.items.map((service) => (
                <article className="service-card" key={service.id}>

                  <div className="service-icon">
                    {service.icon}
                  </div>

                  <span className="service-number">
                    {String(service.id).padStart(2, '0')}
                  </span>

                  <h3>{service.title}</h3>

                  <p>{service.desc}</p>

                  <span className="service-price">
                    {service.price}
                    {service.unit ? <span> / {service.unit}</span> : null}
                  </span>

                  <a href="#booking" className="service-link">
                    احجز هذه الخدمة
                    <span>←</span>
                  </a>

                </article>
              ))}

            </div>
          </div>
        ))}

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
