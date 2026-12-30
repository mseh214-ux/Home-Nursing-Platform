import { useEffect, useState } from 'react'
import { toast } from '../../lib/toast'
import { supabase } from '../../lib/supabase'
import { signOutAccount } from '../../lib/auth'
import { fetchProfile } from '../../lib/profile'
import { myBookings } from '../../lib/bookings'
import { listAccessLog } from '../../lib/medical'
import {
  listActivity,
  listAddresses,
  listFamily,
  listFavorites,
  logActivity,
} from '../../lib/accountData'
import { SectionIcon } from './sections'

const MED_SECTION = {
  summary: { ar: 'ملخص الملف', en: 'File summary' },
  personal: { ar: 'البيانات الأساسية', en: 'Basic details' },
  complaint: { ar: 'الشكوى الحالية', en: 'Current complaint' },
  history: { ar: 'التاريخ المرضي', en: 'Medical history' },
  surgeries: { ar: 'العمليات', en: 'Surgeries' },
  medications: { ar: 'الأدوية', en: 'Medicines' },
  allergies: { ar: 'الحساسية', en: 'Allergies' },
  functional: { ar: 'الحالة الوظيفية', en: 'Daily function' },
  devices: { ar: 'الأجهزة', en: 'Devices' },
  vitals: { ar: 'العلامات الحيوية', en: 'Vital signs' },
  nutrition: { ar: 'التغذية', en: 'Nutrition' },
  documents: { ar: 'المستندات', en: 'Documents' },
  additional: { ar: 'ملاحظات إضافية', en: 'Extra notes' },
}

