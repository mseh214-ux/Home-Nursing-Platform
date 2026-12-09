import { useEffect, useRef, useState } from 'react'
import { toast } from '../lib/toast'
import { fetchProfile, saveProfile, uploadAvatar } from '../lib/profile'
import AvatarCrop from './account/AvatarCrop'

const GOVERNORATES = [
  'القاهرة', 'الجيزة', 'الإسكندرية', 'الدقهلية', 'الشرقية', 'المنوفية',
  'القليوبية', 'البحيرة', 'الغربية', 'بورسعيد', 'دمياط', 'الإسماعيلية',
  'السويس', 'كفر الشيخ', 'الفيوم', 'بني سويف', 'المنيا', 'أسيوط',
  'سوهاج', 'قنا', 'الأقصر', 'أسوان', 'البحر الأحمر', 'الوادي الجديد',
  'مطروح', 'شمال سيناء', 'جنوب سيناء',
]

const GENDERS = [
  { value: 'male', ar: 'ذكر', en: 'Male' },
  { value: 'female', ar: 'أنثى', en: 'Female' },
]

const EMPTY = {
  full_name: '',
  birth_date: '',
  gender: '',
  phone: '',
  emergency_phone: '',
  governorate: '',
  area: '',
  address: '',
  avatar_url: '',
}

