import { useEffect, useState } from 'react'
import { useLang } from '../i18n'
import { STATUS_FLOW, STATUS_LABEL, trackBooking } from '../lib/bookings'
import { readLastRequests } from '../lib/lastRequest'
import logo from '../assets/logo-medcare-horizontal.webp'
import logoLight from '../assets/logo-medcare-horizontal-light.webp'

function CheckIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path
        d="M4.5 12.5l5 5 10-11"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function TrackPage() {
  const { t, lang } = useLang()
  const [dark] = useState(
    () => document.documentElement.getAttribute('data-theme') === 'dark'
  )
  const [code, setCode] = useState('')
  const [booking, setBooking] = useState(null)
  const [state, setState] = useState('idle')
  const [savedCodes, setSavedCodes] = useState([])

  async function look(cleanCode) {
    const value = String(cleanCode || '').trim()
    if (!value) return

    setState('loading')
    setBooking(null)

    try {
      const found = await trackBooking(value)
      if (found) {
        setBooking(found)
        setState('found')
      } else {
        setState('notfound')
      }
    } catch (e) {
      setState('error')
    }
  }

  useEffect(() => {
    const fromUrl = new URLSearchParams(window.location.search).get('code')
    const saved = readLastRequests().map((item) => item.code)
    setSavedCodes(saved)
    /* no code in the link: fall back to the newest request this browser booked */
    const pick = fromUrl || saved[0] || ''
    if (pick) {
      setCode(pick)
      look(pick)
    }
  }, [])

  const stepIndex = booking ? STATUS_FLOW.indexOf(booking.status) : -1
  const cancelled = booking?.status === 'cancelled'

  return (
    <div className="track-page" dir={lang === 'ar' ? 'rtl' : 'ltr'}>
      <header className="track-top">
        <a href="/" className="track-logo">
          <img src={dark ? logoLight : logo} alt="Medcare" />
        </a>
        <a href="/" className="track-back">{t('الرئيسية')}</a>
      </header>

      <main className="track-main">
        <h1>{t('تابع حالة طلبك')}</h1>
        <p className="track-sub">
          {t('اكتب كود الطلب اللي ظهرلك بعد الحجز، وهتشوف حالة طلبك.')}
        </p>

        <form
          className="track-form"
          onSubmit={(e) => {
            e.preventDefault()
            look(code)
          }}
        >
          <input
            type="text"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="MC-XXXXX"
            dir="ltr"
            aria-label={t('كود الطلب')}
            required
          />
          <button type="submit" disabled={state === 'loading'}>
            {state === 'loading' ? t('بندور...') : t('اعرض الطلب')}
          </button>
        </form>

        {savedCodes.length > 0 && (
          <div className="track-saved">
            <span className="track-saved-label">{t('طلباتك على الجهاز ده')}</span>
            <div className="track-saved-list">
              {savedCodes.map((savedCode) => (
                <button
                  key={savedCode}
                  type="button"
                  className={
                    booking?.code === savedCode
                      ? 'track-saved-chip on'
                      : 'track-saved-chip'
                  }
                  onClick={() => {
                    setCode(savedCode)
                    look(savedCode)
                  }}
                >
                  {savedCode}
                </button>
              ))}
            </div>
          </div>
        )}

        {state === 'notfound' && (
          <p className="track-error">
            {t('مفيش طلب بالكود ده. راجع الكود أو كلمنا على واتساب.')}
          </p>
        )}

        {state === 'error' && (
          <p className="track-error">
            {t('حصلت مشكلة في الاتصال. جرب تاني بعد شوية.')}
          </p>
        )}

        {booking && (
          <section className="track-card">
            <div className="track-card-top">
              <span className="track-code" dir="ltr">{booking.code}</span>
              <span className={cancelled ? 'track-badge off' : 'track-badge'}>
                {t(STATUS_LABEL[booking.status] || STATUS_LABEL.received)}
              </span>
            </div>

            <dl className="track-facts">
              <div>
                <dt>{t('الاسم')}</dt>
                <dd>{booking.name}</dd>
              </div>
              <div>
                <dt>{t('الخدمة')}</dt>
                <dd>{booking.service || '-'}</dd>
              </div>
              <div>
                <dt>{t('الممرض')}</dt>
                <dd>{booking.nurse || '-'}</dd>
              </div>
              {booking.scheduled_date && (
                <div>
                  <dt>{t('الموعد')}</dt>
                  <dd dir="ltr">
                    {booking.scheduled_date} {booking.scheduled_time}
                  </dd>
                </div>
              )}
            </dl>

            {cancelled ? (
              <p className="track-cancelled">
                {t('الطلب ده اتلغى. لو محتاج مساعدة كلمنا على واتساب.')}
              </p>
            ) : (
              <ol className="track-steps">
                {STATUS_FLOW.map((status, index) => {
                  const done = index <= stepIndex
                  return (
                    <li
                      key={status}
                      className={
                        done
                          ? index === stepIndex
                            ? 'track-step current'
                            : 'track-step done'
                          : 'track-step'
                      }
                    >
                      <span className="track-dot">
                        {done ? <CheckIcon /> : index + 1}
                      </span>
                      <span className="track-step-text">
                        {t(STATUS_LABEL[status])}
                      </span>
                    </li>
                  )
                })}
              </ol>
            )}

            {booking.status === 'done' && (
              <a className="track-review" href="/review">
                {t('قيّم الخدمة')}
              </a>
            )}

            <a
              className="track-whatsapp"
              href="https://wa.me/201021323348"
              target="_blank"
              rel="noreferrer"
            >
              {t('كلمنا على واتساب')}
            </a>
          </section>
        )}
      </main>
    </div>
  )
}

export default TrackPage
