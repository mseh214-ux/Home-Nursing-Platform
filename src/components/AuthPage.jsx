import { useEffect, useState } from 'react'
import { useLang } from '../i18n'
import Navbar from './Navbar'
import Footer from './Footer'
import BottomBar from './BottomBar'
import ChatBot from './ChatBot'
import { toast } from '../lib/toast'
import {
  authReady,
  currentSession,
  signInAccount,
  signUpAccount,
  resendConfirmation,
  authErrorText,
} from '../lib/auth'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const PHONE_RE = /^01[0125]\d{8}$/

const GOVERNORATES = [
  'القاهرة', 'الجيزة', 'الإسكندرية', 'الدقهلية', 'الشرقية', 'المنوفية',
  'القليوبية', 'البحيرة', 'الغربية', 'بورسعيد', 'دمياط', 'الإسماعيلية',
  'السويس', 'كفر الشيخ', 'الفيوم', 'بني سويف', 'المنيا', 'أسيوط',
  'سوهاج', 'قنا', 'الأقصر', 'أسوان', 'البحر الأحمر', 'الوادي الجديد',
  'مطروح', 'شمال سيناء', 'جنوب سيناء',
]

function AuthPage({ mode }) {
  const { t, lang } = useLang()
  const ar = lang === 'ar'
  const isSignup = mode === 'signup'

  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [governorate, setGovernorate] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [show, setShow] = useState(false)
  const [terms, setTerms] = useState(false)
  const [error, setError] = useState('')
  const [info, setInfo] = useState('')
  const [busy, setBusy] = useState(false)
  /* the address the confirmation link went to; while it is set the card shows
     the check-your-email panel instead of the form */
  const [sentTo, setSentTo] = useState('')
  const [needsConfirm, setNeedsConfirm] = useState(false)

  useEffect(() => {
    document.title = `${isSignup ? t('إنشاء حساب') : t('تسجيل الدخول')} | ميدكير`
  }, [isSignup, ar])

  useEffect(() => {
    currentSession()
      .then((session) => {
        if (session) window.location.replace('/account')
      })
      .catch(() => {})
  }, [])

  const problem = () => {
    if (!authReady()) return t('تسجيل الدخول مش متظبط حاليًا.')
    if (isSignup && name.trim().length < 3) return t('اكتب اسمك بالكامل.')
    if (isSignup && !PHONE_RE.test(phone.replace(/\D/g, ''))) {
      return t('رقم الموبايل لازم يبدأ بـ 01 ويكون 11 رقم.')
    }
    if (isSignup && !governorate) return t('اختار المحافظة.')
    if (!EMAIL_RE.test(email.trim())) return t('الإيميل مش صحيح.')
    if (password.length < 8) return t('كلمة السر لازم 8 حروف على الأقل.')
    if (isSignup && password !== confirm) return t('كلمتين السر مش زي بعض.')
    if (isSignup && !terms) return t('لازم توافق على سياسة الخصوصية الأول.')
    return ''
  }

  const submit = async (event) => {
    event.preventDefault()
    setError('')
    setInfo('')

    const bad = problem()
    if (bad) {
      setError(bad)
      return
    }

    setBusy(true)
    try {
      if (isSignup) {
        const data = await signUpAccount({
          name: name.trim(),
          phone: phone.replace(/\D/g, ''),
          governorate,
          email: email.trim(),
          password,
        })
        /* a session comes back only when the project does not ask for a
           confirmed email; otherwise the account waits for the link */
        if (data && data.session) {
          window.location.replace('/account')
          return
        }
        const created = data && data.user
        if (created && Array.isArray(created.identities) && created.identities.length === 0) {
          setError(t('الإيميل ده مسجل عندنا بالفعل. جرب تدخل.'))
          return
        }
        setPassword('')
        setConfirm('')
        setSentTo(email.trim())
      } else {
        await signInAccount(email.trim(), password)
        toast.success(t('تم تسجيل الدخول'))
        window.location.replace('/account')
        return
      }
    } catch (err) {
      const code = String((err && (err.code || err.message)) || '').toLowerCase()
      setNeedsConfirm(code.includes('email_not_confirmed') || code.includes('email not confirmed'))
      setError(authErrorText(err, ar))
    } finally {
      setBusy(false)
    }
  }

  const resend = async (address) => {
    setError('')
    setBusy(true)
    try {
      await resendConfirmation(address)
      toast.success(t('بعتنالك الإيميل تاني'), t('بص في الـ Spam لو مش لاقيه.'))
    } catch (err) {
      setError(authErrorText(err, ar))
    } finally {
      setBusy(false)
    }
  }

  if (sentTo) {
    return (
      <div className="app" dir={ar ? 'rtl' : 'ltr'} lang={lang}>
        <Navbar />

        <main className="auth-page">
          <div className="auth-card auth-sent">
            <h1 className="auth-brand">{t('ميدكير')}</h1>
            <span className="auth-sent-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" focusable="false">
                <rect x="2.6" y="4.8" width="18.8" height="14.4" rx="2.6" fill="none" stroke="currentColor" strokeWidth="1.7" />
                <path d="M3.4 6.6l7.6 5.6a1.7 1.7 0 0 0 2 0l7.6-5.6" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
              </svg>
            </span>
            <h2>{t('اتأكد من إيميلك')}</h2>
            <p className="auth-sent-to" dir="ltr">{sentTo}</p>
            <p className="auth-sent-note">
              {t('بعتنا لينك تفعيل على الإيميل ده. افتح الرسالة واضغط على اللينك، وبعدها ادخل بحسابك. لو مش لاقيها بص في الـ Spam.')}
            </p>

            {error && <p className="auth-error">{error}</p>}

            <button
              type="button"
              className="auth-submit"
              onClick={() => resend(sentTo)}
              disabled={busy}
            >
              {busy ? t('لحظة...') : t('ابعت الإيميل تاني')}
            </button>

            <a className="auth-back" href="/login">
              {t('فعّلت الإيميل؟ سجل الدخول')}
            </a>
          </div>
        </main>

        <Footer />
        <BottomBar />
        <ChatBot />
      </div>
    )
  }

  return (
    <div className="app" dir={ar ? 'rtl' : 'ltr'} lang={lang}>
      <Navbar />

      <main className="auth-page">
        <form className="auth-card" onSubmit={submit} noValidate>
          <h1 className="auth-brand">{t('ميدكير')}</h1>
          <p className="auth-lead">
            {isSignup
              ? t('أنشئ حساباً للبحث عن الخدمات وحجزها')
              : t('ادخل بحسابك لمتابعة حجوزاتك')}
          </p>

          <div className="auth-tabs" role="tablist">
            <a href="/login" className={isSignup ? '' : 'active'} role="tab" aria-selected={!isSignup}>
              {t('تسجيل الدخول')}
            </a>
            <a href="/signup" className={isSignup ? 'active' : ''} role="tab" aria-selected={isSignup}>
              {t('حساب جديد')}
            </a>
          </div>

          {isSignup && (
            <>
              <label className="auth-field">
                <span>
                  {t('الاسم بالكامل')} <b className="req">*</b>
                </span>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  autoComplete="name"
                  placeholder={t('مثال: أحمد محمد علي')}
                  required
                />
              </label>

              <div className="auth-row">
                <label className="auth-field">
                  <span>
                    {t('رقم الموبايل')} <b className="req">*</b>
                  </span>
                  <input
                    type="tel"
                    inputMode="numeric"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    autoComplete="tel"
                    placeholder="01012345678"
                    required
                  />
                </label>

                <label className="auth-field">
                  <span>
                    {t('المحافظة')} <b className="req">*</b>
                  </span>
                  <select value={governorate} onChange={(e) => setGovernorate(e.target.value)}>
                    <option value="">{t('اختار المحافظة')}</option>
                    {GOVERNORATES.map((g) => (
                      <option key={g} value={g}>{g}</option>
                    ))}
                  </select>
                </label>
              </div>
            </>
          )}

          <label className="auth-field">
            <span>
              {t('البريد الإلكتروني')} <b className="req">*</b>
            </span>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              placeholder="name@example.com"
              required
            />
          </label>

          <div className="auth-field">
            <span>
              {t('كلمة السر')} <b className="req">*</b>
            </span>
            <div className="auth-pass">
              <input
                type={show ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete={isSignup ? 'new-password' : 'current-password'}
                placeholder={isSignup ? t('8 أحرف على الأقل (حروف وأرقام)') : ''}
                required
              />
              <button type="button" onClick={() => setShow(!show)}>
                {show ? t('إخفاء') : t('إظهار')}
              </button>
            </div>
          </div>

          {isSignup && (
            <>
              <div className="auth-field">
                <span>
                  {t('تأكيد كلمة السر')} <b className="req">*</b>
                </span>
                <div className="auth-pass">
                  <input
                    type={show ? 'text' : 'password'}
                    value={confirm}
                    onChange={(e) => setConfirm(e.target.value)}
                    autoComplete="new-password"
                    required
                  />
                </div>
              </div>

              <label className="auth-terms">
                <input
                  type="checkbox"
                  checked={terms}
                  onChange={(e) => setTerms(e.target.checked)}
                />
                <span>
                  {t('أوافق على')}{' '}
                  <a href="/privacy" target="_blank" rel="noreferrer">
                    {t('سياسة الخصوصية')}
                  </a>{' '}
                  {t('وأفهم إن بياناتي بتتحفظ عشان الخدمة تشتغل.')}
                </span>
              </label>
            </>
          )}

          <p className="auth-lock">
            <span aria-hidden="true">🔒</span>{' '}
            {t('بياناتك محمية ومش بتتشارك غير مع الفريق اللي بيقدم الخدمة.')}
          </p>

          {error && <p className="auth-error">{error}</p>}
          {info && <p className="auth-info">{info}</p>}

          {needsConfirm && (
            <button
              type="button"
              className="auth-resend"
              onClick={() => resend(email.trim())}
              disabled={busy || !email.trim()}
            >
              {t('ابعت إيميل التفعيل تاني')}
            </button>
          )}

          <button type="submit" className="auth-submit" disabled={busy}>
            {busy
              ? t('لحظة...')
              : isSignup
                ? t('إنشاء الحساب')
                : t('تسجيل الدخول')}
          </button>

          <a className="auth-back" href="/">
            {t('العودة إلى الصفحة الرئيسية')}
          </a>
        </form>
      </main>

      <Footer />
      <BottomBar />
      <ChatBot />
    </div>
  )
}

export default AuthPage