function fmt(value, ar) {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return String(value).slice(0, 10)
  return date.toLocaleString(ar ? 'ar-EG-u-nu-latn' : 'en-GB', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function SecuritySection({ user, ar, onSignOut, onDeleteAccount }) {
  const L = (a, e) => (ar ? a : e)
  const userId = user && user.id
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [busy, setBusy] = useState(false)
  const [exporting, setExporting] = useState(false)
  const [log, setLog] = useState([])
  const [confirming, setConfirming] = useState(false)
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    if (!userId) return
    let alive = true
    listAccessLog(userId, 6)
      .then((rows) => alive && setLog(rows))
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [userId])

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
      await logActivity(userId, 'security.password', null)
      toast.success(L('كلمة السر اتغيرت', 'Password changed'))
    } catch (err) {
      toast.error(
        L('مقدرناش نغير كلمة السر', 'Could not change the password'),
        err && err.message ? err.message : '',
      )
    } finally {
      setBusy(false)
    }
  }

  const exportData = async () => {
    setExporting(true)
    try {
      const [profile, bookings, family, addresses, favorites, activity] = await Promise.all([
        fetchProfile(userId).catch(() => null),
        myBookings().catch(() => []),
        listFamily(userId).catch(() => []),
        listAddresses(userId).catch(() => []),
        listFavorites(userId).catch(() => []),
        listActivity(userId, 100).catch(() => []),
      ])
      const payload = {
        exported_at: new Date().toISOString(),
        account: { email: user.email, id: userId },
        profile,
        bookings,
        family,
        addresses,
        favorites,
        activity,
      }
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = 'medcare-account.json'
      a.click()
      URL.revokeObjectURL(url)
      await logActivity(userId, 'security.export', null)
      toast.success(L('تم تنزيل نسخة من بياناتك', 'Your data is downloaded'))
    } catch (err) {
      toast.error(L('التنزيل فشل', 'Export failed'))
    } finally {
      setExporting(false)
    }
  }

  const signOutEverywhere = async () => {
    try {
      if (supabase) await supabase.auth.signOut({ scope: 'global' })
    } catch (err) {
      /* بنكمل بالخروج المحلي */
    }
    await signOutAccount()
    onSignOut()
  }

  const removeAccount = async () => {
    setDeleting(true)
    try {
      await onDeleteAccount()
    } catch (err) {
      toast.error(L('مقدرناش نحذف الحساب', 'Could not delete the account'))
      setDeleting(false)
      setConfirming(false)
    }
  }

  return (
    <>
      <section className="account-card">
        <div className="acc-card-head">
          <div>
            <h2>{L('كلمة السر', 'Password')}</h2>
            <p className="account-note">
              {L('غيّر كلمة السر كل فترة. أقل طول 8 حروف، ومن الأفضل تحط أرقام وحروف.',
                 'Change your password now and then. Use at least 8 characters, mixing letters and numbers.')}
            </p>
          </div>
        </div>
        <form className="profile-form acc-form" onSubmit={changePassword} noValidate>
          <label className="auth-field">
            <span>{L('كلمة السر الجديدة', 'New password')}</span>
            <input
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete="new-password"
            />
          </label>
          <label className="auth-field">
            <span>{L('تأكيد كلمة السر', 'Confirm password')}</span>
            <input
              type="password"
              value={confirm}
              onChange={(event) => setConfirm(event.target.value)}
              autoComplete="new-password"
            />
          </label>
          <div className="profile-actions">
            <button type="submit" className="main-button" disabled={busy}>
              {busy ? L('بيتحفظ…', 'Saving…') : L('تغيير كلمة السر', 'Change password')}
            </button>
          </div>
        </form>
      </section>

      <section className="account-card">
        <h2>{L('الأجهزة والجلسات', 'Devices and sessions')}</h2>
        <p className="account-note">
          {L('لو دخلت حسابك من جهاز تاني أو حاسس إن حد عارف كلمة السر، اقفل كل الجلسات من هنا.',
             'If you signed in on another device, or think someone knows your password, close every session here.')}
        </p>
        <div className="profile-actions">
          <button type="button" className="account-ghost" onClick={signOutEverywhere}>
            {L('تسجيل الخروج من كل الأجهزة', 'Sign out of every device')}
          </button>
          <button type="button" className="account-ghost" onClick={exportData} disabled={exporting}>
            <SectionIcon name="download" />
            {exporting ? L('بيتحضر…', 'Preparing…') : L('تنزيل نسخة من بياناتي', 'Download my data')}
          </button>
        </div>
      </section>

      <section className="account-card">
        <h2>{L('خصوصية بياناتك', 'Your data privacy')}</h2>
        <ul className="acc-privacy">
          <li>
            <SectionIcon name="shield" />
            <span>
              {L('بياناتك وملفك الطبي بيتشافوا منك ومن فريق ميدكير المسؤول عن زيارتك بس.',
                 'Your details and medical file are visible to you and the Medcare team handling your visit only.')}
            </span>
          </li>
          <li>
            <SectionIcon name="pulse" />
            <span>
              {L('كل فتح لملفك الطبي بيتسجل في سجل الوصول، وتقدر تشوفه من صفحة الملف الطبي.',
                 'Every open of your medical file is written to an access log you can see on the medical page.')}
            </span>
          </li>
          <li>
            <SectionIcon name="wallet" />
            <span>
              {L('مفيش أي بيانات دفع محفوظة على الموقع. الدفع بيتم كاش أو تحويل عند الزيارة.',
                 'No payment details are stored on the site. Payment is cash or transfer at the visit.')}
            </span>
          </li>
        </ul>

        {log.length > 0 && (
          <>
            <h3 className="acc-sub">{L('آخر فتح لملفك الطبي', 'Recent opens of your medical file')}</h3>
            <ul className="acc-log">
              {log.map((row) => (
                <li key={row.id}>
                  <span className="dash-dot s-confirmed" />
                  <div>
                    <strong>
                      {MED_SECTION[row.section]
                        ? L(MED_SECTION[row.section].ar, MED_SECTION[row.section].en)
                        : L('الملف الطبي', 'The medical file')}
                    </strong>
                    <p className="account-note">
                      {row.actor_role === 'patient' ? L('أنت', 'You') : row.actor_role || '—'}
                    </p>
                  </div>
                  <time dir="ltr">{fmt(row.created_at, ar)}</time>
                </li>
              ))}
            </ul>
          </>
        )}

        <div className="profile-actions">
          <a className="account-ghost" href="/privacy">{L('سياسة الخصوصية', 'Privacy policy')}</a>
          <a className="account-ghost" href="/rights">{L('حقوقك على بياناتك', 'Your data rights')}</a>
        </div>
      </section>

      <section className="account-card acc-danger-zone">
        <h2>{L('حذف الحساب', 'Delete account')}</h2>
        <p className="account-note">
          {L('حذف الحساب نهائي: بياناتك الشخصية وملفك الطبي وأفراد أسرتك وعناوينك بتتمسح ومش بترجع تاني.',
             'Deleting is permanent: your personal details, medical file, family members and addresses are erased and cannot be recovered.')}
        </p>
        {!confirming ? (
          <button type="button" className="danger-button" onClick={() => setConfirming(true)}>
            {L('حذف حسابي', 'Delete my account')}
          </button>
        ) : (
          <div className="acc-inline-confirm">
            <p>{L('متأكد؟ الحذف نهائي.', 'Are you sure? This cannot be undone.')}</p>
            <div className="profile-actions">
              <button type="button" className="danger-button" onClick={removeAccount} disabled={deleting}>
                {deleting ? L('بيتحذف…', 'Deleting…') : L('حذف نهائي', 'Delete for good')}
              </button>
              <button type="button" className="account-ghost" onClick={() => setConfirming(false)} disabled={deleting}>
                {L('إلغاء', 'Cancel')}
              </button>
            </div>
          </div>
        )}
      </section>
    </>
  )
}

export default SecuritySection
