import { useEffect, useState } from 'react'
import { useLang } from '../i18n'
import { STATUS_FLOW, STATUS_LABEL, cancelBooking, trackBooking } from '../lib/bookings'
import { readLastRequests } from '../lib/lastRequest'
import logo from '../assets/logo-medcare-horizontal.webp'
import logoLight from '../assets/logo-medcare-horizontal-light.webp'
import logoAr from '../assets/logo-medcare-ar-mark.png'
import logoArLight from '../assets/logo-medcare-ar-mark-light.png'
import Countdown from './Countdown'
import { serviceLabel } from '../lib/serviceLabel'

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
  const [cancelState, setCancelState] = useState('idle')
  const [cancelReason, setCancelReason] = useState('')
  const [cancelError, setCancelError] = useState('')

  async function look(cleanCode) {
    const value = String(cleanCode || '').trim()
    if (!value) return

    setState('loading')
    setBooking(null)
    setCancelState('idle')
    setCancelReason('')
    setCancelError('')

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
  const canCancel =
    booking?.status === 'received' || booking?.status === 'confirmed'

  async function doCancel() {
    setCancelState('sending')
    setCancelError('')
    try {
      const updated = await cancelBooking(booking.code, cancelReason)
      setBooking(updated || { ...booking, status: 'cancelled' })
      setCancelState('idle')
      setCancelReason('')
    } catch (e) {
      const message = String(e?.message || '')
      setCancelState('confirm')
      setCancelError(
        message.includes('not-cancellable')
          ? 'الطلب وصل لمرحلة مينفعش تتلغي منها. كلمنا على واتساب.'
          : 'مقدرناش نلغي الطلب. جرب تاني أو كلمنا على واتساب.'
      )
    }
  }

  return (
    <div className="track-page" dir={lang === 'ar' ? 'rtl' : 'ltr'}>
      <header className="track-top">
        <a href="/" className="track-logo">
          <img src={lang === 'ar' ? (dark ? logoArLight : logoAr) : (dark ? logoLight : logo)} alt="Medcare" />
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

        <div className="track-help">
          <h2>{t('مش لاقي كود الطلب؟')}</h2>
          <ul>
            <li>{t('الكود بيظهرلك بعد ما تبعت الحجز، وبتبعتلك نسخة منه على واتساب.')}</li>
            <li>{t('شكله زي MC-XXXXX، وبتقدر تلاقيه في رسالة التأكيد.')}</li>
            <li>{t('لو ضاع، كلمنا على واتساب وابعت اسمك ورقم الموبايل اللي حجزت بيه.')}</li>
          </ul>
          <a href="https://wa.me/201021323348" target="_blank" rel="noreferrer">
            {t('كلمنا على واتساب')}
          </a>
        </div>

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

            {!cancelled && booking.status !== 'done' && booking.scheduled_date && (
              <Countdown date={booking.scheduled_date} time={booking.scheduled_time} />
            )}

            <dl className="track-facts">
              <div>
                <dt>{t('الاسم')}</dt>
                <dd>{booking.name}</dd>
              </div>
              <div>
                <dt>{t('الخدمة')}</dt>
                <dd>{serviceLabel(booking.service, t)}</dd>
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

            {canCancel && cancelState !== 'confirm' && (
              <button
                type="button"
                className="track-cancel-link"
                onClick={() => {
                  setCancelError('')
                  setCancelState('confirm')
                }}
              >
                {t('إلغاء الطلب')}
              </button>
            )}

            {canCancel && cancelState === 'confirm' && (
              <div className="track-cancel-box">
                <p className="track-cancel-q">{t('متأكد إنك عايز تلغي الطلب؟')}</p>
                <textarea
                  className="track-cancel-reason"
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                  placeholder={t('لو حابب، اكتب سبب الإلغاء (اختياري)')}
                  rows={3}
                  maxLength={300}
                />
                <div className="track-cancel-actions">
                  <button
                    type="button"
                    className="track-cancel-yes"
                    onClick={doCancel}
                    disabled={cancelState === 'sending'}
                  >
                    {cancelState === 'sending'
                      ? t('بنجرب...')
                      : t('تأكيد الإلغاء')}
                  </button>
                  <button
                    type="button"
                    className="track-cancel-no"
                    onClick={() => setCancelState('idle')}
                    disabled={cancelState === 'sending'}
                  >
                    {t('رجوع')}
                  </button>
                </div>
                {cancelError && <p className="track-error">{t(cancelError)}</p>}
              </div>
            )}
          </section>
        )}
      </main>
    </div>
  )
}

export default TrackPage
