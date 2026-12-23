import logo from '../assets/logo-medcare-light.png'
import logoArLight from '../assets/logo-medcare-ar-light.png'
import { useLang } from '../i18n'

function About() {
  const { t, lang } = useLang()
  return (
    <section className="about section" id="about">

      <div className="about-content">

        <span className="about-tag">{t('من نحن')}</span>

        <h2>{t('رعاية صحية أقرب إليك،')}<span>{t('واهتمام يبدأ من منزلك')}</span>
        </h2>

        <p>{t('ميدكير منصة متخصصة في توفير خدمات التمريض المنزلي، نسعى من خلالها إلى تسهيل حصول المرضى على الرعاية التمريضية المناسبة داخل منازلهم، وتوفير تجربة أكثر راحة واهتمامًا لهم ولأسرهم.')}</p>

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
              <p>{t('الاهتمام باحتياجات كل مريض.')}</p>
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
            src={lang === 'ar' ? logoArLight : logo}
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