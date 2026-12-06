import mark from '../assets/logo-mark.png'

function Hero() {
  return (
    <section className="hero" id="home">

      <div className="hero-content">

        <span className="hero-tag">
          ✚ رعايتك الصحية تبدأ من منزلك
        </span>

        <h1>
          صحتك وراحة بالك
          <span> أولويتنا دائمًا</span>
        </h1>

        <p>
          نوفر لك خدمات تمريضية منزلية متكاملة
          على أيدي متخصصين، مع الاهتمام براحتك
          وسلامتك وتقديم الرعاية التي تستحقها
          أنت وأسرتك.
        </p>

        <div className="hero-buttons">

          <a href="#booking" className="main-button">
            احجز خدمتك الآن
            <span> ← </span>
          </a>

          <a href="#services" className="secondary-button">
            اكتشف خدماتنا
          </a>

        </div>

        <div className="hero-features">

          <div className="hero-feature">
            <span>✓</span>
            رعاية منزلية
          </div>

          <div className="hero-feature">
            <span>✓</span>
            اهتمام بالمريض
          </div>

          <div className="hero-feature">
            <span>✓</span>
            خدمات تمريضية
          </div>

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
              <strong>رعاية باهتمام</strong>
              <small>في راحة بيتك</small>
            </div>
          </div>

          <div className="hero-float hero-float-b">
            <span className="hero-float-icon hero-float-icon--check">✓</span>
            <div>
              <strong>خدمة تمريض</strong>
              <small>لحد باب البيت</small>
            </div>
          </div>

        </div>

      </div>

    </section>
  )
}

export default Hero