import { useEffect, useState } from 'react'
import { useLang } from '../i18n'
import logo from '../assets/logo-medcare-horizontal.webp'
import logoLight from '../assets/logo-medcare-horizontal-light.webp'
import logoMark from '../assets/logo-mark.png'
import { toast } from '../lib/toast'
import { enableComplaintPush, pushSupported } from '../lib/push'
import {
  COMPLAINT_KINDS,
  COMPLAINT_STATUS_LABEL,
  createComplaint,
  getComplaint,
  kindLabel,
} from '../lib/complaints'

function formatWhen(value) {
  if (!value) return ''
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return ''
  const pad = (n) => String(n).padStart(2, '0')
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`
}

function SupportPage() {
  const { t, lang } = useLang()
  const [dark] = useState(
    () => document.documentElement.getAttribute('data-theme') === 'dark'
  )

  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [kind, setKind] = useState('complaint')
  const [bookingCode, setBookingCode] = useState('')
  const [message, setMessage] = useState('')
  const [sending, setSending] = useState(false)

  const [code, setCode] = useState('')
  const [lookup, setLookup] = useState('')
  const [complaint, setComplaint] = useState(null)
  const [lookState, setLookState] = useState('idle')
  const [sentCode, setSentCode] = useState('')
  const [pushState, setPushState] = useState('idle')
  const [copied, setCopied] = useState(false)

  async function look(rawCode) {
    const value = String(rawCode || '').trim()
    if (!value) return
    setLookState('loading')
    setComplaint(null)
    try {
      const found = await getComplaint(value)
      setComplaint(found)
      setLookState(found ? 'found' : 'notfound')
    } catch (e) {
      setLookState('error')
    }
  }

  useEffect(() => {
    const fromUrl = new URLSearchParams(window.location.search).get('code')
    if (fromUrl) {
      setCode(fromUrl)
      setLookup(fromUrl)
      look(fromUrl)
    }
  }, [])

  /* the reply reaches this device by itself: no button to press */
  useEffect(() => {
    if (!sentCode || !pushSupported()) return
    let alive = true

    const run = async () => {
      try {
        await enableComplaintPush(sentCode)
        if (alive) setPushState('on')
      } catch (e) {
        const denied = String((e && e.message) || '') === 'permission-denied'
        if (alive && denied) setPushState('denied')
      }
    }

    run()
    return () => {
      alive = false
    }
  }, [sentCode])

  async function submit(event) {
    event.preventDefault()
    if (sending) return
    setSending(true)
    try {
      const created = await createComplaint({
        name,
        phone,
        kind,
        bookingCode,
        message,
      })
      if (!created) throw new Error('no-code')
      setSentCode(created)
      setName('')
      setPhone('')
      setBookingCode('')
      setMessage('')
      setKind('complaint')
      toast.success(
        t('تم استلام شكوتك'),
        t('احتفظ بكود المتابعة عشان تشوف الرد')
      )
    } catch (e) {
      toast.error(
        t('مقدرناش نبعت الشكوى'),
        t('جرب تاني بعد شوية أو كلمنا على واتساب')
      )
    }
    setSending(false)
  }

  return (
    <div className="track-page support-page" dir={lang === 'ar' ? 'rtl' : 'ltr'}>
      <header className="track-top">
        <a href="/" className="track-logo">
          <img src={dark ? logoLight : logo} alt="Medcare" />
        </a>
        <a href="/" className="track-back">{t('الرئيسية')}</a>
      </header>

      <main className="track-main">
        <h1>{t('الشكاوى والدعم')}</h1>
        <p className="track-sub">
          {t('ابعت شكوتك أو استفسارك وهنرد عليك في أقرب وقت. هتاخد كود متابعة تشوف بيه الرد في أي وقت.')}
        </p>

        <form className="support-form" onSubmit={submit}>
          <div className="support-row">
            <label>
              <span>{t('الاسم')}</span>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={t('اكتب اسمك')}
                maxLength={80}
                required
              />
            </label>

            <label>
              <span>{t('رقم الهاتف')}</span>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="01xxxxxxxxx"
                dir="ltr"
                maxLength={20}
                required
              />
            </label>
          </div>

          <div className="support-row">
            <label>
              <span>{t('نوع الطلب')}</span>
              <select value={kind} onChange={(e) => setKind(e.target.value)}>
                {COMPLAINT_KINDS.map((item) => (
                  <option key={item.value} value={item.value}>
                    {t(item.label)}
                  </option>
                ))}
              </select>
            </label>

            <label>
              <span>{t('كود الحجز (اختياري)')}</span>
              <input
                type="text"
                value={bookingCode}
                onChange={(e) => setBookingCode(e.target.value.toUpperCase())}
                placeholder="MC-XXXXX"
                dir="ltr"
                maxLength={20}
              />
            </label>
          </div>

          <label className="support-message">
            <span>{t('اكتب شكوتك أو استفسارك')}</span>
            <textarea
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder={t('قولنا ايه اللي حصل وهنرجعلك في أقرب وقت.')}
              rows={5}
              maxLength={2000}
              required
            />
          </label>

          <button type="submit" className="main-button support-submit" disabled={sending}>
            {sending ? t('بنبعت...') : t('ابعت الشكوى')}
            <span> ← </span>
          </button>
        </form>

        {sentCode && (
          <section className="track-card support-sent">
            <div className="track-card-top">
              <span className="track-code" dir="ltr">{sentCode}</span>
              <button
                type="button"
                className={copied ? 'support-copy done' : 'support-copy'}
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(sentCode)
                    setCopied(true)
                    window.setTimeout(() => setCopied(false), 2500)
                  } catch (e) {
                    /* clipboard blocked, the code is on screen anyway */
                  }
                }}
              >
                {copied ? t('تم النسخ') : t('نسخ الكود')}
              </button>
            </div>

            <p className="support-sent-text">
              {t('شكوتك وصلتنا. احتفظ بالكود ده، وتقدر تشوف الرد في أي وقت من صفحة المتابعة.')}
            </p>

            {pushState === 'on' && (
              <p className="success-notify-on">
                {t('هنبلغك على الجهاز ده أول ما الرد يوصلك.')}
              </p>
            )}

            {pushState === 'denied' && (
              <p className="success-notify-off">
                {t('الإشعارات مقفولة من إعدادات المتصفح. تقدر تتابع الطلب بالكود في أي وقت.')}
              </p>
            )}

            <a className="success-track" href={`/support?code=${sentCode}`}>
              {t('تابع الشكوى')} ←
            </a>
          </section>
        )}

        <section className="support-lookup">
          <h2>{t('عندك كود متابعة؟')}</h2>
          <form
            className="track-form"
            onSubmit={(e) => {
              e.preventDefault()
              setCode(lookup)
              look(lookup)
            }}
          >
            <input
              type="text"
              value={lookup}
              onChange={(e) => setLookup(e.target.value.toUpperCase())}
              placeholder="SP-XXXXX"
              dir="ltr"
              aria-label={t('كود المتابعة')}
              required
            />
            <button type="submit" disabled={lookState === 'loading'}>
              {lookState === 'loading' ? t('بندور...') : t('اعرض الشكوى')}
            </button>
          </form>

          {lookState === 'notfound' && (
            <p className="track-error">
              {t('مفيش شكوى بالكود ده. راجع الكود أو ابعت شكوى جديدة.')}
            </p>
          )}

          {lookState === 'error' && (
            <p className="track-error">
              {t('حصلت مشكلة في الاتصال. جرب تاني بعد شوية.')}
            </p>
          )}

          {complaint && (
            <section className="track-card support-card">
              <div className="track-card-top">
                <span className="track-code" dir="ltr">{complaint.code}</span>
                <span
                  className={
                    complaint.status === 'closed'
                      ? 'track-badge off'
                      : 'track-badge'
                  }
                >
                  {t(COMPLAINT_STATUS_LABEL[complaint.status] || COMPLAINT_STATUS_LABEL.new)}
                </span>
              </div>

              <dl className="track-facts">
                <div>
                  <dt>{t('نوع الطلب')}</dt>
                  <dd>{t(kindLabel(complaint.kind))}</dd>
                </div>
                {complaint.booking_code && (
                  <div>
                    <dt>{t('كود الحجز')}</dt>
                    <dd dir="ltr">{complaint.booking_code}</dd>
                  </div>
                )}
                <div>
                  <dt>{t('تاريخ الإرسال')}</dt>
                  <dd dir="ltr">{formatWhen(complaint.created_at)}</dd>
                </div>
              </dl>

              <div className="support-body">
                <span className="support-body-label">{t('شكوتك')}</span>
                <p>{complaint.message}</p>
              </div>

              {complaint.auto_reply && (
                <div className="support-reply auto">
                  <div className="review-reply-head">
                    <span className="review-reply-avatar">
                      <img src={logoMark} alt={t('ميدكير')} />
                    </span>
                    <span className="review-reply-who">
                      <strong>{t('ميدكير')}</strong>
                      <span className="review-reply-badge">{t('الدعم')}</span>
                    </span>
                    <span className="support-auto-tag">{t('رد تلقائي')}</span>
                  </div>
                  <p>{complaint.auto_reply}</p>
                  {complaint.auto_reply_at && (
                    <small dir="ltr">{formatWhen(complaint.auto_reply_at)}</small>
                  )}
                </div>
              )}

              {complaint.reply ? (
                <div className="support-reply">
                  <div className="review-reply-head">
                    <span className="review-reply-avatar">
                      <img src={logoMark} alt={t('ميدكير')} />
                    </span>
                    <span className="review-reply-who">
                      <strong>{t('ميدكير')}</strong>
                      <span className="review-reply-badge">{t('الدعم')}</span>
                    </span>
                  </div>
                  <p>{complaint.reply}</p>
                  {complaint.replied_at && (
                    <small dir="ltr">{formatWhen(complaint.replied_at)}</small>
                  )}
                </div>
              ) : (
                <p className="support-wait">
                  {t('شكوتك تحت المراجعة وهنرد عليك في أقرب وقت.')}
                </p>
              )}
            </section>
          )}
        </section>

        <div className="track-help">
          <h2>{t('محتاج مساعدة أسرع؟')}</h2>
          <ul>
            <li>{t('تقدر تكلمنا على واتساب في أي وقت.')}</li>
            <li>{t('كود المتابعة بيظهرلك بعد ما تبعت الشكوى، شكله زي SP-XXXXX.')}</li>
          </ul>
          <a href="https://wa.me/201021323348" target="_blank" rel="noreferrer">
            {t('كلمنا على واتساب')}
          </a>
        </div>

        {code && !complaint && lookState === 'idle' && null}
      </main>
    </div>
  )
}

export default SupportPage
