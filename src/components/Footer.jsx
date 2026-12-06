import logo from '../assets/logo-medcare.webp'
import { useLang } from '../i18n'

function Footer() {
  const { t } = useLang()
  return (
    <footer className="footer" id="contact">
      <div className="footer-container">

        <div>
          <div className="footer-logo">
            <img
              src={logo}
              alt={t('Medcare Home Healthcare - تمريض منزلي')}
              width="345"
              height="320"
            />
          </div>
          <p>{t('خدمات تمريض منزلي على أيدي متخصصين، رعاية آمنة ومريحة لك ولأسرتك داخل منزلك.')}</p>
        </div>

        <div>
          <h3>{t('روابط سريعة')}</h3>
          <a href="#home">{t('الرئيسية')}</a>
          <a href="#services">{t('خدماتنا')}</a>
          <a href="#about">{t('من نحن')}</a>
          <a href="#booking">{t('احجز الآن')}</a>
        </div>

        <div>
          <h3>{t('تواصل معنا')}</h3>
          <p>{t('الهاتف:')}<a href="tel:+201021323348" dir="ltr">+20 102 132 3348</a>
          </p>
          <p>{t('واتساب:')}<a href="https://wa.me/201021323348" dir="ltr">+20 102 132 3348</a>
          </p>
          <p>
            {t('البريد الإلكتروني:')}{' '}
            <a href="mailto:Mseh214@gmail.com" dir="ltr">Mseh214@gmail.com</a>
          </p>
        </div>

      </div>

      <div className="footer-bottom">
        <p>{t('© 2026 Home Nursing. جميع الحقوق محفوظة.')}</p>
      </div>
    </footer>
  )
}

export default Footer
