import logo from '../assets/logo-medcare.webp'

function Footer() {
  return (
    <footer className="footer" id="contact">
      <div className="footer-container">

        <div>
          <div className="footer-logo">
            <img
              src={logo}
              alt="Medcare Home Healthcare - تمريض منزلي"
              width="345"
              height="320"
            />
          </div>
          <p>
            خدمات تمريض منزلي على أيدي متخصصين،
            رعاية آمنة ومريحة لك ولأسرتك داخل منزلك.
          </p>
        </div>

        <div>
          <h3>روابط سريعة</h3>
          <a href="#home">الرئيسية</a>
          <a href="#services">خدماتنا</a>
          <a href="#about">من نحن</a>
          <a href="#booking">احجز الآن</a>
        </div>

        <div>
          <h3>تواصل معنا</h3>
          <p>
            الهاتف: <a href="tel:+201021323348" dir="ltr">+20 102 132 3348</a>
          </p>
          <p>
            واتساب: <a href="https://wa.me/201021323348" dir="ltr">+20 102 132 3348</a>
          </p>
          <p>
            البريد الإلكتروني:{' '}
            <a href="mailto:Mseh214@gmail.com" dir="ltr">Mseh214@gmail.com</a>
          </p>
        </div>

      </div>

      <div className="footer-bottom">
        <p>© 2026 Home Nursing. جميع الحقوق محفوظة.</p>
      </div>
    </footer>
  )
}

export default Footer
