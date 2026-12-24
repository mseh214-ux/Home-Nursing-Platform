import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase.js'
import { toast } from '../lib/toast'

/* حسابات دخول الممرضات: الإدارة بتنشئ الحساب وبتاخد الباسورد المؤقت مرة واحدة
   على الشاشة، ومفيش أي رسالة بتتبعت للممرضة من هنا. */
function AdminNurseAccounts() {
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [formFor, setFormFor] = useState(null)
  const [email, setEmail] = useState('')
  const [busy, setBusy] = useState(false)
  const [created, setCreated] = useState(null)

  const load = () => {
    if (!supabase) { setLoading(false); return }
    setLoading(true)
    supabase.rpc('admin_nurse_accounts_list')
      .then(({ data, error }) => setRows(error ? [] : (data || [])))
      .finally(() => setLoading(false))
  }

  useEffect(() => { load() }, [])

  const create = async (nurseId) => {
    if (!email.trim()) { toast.error('اكتب إيميل الممرضة'); return }
    setBusy(true)
    try {
      const { data, error } = await supabase.rpc('admin_nurse_account_create', {
        p_nurse_id: nurseId,
        p_email: email.trim(),
      })
      if (error) throw error
      setCreated(data)
      setFormFor(null)
      setEmail('')
      load()
    } catch (err) {
      const msg = String(err.message || err)
      toast.error(
        msg.includes('already-has-account') ? 'الممرضة عندها حساب بالفعل'
          : msg.includes('email-taken') ? 'الإيميل ده مستخدم بالفعل'
            : msg.includes('email-invalid') ? 'الإيميل مش صحيح'
              : 'مش قادر أنشئ الحساب',
        msg,
      )
    } finally {
      setBusy(false)
    }
  }

  const newLink = async (nurseId) => {
    setBusy(true)
    try {
      const { data, error } = await supabase.rpc('admin_nurse_account_setup_link', { p_nurse_id: nurseId })
      if (error) throw error
      setCreated(data)
      load()
    } catch (err) {
      const msg = String(err.message || err)
      toast.error(msg.includes('account-disabled') ? 'الحساب موقوف، شغّله الأول' : 'مش قادر أعمل رابط جديد', msg)
    } finally {
      setBusy(false)
    }
  }

  const reset = async (nurseId) => {
    setBusy(true)
    try {
      const { data, error } = await supabase.rpc('admin_nurse_account_reset', { p_nurse_id: nurseId })
      if (error) throw error
      setCreated(data)
      load()
    } catch (err) {
      toast.error('مش قادر أعمل باسورد جديد', String(err.message || err))
    } finally {
      setBusy(false)
    }
  }

  const toggle = async (row) => {
    setBusy(true)
    try {
      const { error } = await supabase.rpc('admin_nurse_account_set', {
        p_nurse_id: row.nurse_id,
        p_disabled: !row.disabled_at,
      })
      if (error) throw error
      toast.success(row.disabled_at ? 'الحساب اتشغّل' : 'الحساب اتوقف')
      load()
    } catch (err) {
      toast.error('مش قادر أغيّر حالة الحساب', String(err.message || err))
    } finally {
      setBusy(false)
    }
  }

  if (loading) return <p className="admin-empty">بنجيب حسابات الممرضات…</p>

  return (
    <div className="nurse-accounts">
      {created && (
        <div className="nurse-cred">
          {created.setup_token ? (
            <>
              <strong>رابط إعداد الحساب — صالح لمرة واحدة</strong>
              <div className="nurse-cred-row">
                <span>الرابط</span>
                <code dir="ltr" style={{ wordBreak: 'break-all' }}>
                  {`${window.location.origin}/nurse/setup?token=${created.setup_token}`}
                </code>
              </div>
              {created.setup_expires_at && (
                <div className="nurse-cred-row">
                  <span>ينتهي</span>
                  <code dir="ltr">{new Date(created.setup_expires_at).toLocaleString('ar-EG')}</code>
                </div>
              )}
              <div className="nurse-cred-actions">
                <button
                  type="button"
                  className="account-ghost"
                  onClick={() => {
                    const url = `${window.location.origin}/nurse/setup?token=${created.setup_token}`
                    if (navigator.clipboard) navigator.clipboard.writeText(url)
                    toast.success('الرابط اتنسخ')
                  }}
                >
                  نسخ الرابط
                </button>
                <button type="button" className="account-ghost" onClick={() => setCreated(null)}>تم، اقفل التنبيه</button>
              </div>
              <p className="account-note">
                ابعت الرابط ده للممرضة بنفسك. بيفتح مرة واحدة وبينتهي بعد ساعة، وبعد ما تحدد باسوردها الرابط بيبقى ميت.
              </p>
              {created.password && (
                <details className="nurse-cred-fallback">
                  <summary>باسورد مؤقت بديل (لو الرابط مش نافع)</summary>
                  <code dir="ltr">{created.password}</code>
                </details>
              )}
            </>
          ) : (
            <>
              <strong>باسورد مؤقت — هيظهر مرة واحدة بس</strong>
              <div className="nurse-cred-row">
                <span>الإيميل</span>
                <code dir="ltr">{created.email}</code>
              </div>
              <div className="nurse-cred-row">
                <span>الباسورد</span>
                <code dir="ltr">{created.password}</code>
              </div>
              <div className="nurse-cred-actions">
                <button
                  type="button"
                  className="account-ghost"
                  onClick={() => {
                    const text = `الإيميل: ${created.email}\nالباسورد: ${created.password}`
                    if (navigator.clipboard) navigator.clipboard.writeText(text)
                    toast.success('اتنسخ')
                  }}
                >
                  نسخ
                </button>
                <button type="button" className="account-ghost" onClick={() => setCreated(null)}>تم، اقفل التنبيه</button>
              </div>
              <p className="account-note">
                سلّم البيانات للممرضة بنفسك. مفيش أي رسالة بتتبعت لها من النظام، والممرضة هتغيّر الباسورد أول دخول.
              </p>
            </>
          )}
        </div>
      )}

      <table className="admin-table">
        <thead>
          <tr>
            <th>الممرضة</th>
            <th>الإيميل</th>
            <th>الحالة</th>
            <th>آخر دخول</th>
            <th>إجراءات</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.nurse_id}>
              <td>{row.nurse_name}{row.archived_at ? ' (مؤرشف)' : ''}</td>
              <td dir="ltr">{row.email || '—'}</td>
              <td>
                {!row.user_id ? (
                  <span className="med-badge">بدون حساب</span>
                ) : row.disabled_at ? (
                  <span className="med-badge draft">موقوف</span>
                ) : (
                  <span className="med-badge complete">
                    نشط{row.must_change_password ? ' (لسه مغيرش الباسورد)' : ''}
                  </span>
                )}
              </td>
              <td dir="ltr">
                {row.last_sign_in_at ? new Date(row.last_sign_in_at).toLocaleString('ar-EG') : '—'}
              </td>
              <td>
                <div className="nurse-acc-actions">
                  {!row.user_id ? (
                    formFor === row.nurse_id ? (
                      <>
                        <input
                          type="email"
                          dir="ltr"
                          placeholder="ايميل الممرضة"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                        />
                        <button type="button" className="main-button" disabled={busy} onClick={() => create(row.nurse_id)}>
                          إنشاء
                        </button>
                        <button type="button" className="account-ghost" onClick={() => { setFormFor(null); setEmail('') }}>
                          إلغاء
                        </button>
                      </>
                    ) : (
                      <button type="button" className="account-ghost" onClick={() => { setFormFor(row.nurse_id); setEmail('') }}>
                        إنشاء حساب
                      </button>
                    )
                  ) : (
                    <>
                      <button type="button" className="account-ghost" disabled={busy} onClick={() => newLink(row.nurse_id)}>
                        رابط جديد
                      </button>
                      <button type="button" className="account-ghost" disabled={busy} onClick={() => reset(row.nurse_id)}>
                        باسورد جديد
                      </button>
                      <button type="button" className="account-ghost" disabled={busy} onClick={() => toggle(row)}>
                        {row.disabled_at ? 'تشغيل' : 'إيقاف'}
                      </button>
                    </>
                  )}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <p className="account-note">
        الممرضة بتشوف بس ملفات المرضى اللي حجوزاتهم مسندة لها من صفحة الحجوزات، وكل فتح أو تقييم بيتسجل باسمها في سجل الملف.
        إيقاف الحساب بيمنعها من الدخول للملفات فورًا من غير ما يتشال صفها أو تاريخها.
      </p>
    </div>
  )
}

export default AdminNurseAccounts