function ProfileCard({ user, ar }) {
  const L = (a, e) => (ar ? a : e)
  const [profile, setProfile] = useState(EMPTY)
  const [form, setForm] = useState(EMPTY)
  const [editing, setEditing] = useState(false)
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState(false)
  /* the picture waiting in the crop window, before it is uploaded */
  const [cropSrc, setCropSrc] = useState('')
  const fileRef = useRef(null)
  const userId = user && user.id
  const meta = (user && user.user_metadata) || {}

  useEffect(() => {
    if (!userId) return
    let alive = true
    fetchProfile(userId)
      .then((row) => {
        if (!alive) return
        const base = {
          ...EMPTY,
          full_name: (row && row.full_name) || meta.full_name || '',
          phone: (row && row.phone) || meta.phone || '',
          birth_date: (row && row.birth_date) || '',
          gender: (row && row.gender) || '',
          emergency_phone: (row && row.emergency_phone) || '',
          governorate: (row && row.governorate) || '',
          area: (row && row.area) || '',
          address: (row && row.address) || '',
          avatar_url: (row && row.avatar_url) || '',
        }
        setProfile(base)
        setForm(base)
      })
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [userId])

  const set = (key) => (event) => {
    const value = event.target.value
    setForm((prev) => ({ ...prev, [key]: value }))
  }

  const startEdit = () => {
    setForm(profile)
    setEditing(true)
  }

  const cancelEdit = () => {
    setForm(profile)
    setEditing(false)
  }

  const submit = async (event) => {
    event.preventDefault()
    if (form.full_name.trim().length < 3) {
      toast.error(L('اكتب اسمك بالكامل', 'Enter your full name'))
      return
    }
    if (form.phone && !/^01[0125]\d{8}$/.test(form.phone.replace(/\D/g, ''))) {
      toast.error(L('رقم الموبايل لازم يبدأ بـ 01 ويكون 11 رقم', 'Phone must start with 01 and be 11 digits'))
      return
    }
    if (
      form.emergency_phone &&
      !/^01[0125]\d{8}$/.test(form.emergency_phone.replace(/\D/g, ''))
    ) {
      toast.error(L('رقم الطوارئ لازم يبدأ بـ 01 ويكون 11 رقم', 'Emergency phone must start with 01 and be 11 digits'))
      return
    }
    setSaving(true)
    try {
      const clean = { ...form, full_name: form.full_name.trim() }
      await saveProfile(userId, { ...clean, email: user.email })
      setProfile(clean)
      setEditing(false)
      toast.success(L('تم حفظ بياناتك', 'Profile saved'))
    } catch (err) {
      toast.error(L('معرفناش نحفظ', 'Could not save'), L('جرّب تاني بعد شوية.', 'Try again in a moment.'))
    } finally {
      setSaving(false)
    }
  }

  const pickAvatar = async (event) => {
    const file = event.target.files && event.target.files[0]
    if (!file) return
    if (!file.type.startsWith('image/')) {
      toast.error(L('اختار صورة', 'Pick an image'))
      return
    }
    if (file.size > 4 * 1024 * 1024) {
      toast.error(L('الصورة كبيرة', 'Image too large'), L('أقصى حجم 4 ميجا.', 'Max 4 MB.'))
      return
    }
    /* the crop window opens first, and the upload starts when it is confirmed */
    setCropSrc(URL.createObjectURL(file))
    if (fileRef.current) fileRef.current.value = ''
  }

  const closeCrop = () => {
    if (cropSrc) URL.revokeObjectURL(cropSrc)
    setCropSrc('')
  }

  const uploadCropped = async (blob) => {
    closeCrop()
    setUploading(true)
    try {
      const file = new File([blob], 'avatar.jpg', { type: 'image/jpeg' })
      const url = await uploadAvatar(userId, file)
      const next = { ...form, avatar_url: url }
      setForm(next)
      await saveProfile(userId, { ...next, email: user.email })
      setProfile(next)
      toast.success(L('تم تحديث الصورة', 'Photo updated'))
    } catch (err) {
      /* the raw reason is short and technical, and it is the only way to tell
         a missing policy from a network problem */
      console.error('avatar upload failed', err)
      toast.error(
        L('الصورة مرفعتش', 'Upload failed'),
        (err && (err.message || err.error_description)) || L('جرّب صورة تانية.', 'Try another image.'),
      )
    } finally {
      setUploading(false)
    }
  }

  const genderLabel = (value) => {
    const found = GENDERS.find((g) => g.value === value)
    return found ? L(found.ar, found.en) : ''
  }

  const name = profile.full_name || user.email || ''
  const initial = (name || '?').trim().charAt(0)

  return (
    <section className="account-card profile-card">
      {cropSrc && (
        <AvatarCrop src={cropSrc} ar={ar} onCancel={closeCrop} onDone={uploadCropped} />
      )}
      <div className="profile-top">
        <button
          type="button"
          className="profile-avatar"
          onClick={() => fileRef.current && fileRef.current.click()}
          aria-label={L('تغيير الصورة الشخصية', 'Change profile photo')}
        >
          {form.avatar_url || profile.avatar_url ? (
            <img src={form.avatar_url || profile.avatar_url} alt="" />
          ) : (
            <span>{initial}</span>
          )}
          <em className="profile-avatar-edit">{uploading ? '…' : L('تغيير', 'Edit')}</em>
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          onChange={pickAvatar}
          hidden
        />
        <div className="profile-id">
          <h1>{profile.full_name || L('ملفك الشخصي', 'Your profile')}</h1>
          <p className="account-note" dir="ltr">{user.email}</p>
        </div>
      </div>

      {!editing && (
        <>
          <dl className="account-rows">
            <div>
              <dt>{L('الاسم بالكامل', 'Full name')}</dt>
              <dd>{profile.full_name || '—'}</dd>
            </div>
            <div>
              <dt>{L('تاريخ الميلاد', 'Date of birth')}</dt>
              <dd>{profile.birth_date || '—'}</dd>
            </div>
            <div>
              <dt>{L('النوع', 'Gender')}</dt>
              <dd>{genderLabel(profile.gender) || '—'}</dd>
            </div>
            <div>
              <dt>{L('رقم الهاتف الأساسي', 'Primary phone')}</dt>
              <dd dir="ltr">{profile.phone || '—'}</dd>
            </div>
            <div>
              <dt>{L('رقم بديل للطوارئ (اختياري)', 'Emergency phone (optional)')}</dt>
              <dd dir="ltr">{profile.emergency_phone || '—'}</dd>
            </div>
            <div>
              <dt>{L('البريد الإلكتروني', 'Email')}</dt>
              <dd dir="ltr">{user.email}</dd>
            </div>
            <div>
              <dt>{L('المحافظة', 'Governorate')}</dt>
              <dd>{profile.governorate || '—'}</dd>
            </div>
            <div>
              <dt>{L('المنطقة', 'Area')}</dt>
              <dd>{profile.area || '—'}</dd>
            </div>
            <div>
              <dt>{L('العنوان بالتفصيل (اختياري)', 'Full address (optional)')}</dt>
              <dd>{profile.address || '—'}</dd>
            </div>
          </dl>
          <button type="button" className="main-button profile-save" onClick={startEdit}>
            {L('تعديل البيانات الشخصية', 'Edit personal details')}
          </button>
        </>
      )}

      {editing && (
        <form className="profile-form" onSubmit={submit} noValidate>
          <label className="auth-field">
            <span>{L('الاسم بالكامل', 'Full name')}</span>
            <input type="text" value={form.full_name} onChange={set('full_name')} autoComplete="name" required />
          </label>

          <label className="auth-field">
            <span>{L('تاريخ الميلاد', 'Date of birth')}</span>
            <input type="date" value={form.birth_date} onChange={set('birth_date')} />
          </label>

          <label className="auth-field">
            <span>{L('النوع', 'Gender')}</span>
            <select value={form.gender} onChange={set('gender')}>
              <option value="">{L('اختار', 'Select')}</option>
              {GENDERS.map((g) => (
                <option key={g.value} value={g.value}>{L(g.ar, g.en)}</option>
              ))}
            </select>
          </label>

          <label className="auth-field">
            <span>{L('رقم الهاتف الأساسي', 'Primary phone')}</span>
            <input type="tel" inputMode="numeric" value={form.phone} onChange={set('phone')} autoComplete="tel" />
          </label>

          <label className="auth-field">
            <span>{L('رقم بديل للطوارئ (اختياري)', 'Emergency phone (optional)')}</span>
            <input type="tel" inputMode="numeric" value={form.emergency_phone} onChange={set('emergency_phone')} />
          </label>

          <label className="auth-field">
            <span>{L('البريد الإلكتروني', 'Email')}</span>
            <input type="email" value={user.email} readOnly />
          </label>

          <label className="auth-field">
            <span>{L('المحافظة', 'Governorate')}</span>
            <select value={form.governorate} onChange={set('governorate')}>
              <option value="">{L('اختار المحافظة', 'Select governorate')}</option>
              {GOVERNORATES.map((g) => (
                <option key={g} value={g}>{g}</option>
              ))}
            </select>
          </label>

          <label className="auth-field">
            <span>{L('المنطقة', 'Area')}</span>
            <input type="text" value={form.area} onChange={set('area')} />
          </label>

          <label className="auth-field profile-wide">
            <span>{L('العنوان بالتفصيل (اختياري)', 'Full address (optional)')}</span>
            <textarea rows={3} value={form.address} onChange={set('address')} />
          </label>

          <div className="profile-actions">
            <button type="submit" className="main-button" disabled={saving}>
              {saving ? L('بيتحفظ…', 'Saving…') : L('حفظ', 'Save')}
            </button>
            <button type="button" className="account-ghost" onClick={cancelEdit}>
              {L('إلغاء', 'Cancel')}
            </button>
          </div>
        </form>
      )}
    </section>
  )
}

export default ProfileCard
