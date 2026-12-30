import { useEffect, useMemo, useState } from 'react'
import { toast } from '../../lib/toast'
import { logActivity, listFamily, removeFamilyMember, saveFamilyMember } from '../../lib/accountData'
import { SectionIcon } from './sections'

const RELATIONS = [
  { value: 'father', ar: 'الأب', en: 'Father' },
  { value: 'mother', ar: 'الأم', en: 'Mother' },
  { value: 'wife', ar: 'الزوجة', en: 'Wife' },
  { value: 'husband', ar: 'الزوج', en: 'Husband' },
  { value: 'son', ar: 'الابن', en: 'Son' },
  { value: 'daughter', ar: 'الابنة', en: 'Daughter' },
  { value: 'brother', ar: 'الأخ', en: 'Brother' },
  { value: 'sister', ar: 'الأخت', en: 'Sister' },
  { value: 'other', ar: 'قريب تاني', en: 'Other relative' },
]

const BLOOD = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-']

const EMPTY = {
  id: '',
  full_name: '',
  relation: '',
  gender: '',
  birth_date: '',
  phone: '',
  blood_type: '',
  allergies: '',
  conditions: '',
  notes: '',
}

function ageOf(birth, ar) {
  if (!birth) return ''
  const date = new Date(birth)
  if (Number.isNaN(date.getTime())) return ''
  const now = new Date()
  let years = now.getFullYear() - date.getFullYear()
  const before = now.getMonth() < date.getMonth() || (now.getMonth() === date.getMonth() && now.getDate() < date.getDate())
  if (before) years -= 1
  if (years < 0) return ''
  return ar ? `${years} سنة` : `${years} years`
}

