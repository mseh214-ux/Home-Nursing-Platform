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
  authErrorText,
} from '../lib/auth'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const PHONE_RE = /^01[0125]\d{8}$/

function AuthPage({ mode }) {
  const { t, lang } = useLang()
  const ar = lang === 'ar'
  const isSignup = mode === 'signup'

  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [terms, setTerms] = useState(false)
  const [error, setError] = useState('')
  const [info, setInfo] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    document.title = `${isSignup ? t('إنشاء حساب') : t('تسجيل الدخول')} | ميدكير`
  }, [isSignup, ar])

  useEffect(() => {
    currentSession()
      .then((session) => {
        if (session) window.location.replace('/settings')
      })
      .catch(() => {})
  }, [])

  const problem = () => {
    if (!authReady()) return t('تسجيل الدخول مش متظبط حاليًا.')
    if (isSignup && name.trim().length < 3) return t('اكتب اسمك بالكامل.')
    if (isSignup && !PHONE_RE.test(phone.replace(/\D/g, ''))) {
      return t('رقم الموبايل لازم يبدأ بـ 01 ويكون 11 رقم.')
    }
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
          email: email.trim(),
          password,
        })
        if (data && data.session) {
          toast.success(t('تم إنشاء الحساب'), t('أهلًا بيك في ميدكير'))
          window.location.replace('/settings')
          return
        }
        setInfo(t('بعتنالك إيميل تأكيد. افتحه وفعّل حسابك وبعدها ادخل.'))
      } else {
        await signInAccount(email.trim(), password)
        toast.success(t('تم تسجيل الدخول'))
        window.location.replace('/settings')
        return
      }
    } catch (err) {
      setError(authErrorText(err, ar))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="app" dir={ar ? 'rtl' : 'ltr'} lang={lang}>
      <Navbar />

      <main className="auth-page">
        <form className="auth-card" onSubmit={submit} noValidate>
          <h1>{isSignup ? t('إنشاء حساب') : t('تسجيل الدخول')}</h1>
          <p className="auth-lead">
            {isSignup
              ? t('حسابك بيخليك تتابع طلباتك وتشوف تاريخك بسهولة.')
              : t('ادخل بإيميلك وكلمة السر.')}
          </p>

          {isSignup && (
            <>
              <label className="auth-field">
                <span>{t('الاسم بالكامل')}</span>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  autoComplete="name"
                  required
                />
              </label>

              <label className="auth-field">
                <span>{t('رقم الموبايل')}</span>
                <input
                  type="tel"
                  inputMode="numeric"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  autoComplete="tel"
                  placeholder="01xxxxxxxxx"
                  required
                />
              </label>
            </>
          )}

          <label className="auth-field">
            <span>{t('البريد الإلكتروني')}</span>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              required
            />
          </label>

          <label className="auth-field">
            <span>{t('كلمة السر')}</span>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete={isSignup ? 'new-password' : 'current-password'}
              required
            />
          </label>

          {isSignup && (
            <>
              <label className="auth-field">
                <span>{t('تأكيد كلمة السر')}</span>
                <input
                  type="password"
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                  autoComplete="new-password"
                  required
                />
              </label>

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

          {error && <p className="auth-error">{error}</p>}
          {info && <p className="auth-info">{info}</p>}

          <button type="submit" className="main-button" disabled={busy}>
            {busy
              ? t('لحظة...')
              : isSignup
                ? t('إنشاء الحساب')
                : t('تسجيل الدخول')}
          </button>

          <p className="auth-switch">
            {isSignup ? (
              <>
                {t('عندك حساب بالفعل؟')}{' '}
                <a href="/login">{t('ادخل')}</a>
              </>
            ) : (
              <>
                {t('معندكش حساب؟')}{' '}
                <a href="/signup">{t('اعمل حساب')}</a>
              </>
            )}
          </p>
        </form>
      </main>

      <Footer />
      <BottomBar />
      <ChatBot />
    </div>
  )
}

export default AuthPage
