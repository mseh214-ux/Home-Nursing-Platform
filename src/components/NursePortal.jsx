import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase.js'
import { toast } from '../lib/toast'
import { MedicalFilePanel } from './AdminMedical'

/* بوابة الممرضة: بتدخل بإيميل وباسورد، وبتشوف بس المرضى اللي حجوزاتهم مسندة لها.
   الصلاحية نفسها مفروضة في الداتابيز، فلو حد فتح غيرهم مش هيلاقي حاجة. */
function NursePortal() {
  const [ready, setReady] = useState(false)
  const [session, setSession] = useState(null)
  const [me, setMe] = useState(null)
  const [meLoading, setMeLoading] = useState(false)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [patients, setPatients] = useState([])
  const [patientsLoading, setPatientsLoading] = useState(false)
  const [selected, setSelected] = useState(null)
  const [newPass, setNewPass] = useState('')
  const [newPass2, setNewPass2] = useState('')

  useEffect(() => {
    document.title = 'بوابة الممرض | ميدكير'
    if (!supabase) { setReady(true); return }
    supabase.auth.getSession().then(({ data }) => {
      setSession(data ? data.session : null)
      setReady(true)
    })
    const { data: sub } = supabase.auth.onAuthStateChange((_event, next) => setSession(next))
    return () => { if (sub && sub.subscription) sub.subscription.unsubscribe() }
  }, [])

  useEffect(() => {
    if (!session) { setMe(null); setPatients([]); return }
    setMeLoading(true)
    supabase.rpc('nurse_me')
      .then(({ data, error }) => {
        if (error) { setMe(null); return }
        setMe(data)
      })
      .finally(() => setMeLoading(false))
  }, [session])

  const loadPatients = () => {
    if (!session) return
    setPatientsLoading(true)
    supabase.rpc('nurse_patients_list')
      .then(({ data }) => setPatients(data || []))
      .finally(() => setPatientsLoading(false))
  }

  useEffect(() => {
    if (me && me.is_nurse && !me.disabled && !me.must_change_password) loadPatients()
  }, [me])

  const signIn = async (event) => {
    event.preventDefault()
    if (!supabase) return
    setBusy(true)
    try {
      const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
      if (error) throw error
    } catch (err) {
      toast.error('الدخول مش ناجح', 'تأكد من الإيميل والباسورد')
    } finally {
      setBusy(false)
    }
  }

  const changePassword = async (event) => {
    event.preventDefault()
    if (newPass.length < 8) { toast.error('الباسورد لازم 8 حروف على الأقل'); return }
    if (newPass !== newPass2) { toast.error('الباسوردين مش زي بعض'); return }
    setBusy(true)
    try {
      const { error } = await supabase.auth.updateUser({ password: newPass })
      if (error) throw error
      await supabase.rpc('nurse_password_done')
      setNewPass('')
      setNewPass2('')
      const { data } = await supabase.rpc('nurse_me')
      setMe(data)
      toast.success('الباسورد اتغير')
    } catch (err) {
      toast.error('مش قادر أغيّر الباسورد', String(err.message || err))
    } finally {
      setBusy(false)
    }
  }

  const signOut = async () => {
    await supabase.auth.signOut()
    setSession(null)
    setSelected(null)
  }

  if (!ready) return <div className="nurse-page"><p className="account-note">بيتحمّل…</p></div>

  if (!supabase) {
    return <div className="nurse-page"><p className="account-note">Supabase مش متظبط.</p></div>
  }

  if (!session) {
    return (
      <div className="nurse-page">
        <div className="nurse-card">
          <h1>بوابة الممرض</h1>
          <p className="account-note">ادخل بالإيميل والباسورد اللي الإدارة سلّمتهم لك.</p>
          <form className="profile-form" onSubmit={signIn}>
            <label className="auth-field">
              <span>الإيميل</span>
              <input type="email" dir="ltr" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" />
            </label>
            <label className="auth-field">
              <span>الباسورد</span>
              <input type="password" dir="ltr" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" />
            </label>
            <button type="submit" className="main-button" disabled={busy}>
              {busy ? 'بيدخل…' : 'دخول'}
            </button>
          </form>
        </div>
      </div>
    )
  }

  if (meLoading) return <div className="nurse-page"><p className="account-note">بنجيب حسابك…</p></div>

  if (!me || !me.is_nurse) {
    return (
      <div className="nurse-page">
        <div className="nurse-card">
          <h1>الحساب ده مش حساب ممرض</h1>
          <p className="account-note">اطلب من الإدارة إنها تنشئ لك حساب ممرض من لوحة الفريق.</p>
          <button type="button" className="main-button" onClick={signOut}>خروج</button>
        </div>
      </div>
    )
  }

  if (me.disabled) {
    return (
      <div className="nurse-page">
        <div className="nurse-card">
          <h1>الحساب موقوف</h1>
          <p className="account-note">حسابك متوقف دلوقتي. كلّم الإدارة لو ده مش مقصود.</p>
          <button type="button" className="main-button" onClick={signOut}>خروج</button>
        </div>
      </div>
    )
  }

  if (me.must_change_password) {
    return (
      <div className="nurse-page">
        <div className="nurse-card">
          <h1>غيّر الباسورد</h1>
          <p className="account-note">
            أهلاً {me.nurse_name}. لازم تغيّر الباسورد المؤقت قبل ما تبدأ.
          </p>
          <form className="profile-form" onSubmit={changePassword}>
            <label className="auth-field">
              <span>الباسورد الجديد</span>
              <input type="password" dir="ltr" value={newPass} onChange={(e) => setNewPass(e.target.value)} autoComplete="new-password" />
            </label>
            <label className="auth-field">
              <span>تأكيد الباسورد</span>
              <input type="password" dir="ltr" value={newPass2} onChange={(e) => setNewPass2(e.target.value)} autoComplete="new-password" />
            </label>
            <button type="submit" className="main-button" disabled={busy}>
              {busy ? 'بيتحفظ…' : 'حفظ الباسورد'}
            </button>
          </form>
        </div>
      </div>
    )
  }

  return (
    <div className="nurse-page nurse-wide">
      <header className="nurse-head">
        <div>
          <h1>بوابة الممرض</h1>
          <p className="account-note">{me.nurse_name} · <span dir="ltr">{me.email}</span></p>
        </div>
        <button type="button" className="account-ghost" onClick={signOut}>خروج</button>
      </header>

      {selected ? (
        <div className="nurse-file">
          <button type="button" className="account-ghost" onClick={() => setSelected(null)}>← رجوع للمرضى</button>
          <MedicalFilePanel patientId={selected.patient_id} patientName={selected.patient_name} onClose={() => setSelected(null)} source="nurse" />
        </div>
      ) : (
        <>
          <h2 className="nurse-sub">مرضاي ({patients.length})</h2>
          {patientsLoading ? (
            <p className="account-note">بنجيب المرضى…</p>
          ) : patients.length === 0 ? (
            <p className="account-note">مفيش مرضى مسندين لك دلوقتي.</p>
          ) : (
            <ul className="nurse-patients">
              {patients.map((row) => (
                <li key={row.patient_id}>
                  <button type="button" className="nurse-patient" onClick={() => setSelected(row)}>
                    <strong>{row.patient_name || 'بدون اسم'}</strong>
                    <small>{row.phone || ''}</small>
                    {row.next_visit && <small>أقرب زيارة: <span dir="ltr">{row.next_visit}</span></small>}
                    {row.allergies && <em>حساسية: {row.allergies}</em>}
                    <span className={`med-badge ${row.status}`}>{row.status === 'complete' ? `ملف مكتمل ${row.completeness}%` : `ملف ناقص ${row.completeness}%`}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  )
}

export default NursePortal
