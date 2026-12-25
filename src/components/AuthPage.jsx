import { useEffect, useState } from 'react'
import { useLang } from '../i18n'
import Footer from './Footer'
import { toast } from '../lib/toast'
import {
  authReady,
  currentSession,
  signInAccount,
  signUpAccount,
  resendConfirmation,
  verifySignupCode,
  authErrorText,
  signOutAccount,
} from '../lib/auth'
import { myAccountStatus } from '../lib/accounts'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const PHONE_RE = /^01[0125]\d{8}$/

import { GOVERNORATES } from '../data/egypt'
import AreaField from './AreaField'
import Select from './Select'

function AuthPage({ mode }) {
  const { t, lang } = useLang()
  const ar = lang === 'ar'
  const isSignup = mode === 'signup'

  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [governorate, setGovernorate] = useState('')
  const [area, setArea] = useState('')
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
  const [code, setCode] = useState('')
  const [needsConfirm, setNeedsConfirm] = useState(false)

  useEffect(() => {
    document.title = `${isSignup ? t('إنشاء حساب') : t('تسجيل الدخول')} | ميدكير`
  }, [isSignup, ar])

  useEffect(() => {
    currentSession()
      .then((session) => {
        if (session) window.location.replace('/')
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
          area,
          email: email.trim(),
          password,
        })
        /* a session comes back only when the project does not ask for a
           confirmed email; otherwise the account waits for the link */
        if (data && data.session) {
          window.location.replace('/')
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

        /* الحساب الموقوف مينفعش يدخل: بنسجّل خروجه على طول وبنقوله السبب */
        if ((await myAccountStatus()) === 'stopped') {
          await signOutAccount()
          setError(t('الحساب ده موقوف. كلمنا على واتساب لو فيه مشكلة.'))
          return
        }

        toast.success(t('تم تسجيل الدخول'))
        window.location.replace('/')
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
      toast.success(t('بعتنالك الكود تاني'), t('بص في الـ Spam لو مش لاقيه.'))
    } catch (err) {
      setError(authErrorText(err, ar))
    } finally {
      setBusy(false)
    }
  }

  const confirmCode = async (event) => {
    event.preventDefault()
    setError('')
    setInfo('')

    const digits = code.replace(/\D/g, '')
    if (digits.length !== 6) {
      setError(t('الكود 6 أرقام.'))
      return
    }

    setBusy(true)
    try {
      await verifySignupCode(sentTo, digits)
      toast.success(t('تم تفعيل حسابك'))
      window.location.replace('/')
    } catch (err) {
      setError(authErrorText(err, ar))
    } finally {
      setBusy(false)
    }
  }

  if (sentTo) {
    return (
      <div className="app" dir={ar ? 'rtl' : 'ltr'} lang={lang}>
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
              {t('بعتنا كود من 6 أرقام على الإيميل ده. اكتب الكود تحت وهنفعّل حسابك على طول. لو مش لاقي الرسالة بص في الـ Spam.')}
            </p>

            <p className="auth-sent-hint">
              {t('ولو الرسالة فيها لينك، اضغط عليه وهيفعّل حسابك على طول من غير كود.')}
            </p>

            <form className="auth-code-form" onSubmit={confirmCode} noValidate>
              <label className="auth-field auth-code-field">
                <span>{t('كود التأكيد')}</span>
                <input
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  pattern="[0-9]*"
                  maxLength={6}
                  dir="ltr"
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="000000"
                  aria-label={t('كود التأكيد')}
                  autoFocus
                />
              </label>

              {error && <p className="auth-error">{error}</p>}
              {info && <p className="auth-info">{info}</p>}

              <button type="submit" className="auth-submit" disabled={busy || code.length !== 6}>
                {busy ? t('لحظة...') : t('تأكيد الحساب')}
              </button>
            </form>

            <button
              type="button"
              className="auth-resend"
              onClick={() => resend(sentTo)}
              disabled={busy}
            >
              {t('ابعت الكود تاني')}
            </button>

            <a className="auth-back" href="/login">
              {t('فعّلت الإيميل؟ سجل الدخول')}
            </a>
          </div>
        </main>

      </div>
    )
  }

  return (
    <div className="app" dir={ar ? 'rtl' : 'ltr'} lang={lang}>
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
                  <Select value={governorate} onChange={(v) => setGovernorate(v)}>
                    <option value="">{t('اختار المحافظة')}</option>
                    {GOVERNORATES.map((g) => (
                      <option key={g} value={g}>{t(g)}</option>
                    ))}
                  </Select>
                </label>

                <AreaField
                  governorate={governorate}
                  value={area}
                  onChange={setArea}
                  label={t('المنطقة')}
                  chooseLabel={t('اختار المنطقة')}
                  placeholder={t('اكتب اسم المنطقة')}
                  otherLabel={t('منطقة تانية')}
                />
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
            <label htmlFor="auth-password">
              {t('كلمة السر')} <b className="req">*</b>
            </label>
            <div className="auth-pass">
              <input
                id="auth-password"
                aria-label={t('كلمة السر')}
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
          {!isSignup && (
            <p className="auth-forgot">
              <a href="/forgot-password">{t('نسيت كلمة السر؟')}</a>
            </p>
          )}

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
            {t('بياناتك محمية، ومحدش بيشوفها غير الفريق اللي بيقدّم الخدمة.')}
          </p>

          {error && <p className="auth-error">{error}</p>}
          {info && <p className="auth-info">{info}</p>}

          {needsConfirm && (
            <button
              type="button"
              className="auth-resend"
              onClick={() => {
                setSentTo(email.trim())
                setCode('')
                setError('')
              }}
              disabled={busy || !email.trim()}
            >
              {t('ادخل كود التفعيل')}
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

    </div>
  )
}

export default AuthPage
