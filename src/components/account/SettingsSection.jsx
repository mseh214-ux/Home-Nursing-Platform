import { useState } from 'react'
import { useLang } from '../../i18n'
import { toast } from '../../lib/toast'
import { supabase } from '../../lib/supabase'
import { signOutAccount } from '../../lib/auth'
import { fetchProfile } from '../../lib/profile'
import { myBookings } from '../../lib/bookings'

function SettingsSection({ user, ar, onSignOut }) {
  const L = (a, e) => (ar ? a : e)
  const { lang, setLang } = useLang()
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [busy, setBusy] = useState(false)

  const changePassword = async (event) => {
    event.preventDefault()
    if (password.length < 8) {
      toast.error(L('كلمة السر لازم 8 حروف على الأقل', 'Password must be at least 8 characters'))
      return
    }
    if (password !== confirm) {
      toast.error(L('كلمتين السر مش زي بعض', 'Passwords do not match'))
      return
    }
    if (!supabase) return
    setBusy(true)
    try {
      const { error } = await supabase.auth.updateUser({ password })
      if (error) throw error
      setPassword('')
      setConfirm('')
      toast.success(L('كلمة السر اتغيرت', 'Password changed'))
    } catch (err) {
      toast.error(L('مقدرناش نغير كلمة السر', 'Could not change the password'))
    } finally {
      setBusy(false)
    }
  }

  const exportData = async () => {
    try {
      const [profile, bookings] = await Promise.all([
        fetchProfile(user.id).catch(() => null),
        myBookings().catch(() => []),
      ])
      const payload = {
        exported_at: new Date().toISOString(),
        account: { email: user.email, id: user.id },
        profile,
        bookings,
      }
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = 'medcare-account.json'
      a.click()
      URL.revokeObjectURL(url)
      toast.success(L('تم تنزيل نسخة من بياناتك', 'Your data is downloaded'))
    } catch (err) {
      toast.error(L('التنزيل فشل', 'Export failed'))
    }
  }

  const signOutEverywhere = async () => {
    try {
      if (supabase) await supabase.auth.signOut({ scope: 'global' })
    } catch (err) {
      /* fall through to the local sign out */
    }
    await signOutAccount()
    onSignOut()
  }

  return (
    <>
      <section className="account-card">
        <h2>{L('كلمة السر', 'Password')}</h2>
        <form className="profile-form" onSubmit={changePassword} noValidate>
          <label className="auth-field">
            <span>{L('كلمة السر الجديدة', 'New password')}</span>
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" />
          </label>
          <label className="auth-field">
            <span>{L('تأكيد كلمة السر', 'Confirm password')}</span>
            <input type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" />
          </label>
          <div className="profile-actions">
            <button type="submit" className="main-button" disabled={busy}>
              {busy ? L('بيتحفظ…', 'Saving…') : L('تغيير كلمة السر', 'Change password')}
            </button>
          </div>
        </form>
      </section>

      <section className="account-card">
        <h2>{L('اللغة', 'Language')}</h2>
        <div className="dash-tabs">
          <button type="button" className={`dash-tab${lang === 'ar' ? ' active' : ''}`} onClick={() => setLang('ar')}>
            {L('العربية', 'Arabic')}
          </button>
          <button type="button" className={`dash-tab${lang === 'en' ? ' active' : ''}`} onClick={() => setLang('en')}>
            English
          </button>
        </div>
      </section>

      <section className="account-card">
        <h2>{L('بياناتك وأمانك', 'Your data and security')}</h2>
        <p className="account-note">
          {L('تقدر تنزّل نسخة من بياناتك، أو تسجل خروجك من كل الأجهزة.',
             'You can download a copy of your data, or sign out of every device.')}
        </p>
        <div className="profile-actions">
          <button type="button" className="account-ghost" onClick={exportData}>
            {L('تنزيل نسخة من بياناتي', 'Download my data')}
          </button>
          <button type="button" className="account-ghost" onClick={signOutEverywhere}>
            {L('تسجيل الخروج من كل الأجهزة', 'Sign out everywhere')}
          </button>
        </div>
      </section>

      <section className="account-card">
        <h2>{L('سياسة الخصوصية', 'Privacy')}</h2>
        <p className="account-note">
          {L('كل بياناتك محفوظة على حسابك، وبتشوفها انت بس. تقدر تراجع سياسة الخصوصية في أي وقت.',
             'Your data lives on your account and only you can see it. You can read the privacy policy any time.')}
        </p>
        <a className="account-ghost" href="/privacy">{L('سياسة الخصوصية', 'Privacy policy')}</a>
      </section>
    </>
  )
}

export default SettingsSection
