import { useEffect, useState } from 'react'
import { useLang } from '../i18n'
import { recoverySession, requestPasswordReset, setNewPassword } from '../lib/auth'

/* صفحتين: «نسيت كلمة السر» (بيبعت لينك) و«كلمة سر جديدة» (اللي اللينك بيفتحها).
   الرسالة بعد الإرسال محايدة عشان ما نأكدش لمين الإيميل مسجل. */
export default function PasswordReset({ mode = 'request' }) {
  const { t, lang } = useLang()
  const ar = lang === 'ar'

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [busy, setBusy] = useState(false)
  const [sent, setSent] = useState(false)
  const [done, setDone] = useState(false)
  const [error, setError] = useState('')
  const [checking, setChecking] = useState(mode === 'reset')
  const [hasSession, setHasSession] = useState(false)

  useEffect(() => {
    if (mode !== 'reset') return undefined
    let alive = true
    recoverySession()
      .then((session) => {
        if (!alive) return
        setHasSession(Boolean(session))
        setChecking(false)
      })
      .catch(() => {
        if (!alive) return
        setHasSession(false)
        setChecking(false)
      })
    return () => {
      alive = false
    }
  }, [mode])

  async function sendLink(event) {
    event.preventDefault()
    if (busy) return
    const value = email.trim()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
      setError(t('اكتب إيميل صحيح'))
      return
    }
    setBusy(true)
    setError('')
    try {
      await requestPasswordReset(value)
      setSent(true)
    } catch (e) {
      setError(t('مقدرناش نبعت اللينك دلوقتي. جرب تاني بعد شوية.'))
    }
    setBusy(false)
  }

  async function savePassword(event) {
    event.preventDefault()
    if (busy) return
    if (password.length < 8) {
      setError(t('كلمة السر لازم 8 حروف على الأقل'))
      return
    }
    if (password !== confirm) {
      setError(t('كلمتين السر مش متطابقين'))
      return
    }
    setBusy(true)
    setError('')
    try {
      await setNewPassword(password)
      setDone(true)
    } catch (e) {
      setError(t('مقدرناش نغيّر كلمة السر. اللينك ممكن يكون انتهى — اطلب لينك جديد.'))
    }
    setBusy(false)
  }

  const shell = (children) => (
    <div className="app" dir={ar ? 'rtl' : 'ltr'} lang={lang}>
      <main className="auth-page">
        <div className="auth-card">
          <h1 className="auth-brand">{t('ميدكير')}</h1>
          {children}
        </div>
      </main>
    </div>
  )

  if (mode === 'request') {
    if (sent) {
      return shell(
        <>
          <h2>{t('شوف إيميلك')}</h2>
          <p className="auth-sent-note">
            {t('لو الإيميل ده مسجل عندنا، هيوصلك لينك تغيّر منه كلمة السر. اللينك صالح لمدة ساعة. لو مش لاقيه بص في الـ Spam.')}
          </p>
          <a className="auth-submit" href="/login">{t('رجوع لتسجيل الدخول')}</a>
        </>,
      )
    }
    return shell(
      <form onSubmit={sendLink} noValidate>
        <h2>{t('نسيت كلمة السر')}</h2>
        <p className="auth-sent-note">{t('اكتب إيميلك وهنبعتلك لينك تعمل بيه كلمة سر جديدة.')}</p>
        <label className="auth-field">
          <span>{t('البريد الإلكتروني')} <b className="req">*</b></span>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
            placeholder="name@example.com"
            required
          />
        </label>
        {error && <p className="auth-error">{error}</p>}
        <button type="submit" className="auth-submit" disabled={busy}>
          {busy ? t('بيبعت...') : t('ابعت لينك')}
        </button>
        <p className="auth-alt">
          <a href="/login">{t('رجوع لتسجيل الدخول')}</a>
        </p>
      </form>,
    )
  }

  if (checking) {
    return shell(<p className="auth-sent-note">{t('بنتأكد من اللينك...')}</p>)
  }

  if (done) {
    return shell(
      <>
        <h2>{t('كلمة السر اتغيرت')}</h2>
        <p className="auth-sent-note">{t('تقدر تدخل دلوقتي بكلمة السر الجديدة.')}</p>
        <a className="auth-submit" href="/login">{t('تسجيل الدخول')}</a>
      </>,
    )
  }

  if (!hasSession) {
    return shell(
      <>
        <h2>{t('اللينك مش صالح')}</h2>
        <p className="auth-error">{t('اللينك ده انتهت صلاحيته أو اتستخدم قبل كده. اطلب لينك جديد وهتلاقيه على إيميلك.')}</p>
        <a className="auth-submit" href="/forgot-password">{t('اطلب لينك جديد')}</a>
      </>,
    )
  }

  return shell(
    <form onSubmit={savePassword} noValidate>
      <h2>{t('كلمة سر جديدة')}</h2>
      <label className="auth-field">
        <span>{t('كلمة السر الجديدة')} <b className="req">*</b></span>
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete="new-password"
          placeholder={t('8 حروف على الأقل')}
          required
        />
      </label>
      <label className="auth-field">
        <span>{t('تأكيد كلمة السر')} <b className="req">*</b></span>
        <input
          type="password"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          autoComplete="new-password"
          required
        />
      </label>
      {error && <p className="auth-error">{error}</p>}
      <button type="submit" className="auth-submit" disabled={busy}>
        {busy ? t('بيحفظ...') : t('احفظ كلمة السر')}
      </button>
    </form>,
  )
}
