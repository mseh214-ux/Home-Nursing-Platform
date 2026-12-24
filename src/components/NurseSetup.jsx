import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase.js'
import { toast } from '../lib/toast'

/* رابط إعداد الحساب: بيتفتح مرة واحدة، بصلاحية قصيرة، والممرضة بتحدد باسوردها بنفسها */
function NurseSetup() {
  const [token, setToken] = useState('')
  const [info, setInfo] = useState(null)
  const [loading, setLoading] = useState(true)
  const [pass, setPass] = useState('')
  const [pass2, setPass2] = useState('')
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(false)

  useEffect(() => {
    document.title = 'إعداد حساب الممرض | ميدكير'
    const value = new URLSearchParams(window.location.search).get('token') || ''
    setToken(value)
    if (!supabase || !value) { setLoading(false); return }
    supabase.rpc('nurse_setup_info', { p_token: value })
      .then(({ data, error }) => setInfo(error ? { valid: false, reason: 'error' } : data))
      .finally(() => setLoading(false))
  }, [])

  const submit = async (event) => {
    event.preventDefault()
    if (pass.length < 8) { toast.error('الباسورد لازم 8 حروف على الأقل'); return }
    if (pass !== pass2) { toast.error('الباسوردين مش زي بعض'); return }
    setBusy(true)
    try {
      const { error } = await supabase.rpc('nurse_setup_consume', { p_token: token, p_password: pass })
      if (error) throw error
      setDone(true)
      setPass('')
      setPass2('')
    } catch (err) {
      const msg = String(err.message || err)
      toast.error(
        msg.includes('token-used') ? 'الرابط ده اتستخدم قبل كده'
          : msg.includes('token-expired') ? 'الرابط انتهت صلاحيته، اطلب رابط جديد'
            : msg.includes('account-disabled') ? 'الحساب موقوف'
              : 'مش قادر أحفظ الباسورد',
        msg,
      )
    } finally {
      setBusy(false)
    }
  }

  if (loading) return <div className="nurse-page"><div className="nurse-card"><p className="account-note">بنتحقق من الرابط…</p></div></div>

  if (done) {
    return (
      <div className="nurse-page">
        <div className="nurse-card">
          <h1>الباسورد اتظبط</h1>
          <p className="account-note">تقدر تدخل دلوقتي من بوابة الممرض بالإيميل والباسورد اللي اخترتهم.</p>
          <a className="main-button" href="/nurse" style={{ textAlign: 'center' }}>دخول بوابة الممرض</a>
        </div>
      </div>
    )
  }

  if (!info || !info.valid) {
    const reason = info && info.reason
    return (
      <div className="nurse-page">
        <div className="nurse-card">
          <h1>الرابط مش صالح</h1>
          <p className="account-note">
            {reason === 'used' ? 'الرابط ده اتستخدم قبل كده. اطلب من الإدارة رابط جديد.'
              : reason === 'expired' ? 'الرابط انتهت صلاحيته. اطلب من الإدارة رابط جديد.'
                : reason === 'disabled' ? 'الحساب موقوف حاليًا. كلّم الإدارة.'
                  : 'الرابط غلط أو ناقص. اتأكد إنك فتحت الرابط كامل من الرسالة.'}
          </p>
          <a className="account-ghost" href="/nurse" style={{ textAlign: 'center' }}>بوابة الممرض</a>
        </div>
      </div>
    )
  }

  return (
    <div className="nurse-page">
      <div className="nurse-card">
        <h1>أهلاً {info.nurse_name}</h1>
        <p className="account-note">
          حدد باسورد لحسابك (<span dir="ltr">{info.email}</span>). الرابط ده بيتستخدم مرة واحدة بس.
        </p>
        <form className="profile-form" onSubmit={submit}>
          <label className="auth-field">
            <span>الباسورد الجديد</span>
            <input type="password" dir="ltr" value={pass} onChange={(e) => setPass(e.target.value)} autoComplete="new-password" />
          </label>
          <label className="auth-field">
            <span>تأكيد الباسورد</span>
            <input type="password" dir="ltr" value={pass2} onChange={(e) => setPass2(e.target.value)} autoComplete="new-password" />
          </label>
          <button type="submit" className="main-button" disabled={busy}>
            {busy ? 'بيتحفظ…' : 'حفظ الباسورد والدخول'}
          </button>
        </form>
      </div>
    </div>
  )
}

export default NurseSetup
