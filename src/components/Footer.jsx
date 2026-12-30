import { useEffect, useState } from 'react'
import logo from '../assets/logo-medcare-light.webp'
import { useLang } from '../i18n'
import { currentSession, isAdminAccount } from '../lib/auth'
import { inAppShell } from '../lib/appShell'
import { prettyPhone, socialLinks, telHref, useSiteConfig, waHref } from '../lib/siteSettings'
import { STORE_ENABLED } from '../lib/features'

function Footer() {
  const { t } = useLang()
  const config = useSiteConfig()
  const socials = socialLinks(config)
  const [admin, setAdmin] = useState(false)
  /* the app download link makes no sense inside the app itself */
  const [hideApp, setHideApp] = useState(true)

  useEffect(() => {
    setHideApp(inAppShell())
  }, [])

  useEffect(() => {
    let alive = true
    currentSession()
      .then((session) => {
        if (!session) return
        return isAdminAccount().then((ok) => {
          if (alive) setAdmin(ok)
        })
      })
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [])

  return (
    <footer className="footer" id="contact">
      <div className="footer-container">

        <div className="footer-brand">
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

        <div className="footer-col">
          <h3>{t('روابط سريعة')}</h3>
          <a href="/#home">{t('الرئيسية')}</a>
          <a href="/#services">{t('خدماتنا')}</a>
          <a href="/#about">{t('من نحن')}</a>
          <a href="/booking">{t('احجز الآن')}</a>
          {STORE_ENABLED && <a href="/store">{t('المتجر')}</a>}
          <a href="/privacy">{t('سياسة الخصوصية')}</a>
          {!hideApp && (
            <a href="/medcare.apk" download="Medcare.apk">{t('تحميل التطبيق')}</a>
          )}
        </div>

        <div className="footer-col footer-contact">
          <h3>{t('تواصل معنا')}</h3>

          <p className="footer-contact-row">
            <span className="footer-label">{t('الهاتف:')}</span>
            <a href={telHref(config)} dir="ltr">{prettyPhone(config.contact.phone)}</a>
          </p>

          <p className="footer-contact-row">
            <span className="footer-label">{t('واتساب:')}</span>
            <a href={waHref(config)} dir="ltr">{prettyPhone(config.contact.whatsapp)}</a>
          </p>

          <p className="footer-contact-row">
            <span className="footer-label">{t('البريد الإلكتروني:')}</span>
            <a href={`mailto:${config.contact.email}`} dir="ltr">{config.contact.email}</a>
          </p>

          {socials.length > 0 && (
            <p className="footer-contact-row">
              <span className="footer-label">{t('تابعنا:')}</span>
              <span className="footer-social">
                {socials.map((item) => (
                  <a key={item.key} href={item.href} target="_blank" rel="noreferrer">
                    {t(item.ar)}
                  </a>
                ))}
              </span>
            </p>
          )}
        </div>

      </div>

      <div className="footer-bottom">
        <p className="footer-copy">
          <span dir="ltr">© 2026 {t('ميدكير')}</span>
          <span>{t('جميع الحقوق محفوظة.')}</span>
          {admin && <a className="footer-admin" href="/admin">{t('دخول الإدارة')}</a>}
        </p>
        <div className="footer-top-row">
          <button
            type="button"
            className="footer-top"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          >
            <span>{t('العودة للأعلى')}</span>

            <span className="footer-top-icon" aria-hidden="true">
              <svg
                viewBox="0 0 24 24"
                width="14"
                height="14"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M12 19V5M6 11l6-6 6 6" />
              </svg>
            </span>
          </button>
        </div>
      </div>
    </footer>
  )
}

export default Footer
