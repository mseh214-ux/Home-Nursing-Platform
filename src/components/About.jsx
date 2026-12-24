import logo from '../assets/logo-medcare-light.webp'
import { useLang } from '../i18n'

function About() {
  const { t } = useLang()
  return (
    <section className="about section" id="about">

      <div className="about-content">

        <span className="about-tag">{t('من نحن')}</span>

        <h2>{t('رعاية صحية أقرب إليك،')}<span>{t('واهتمام يبدأ من منزلك')}</span>
        </h2>

        <p>{t('ميدكير بتوفّر تمريض منزلي: بنسهّل على المريض إنه ياخد الرعاية التمريضية المناسبة وهو في بيته، بتجربة أهدى وأقرب له ولأسرته.')}</p>

        <div className="about-points">

          <div className="about-point">
            <span>✓</span>
            <div>
              <h3>{t('راحة المريض')}</h3>
              <p>{t('الحصول على الرعاية داخل المنزل.')}</p>
            </div>
          </div>

          <div className="about-point">
            <span>✓</span>
            <div>
              <h3>{t('اهتمام شخصي')}</h3>
              <p>{t('نهتم باحتياجات كل مريض.')}</p>
            </div>
          </div>

          <div className="about-point">
            <span>✓</span>
            <div>
              <h3>{t('سهولة التواصل')}</h3>
              <p>{t('إمكانية طلب الخدمات والاستفسار عنها.')}</p>
            </div>
          </div>

        </div>

        <a href="/booking" className="main-button about-button">{t('اطلب خدمتك الآن ←')}</a>

      </div>

      <div className="about-visual">

        <div className="about-box">

          <img
            className="about-box-logo"
            src={logo}
            alt="Medcare Home Healthcare"
          />

          <div className="about-divider"></div>

          <span className="about-message">{t('لأن راحتك وصحتك تستحقان الاهتمام')}</span>

        </div>

        <div className="about-small-card">
          <span>♥</span>
          <strong>{t('رعايتك تبدأ من المنزل')}</strong>
        </div>

        <div className="about-circle"></div>

      </div>

    </section>
  )
}

export default About