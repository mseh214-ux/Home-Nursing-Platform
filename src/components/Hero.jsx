import mark from '../assets/logo-mark.png'
import { useLang } from '../i18n'
import { SeasonalHero } from './Seasonal'

function Hero() {
  const { t } = useLang()
  return (
    <section className="hero" id="home">
      <SeasonalHero />

      <div className="ayah-top">
        <span className="ayah-rule" aria-hidden="true"></span>
        <span className="ayah-txt">﴿ وَإِذَا مَرِضْتُ فَهُوَ يَشْفِينِ ﴾</span>
        <span className="ayah-rule" aria-hidden="true"></span>
      </div>

      <div className="hero-content">

        <span className="hero-tag">{t('✚ رعايتك الصحية تبدأ من منزلك')}</span>

        <h1>{t('صحتك وراحة بالك')}<span>{t('أولويتنا دائمًا')}</span>
        </h1>

        <p>{t('نوفر لك خدمات تمريضية منزلية متكاملة على أيدي متخصصين، مع الاهتمام براحتك وسلامتك وتقديم الرعاية التي تستحقها أنت وأسرتك.')}</p>

        <div className="hero-buttons">

          <a href="/booking" className="main-button">{t('احجز خدمتك الآن')}<span> ← </span>
          </a>

          <a href="#services" className="secondary-button">{t('اكتشف خدماتنا')}</a>

        </div>

        <div className="hero-features">

          <div className="hero-feature">
            <span>✓</span>{t('رعاية منزلية')}</div>

          <div className="hero-feature">
            <span>✓</span>{t('اهتمام بالمريض')}</div>

          <div className="hero-feature">
            <span>✓</span>{t('خدمات تمريضية')}</div>

        </div>

      </div>

      <div className="hero-visual">

        <div className="hero-illustration">

          <span className="hero-ring hero-ring-1"></span>
          <span className="hero-ring hero-ring-2"></span>

          <img
            className="hero-mark"
            src={mark}
            alt="Medcare"
          />

          <div className="hero-float hero-float-a">
            <span className="hero-float-icon hero-float-icon--heart">♥</span>
            <div>
              <strong>{t('رعاية باهتمام')}</strong>
              <small>{t('في راحة بيتك')}</small>
            </div>
          </div>

          <div className="hero-float hero-float-b">
            <span className="hero-float-icon hero-float-icon--check">✓</span>
            <div>
              <strong>{t('خدمة تمريض')}</strong>
              <small>{t('لحد باب البيت')}</small>
            </div>
          </div>

        </div>

      </div>

    </section>
  )
}

export default Hero