import { useState } from 'react'
import { supabase } from '../lib/supabase.js'
import { useLang } from '../i18n'
import { toast } from '../lib/toast'

function Admin() {
  const { t, lang } = useLang()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState('')

  async function handleLogin(e) {
    e.preventDefault()
    setLoading(true)
    setMessage('')

    if (!supabase) {
      setMessage(t('تسجيل الدخول غير مهيأ حاليًا. تواصل مع مسؤول الموقع.'))
      toast.error(t('لوحة الإدارة'), t('تسجيل الدخول غير مهيأ حاليًا. تواصل مع مسؤول الموقع.'))
      setLoading(false)
      return
    }

    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    })

    if (error) {
      setMessage(t('البريد الإلكتروني أو كلمة المرور غير صحيحة'))
      toast.error(t('البريد الإلكتروني أو كلمة المرور غير صحيحة'))
    } else {
      setMessage(t('تم تسجيل الدخول بنجاح'))
      toast.success(t('تم تسجيل الدخول بنجاح'))
    }

    setLoading(false)
  }

  return (
    <section className="admin-login" dir={lang === 'ar' ? 'rtl' : 'ltr'}>
      <div className="admin-login-box">
        <h2>{t('لوحة الإدارة')}</h2>
        <p>{t('تسجيل دخول المسؤول')}</p>

        <form onSubmit={handleLogin}>
          <input
            type="email"
            placeholder={t('البريد الإلكتروني')}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />

          <input
            type="password"
            placeholder={t('كلمة المرور')}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />

          <button type="submit" disabled={loading}>
            {loading ? t('جاري تسجيل الدخول...') : t('تسجيل الدخول')}
          </button>
        </form>

        {message && <p>{message}</p>}
      </div>
    </section>
  )
}

export default Admin