function FamilySection({ user, ar }) {
  const L = (a, e) => (ar ? a : e)
  const userId = user && user.id
  const [members, setMembers] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const [form, setForm] = useState(null)
  const [saving, setSaving] = useState(false)
  const [confirmId, setConfirmId] = useState('')

  const load = () => {
    if (!userId) return Promise.resolve()
    setLoading(true)
    return listFamily(userId)
      .then((rows) => {
        setMembers(rows)
        setError(false)
      })
      .catch(() => setError(true))
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    load()
  }, [userId])

  const relationLabel = (value) => {
    const hit = RELATIONS.find((r) => r.value === value)
    return hit ? L(hit.ar, hit.en) : value || ''
  }

  const set = (key) => (event) => {
    const value = event.target.value
    setForm((prev) => ({ ...prev, [key]: value }))
  }

  const startAdd = () => setForm({ ...EMPTY })

  const startEdit = (member) =>
    setForm({
      ...EMPTY,
      ...member,
      birth_date: member.birth_date ? String(member.birth_date).slice(0, 10) : '',
    })

  const submit = async (event) => {
    event.preventDefault()
    if (!form.full_name || form.full_name.trim().length < 3) {
      toast.error(L('اكتب اسم الفرد بالكامل', 'Enter the full name'))
      return
    }
    setSaving(true)
    try {
      await saveFamilyMember(userId, form)
      await logActivity(
        userId,
        form.id ? 'family.update' : 'family.add',
        form.full_name.trim(),
      )
      toast.success(form.id ? L('تم تحديث البيانات', 'Member updated') : L('تمت إضافة الفرد', 'Member added'))
      setForm(null)
      await load()
    } catch (err) {
      toast.error(
        L('مقدرناش نحفظ', 'Could not save'),
        err && err.message ? err.message : L('جرّب تاني بعد شوية.', 'Try again in a moment.'),
      )
    } finally {
      setSaving(false)
    }
  }

  const remove = async (member) => {
    try {
      await removeFamilyMember(member.id)
      await logActivity(userId, 'family.remove', member.full_name)
      setMembers((rows) => rows.filter((row) => row.id !== member.id))
      setConfirmId('')
      toast.success(L('تم حذف الفرد', 'Member removed'))
    } catch (err) {
      toast.error(L('مقدرناش نحذف', 'Could not delete'))
    }
  }

  const count = useMemo(() => members.length, [members])

  return (
    <>
      <section className="account-card">
        <div className="acc-card-head">
          <div>
            <p className="account-note">
              {L('سجّل بيانات والدك أو والدتك أو أي حد بتحجز له، عشان الحجز يبقى أسرع والممرض يبقى عارف حالته.',
                 'Save the details of anyone you book for, so booking is faster and the nurse knows their case.')}
            </p>
          </div>
          {!form && (
            <button type="button" className="main-button acc-btn-inline" onClick={startAdd}>
              <SectionIcon name="plus" />
              {L('إضافة فرد', 'Add a member')}
            </button>
          )}
        </div>

        {form && (
          <form className="profile-form acc-form" onSubmit={submit} noValidate>
            <label className="auth-field">
              <span>{L('الاسم بالكامل', 'Full name')}</span>
              <input type="text" value={form.full_name} onChange={set('full_name')} autoComplete="off" required />
            </label>
            <label className="auth-field">
              <span>{L('صلة القرابة', 'Relationship')}</span>
              <select value={form.relation || ''} onChange={set('relation')}>
                <option value="">{L('اختار', 'Select')}</option>
                {RELATIONS.map((r) => (
                  <option key={r.value} value={r.value}>{L(r.ar, r.en)}</option>
                ))}
              </select>
            </label>
            <label className="auth-field">
              <span>{L('النوع', 'Gender')}</span>
              <select value={form.gender || ''} onChange={set('gender')}>
                <option value="">{L('اختار', 'Select')}</option>
                <option value="male">{L('ذكر', 'Male')}</option>
                <option value="female">{L('أنثى', 'Female')}</option>
              </select>
            </label>
            <label className="auth-field">
              <span>{L('تاريخ الميلاد', 'Date of birth')}</span>
              <input type="date" value={form.birth_date || ''} onChange={set('birth_date')} />
            </label>
            <label className="auth-field">
              <span>{L('رقم الموبايل (اختياري)', 'Phone (optional)')}</span>
              <input type="tel" inputMode="numeric" value={form.phone || ''} onChange={set('phone')} />
            </label>
            <label className="auth-field">
              <span>{L('فصيلة الدم (اختياري)', 'Blood type (optional)')}</span>
              <select value={form.blood_type || ''} onChange={set('blood_type')}>
                <option value="">{L('مش معروفة', 'Unknown')}</option>
                {BLOOD.map((b) => (
                  <option key={b} value={b}>{b}</option>
                ))}
              </select>
            </label>
            <label className="auth-field profile-wide">
              <span>{L('حساسية من أدوية أو أكل (اختياري)', 'Allergies (optional)')}</span>
              <input type="text" value={form.allergies || ''} onChange={set('allergies')} />
            </label>
            <label className="auth-field profile-wide">
              <span>{L('أمراض مزمنة (اختياري)', 'Chronic conditions (optional)')}</span>
              <input type="text" value={form.conditions || ''} onChange={set('conditions')} />
            </label>
            <label className="auth-field profile-wide">
              <span>{L('ملاحظات للممرض (اختياري)', 'Notes for the nurse (optional)')}</span>
              <textarea rows={3} value={form.notes || ''} onChange={set('notes')} />
            </label>
            <div className="profile-actions">
              <button type="submit" className="main-button" disabled={saving}>
                {saving ? L('بيتحفظ…', 'Saving…') : L('حفظ', 'Save')}
              </button>
              <button type="button" className="account-ghost" onClick={() => setForm(null)} disabled={saving}>
                {L('إلغاء', 'Cancel')}
              </button>
            </div>
          </form>
        )}

        {loading && <p className="account-note">{L('لحظة…', 'One moment…')}</p>}

        {!loading && error && (
          <p className="account-note">
            {L('مش قادرين نجيب أفراد أسرتك دلوقتي.', 'Could not load your family members right now.')}
          </p>
        )}

        {!loading && !error && count === 0 && !form && (
          <div className="acc-empty">
            <span className="acc-empty-icon"><SectionIcon name="family" /></span>
            <p>
              {L('مفيش أفراد أسرة مضافين. لو بتحجز لوالدتك أو والدك، ضيفهم هنا مرة واحدة واستخدمهم في أي حجز.',
                 'No family members yet. If you book for a parent, add them once and reuse them for any booking.')}
            </p>
          </div>
        )}

        {!loading && members.length > 0 && (
          <ul className="acc-people">
            {members.map((member) => (
              <li key={member.id} className="acc-person">
                <span className="acc-person-avatar" aria-hidden="true">
                  {(member.full_name || '?').trim().charAt(0)}
                </span>
                <div className="acc-person-body">
                  <div className="acc-person-top">
                    <strong>{member.full_name}</strong>
                    {member.relation && <span className="acc-chip">{relationLabel(member.relation)}</span>}
                    {member.blood_type && <span className="acc-chip danger">{member.blood_type}</span>}
                  </div>
                  <p className="account-note">
                    {[ageOf(member.birth_date, ar), member.phone].filter(Boolean).join(' · ') || L('من غير بيانات إضافية', 'No extra details')}
                  </p>
                  {(member.allergies || member.conditions) && (
                    <p className="acc-person-med">
                      {member.allergies ? `${L('حساسية', 'Allergies')}: ${member.allergies}` : ''}
                      {member.allergies && member.conditions ? ' · ' : ''}
                      {member.conditions ? `${L('أمراض مزمنة', 'Conditions')}: ${member.conditions}` : ''}
                    </p>
                  )}
                  {member.notes && <p className="account-note">{member.notes}</p>}

                  {confirmId === member.id ? (
                    <div className="acc-person-confirm">
                      <span>{L('تأكد إنك عايز تحذف الفرد ده؟', 'Remove this member?')}</span>
                      <button type="button" className="danger-button" onClick={() => remove(member)}>
                        {L('حذف', 'Delete')}
                      </button>
                      <button type="button" className="account-ghost" onClick={() => setConfirmId('')}>
                        {L('إلغاء', 'Cancel')}
                      </button>
                    </div>
                  ) : (
                    <div className="acc-person-actions">
                      <button type="button" className="acc-link" onClick={() => startEdit(member)}>
                        {L('تعديل', 'Edit')}
                      </button>
                      <a className="acc-link" href="/booking">{L('احجز له', 'Book for them')}</a>
                      <button type="button" className="acc-link danger" onClick={() => setConfirmId(member.id)}>
                        {L('حذف', 'Remove')}
                      </button>
                    </div>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  )
}

export default FamilySection
