import { useEffect, useMemo, useState } from 'react'
import { toast } from '../../lib/toast'
import {
  ENTRY_KINDS,
  KIND_LABEL,
  fetchMedicalBasics,
  saveMedicalBasics,
  listEntries,
  addEntry,
  deleteEntry,
} from '../../lib/medical'

const BLOOD_TYPES = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-']

/* what the three boxes of the add form mean for each list */
const FORM_COPY = {
  medication: {
    titleAr: 'اسم الدواء', titleEn: 'Medicine',
    detailAr: 'الجرعة (مثال: قرص مرتين يوميًا)', detailEn: 'Dose (e.g. one tablet twice a day)',
  },
  lab: {
    titleAr: 'اسم التحليل', titleEn: 'Test name',
    detailAr: 'النتيجة أو الملاحظة', detailEn: 'Result or note',
  },
  vital: {
    titleAr: 'القياس (ضغط، سكر، حرارة…)', titleEn: 'Reading (pressure, sugar, temp…)',
    detailAr: 'القيمة (مثال: 120/80)', detailEn: 'Value (e.g. 120/80)',
  },
  vaccine: {
    titleAr: 'اسم التطعيم', titleEn: 'Vaccine',
    detailAr: 'ملاحظات (الجرعة، المكان)', detailEn: 'Notes (dose, place)',
  },
}

const emptyEntry = { title: '', detail: '', recorded_on: '' }

function MedicalSection({ user, ar }) {
  const L = (a, e) => (ar ? a : e)
  const [basics, setBasics] = useState(null)
  const [basicsLoading, setBasicsLoading] = useState(true)
  const [editing, setEditing] = useState(false)
  const [form, setForm] = useState({ blood_type: '', allergies: '', conditions: '', notes: '' })
  const [saving, setSaving] = useState(false)

  const [entries, setEntries] = useState([])
  const [entriesLoading, setEntriesLoading] = useState(true)
  const [kind, setKind] = useState('medication')
  const [entry, setEntry] = useState(emptyEntry)
  const [adding, setAdding] = useState(false)

  const userId = user && user.id

  useEffect(() => {
    let alive = true
    if (!userId) return () => { alive = false }
    fetchMedicalBasics(userId)
      .then((row) => {
        if (!alive) return
        setBasics(row)
        if (row) {
          setForm({
            blood_type: row.blood_type || '',
            allergies: row.allergies || '',
            conditions: row.conditions || '',
            notes: row.notes || '',
          })
        }
      })
      .catch(() => {})
      .finally(() => { if (alive) setBasicsLoading(false) })

    listEntries(userId)
      .then((rows) => { if (alive) setEntries(rows) })
      .catch(() => {})
      .finally(() => { if (alive) setEntriesLoading(false) })

    return () => { alive = false }
  }, [userId])

  const set = (key) => (event) => setForm((prev) => ({ ...prev, [key]: event.target.value }))
  const setEntryField = (key) => (event) => setEntry((prev) => ({ ...prev, [key]: event.target.value }))

  const submitBasics = async (event) => {
    event.preventDefault()
    if (!userId) return
    setSaving(true)
    try {
      const row = await saveMedicalBasics(userId, form)
      setBasics(row)
      setEditing(false)
      toast.success(L('البيانات الطبية اتحفظت', 'Medical details saved'))
    } catch (err) {
      toast.error(err && err.message ? err.message : L('مقدرناش نحفظ', 'Could not save'))
    } finally {
      setSaving(false)
    }
  }

  const submitEntry = async (event) => {
    event.preventDefault()
    if (!userId) return
    if (!entry.title.trim()) {
      toast.error(L('اكتب الاسم الأول', 'Add a name first'))
      return
    }
    setAdding(true)
    try {
      const row = await addEntry(userId, { ...entry, kind })
      if (row) setEntries((prev) => [row, ...prev])
      setEntry(emptyEntry)
      toast.success(L('اتضاف', 'Added'))
    } catch (err) {
      toast.error(err && err.message ? err.message : L('مقدرناش نضيف', 'Could not add'))
    } finally {
      setAdding(false)
    }
  }

  const removeEntry = async (id) => {
    try {
      await deleteEntry(id)
      setEntries((prev) => prev.filter((row) => row.id !== id))
      toast.success(L('اتمسح', 'Deleted'))
    } catch (err) {
      toast.error(err && err.message ? err.message : L('مقدرناش نمسح', 'Could not delete'))
    }
  }

  const visible = useMemo(() => entries.filter((row) => row.kind === kind), [entries, kind])
  const copy = FORM_COPY[kind]

  const basicsRows = [
    { label: L('فصيلة الدم', 'Blood type'), value: basics && basics.blood_type },
    { label: L('الحساسية', 'Allergies'), value: basics && basics.allergies },
    { label: L('الأمراض المزمنة', 'Chronic conditions'), value: basics && basics.conditions },
    { label: L('ملاحظات', 'Notes'), value: basics && basics.notes },
  ]
  const hasBasics = basicsRows.some((row) => row.value)

  return (
    <>
      <section className="account-card">
        <div className="med-head">
          <h2>{L('البيانات الصحية الأساسية', 'Health basics')}</h2>
          {!editing && !basicsLoading && (
            <button type="button" className="account-ghost med-edit" onClick={() => setEditing(true)}>
              {hasBasics ? L('تعديل', 'Edit') : L('إضافة', 'Add')}
            </button>
          )}
        </div>

        {basicsLoading ? (
          <p className="account-note">{L('بيتحمّل…', 'Loading…')}</p>
        ) : editing ? (
          <form className="profile-form" onSubmit={submitBasics} noValidate>
            <label className="auth-field">
              <span>{L('فصيلة الدم', 'Blood type')}</span>
              <select value={form.blood_type} onChange={set('blood_type')}>
                <option value="">{L('اختار', 'Select')}</option>
                {BLOOD_TYPES.map((type) => (
                  <option key={type} value={type}>{type}</option>
                ))}
              </select>
            </label>

            <label className="auth-field">
              <span>{L('الحساسية (أدوية، أكل، أي حاجة)', 'Allergies (drugs, food, anything)')}</span>
              <input type="text" value={form.allergies} onChange={set('allergies')} />
            </label>

            <label className="auth-field">
              <span>{L('الأمراض المزمنة', 'Chronic conditions')}</span>
              <input type="text" value={form.conditions} onChange={set('conditions')} />
            </label>

            <label className="auth-field profile-wide">
              <span>{L('ملاحظات للممرض (اختياري)', 'Notes for the nurse (optional)')}</span>
              <textarea rows={3} value={form.notes} onChange={set('notes')} />
            </label>

            <div className="profile-actions">
              <button type="submit" className="main-button" disabled={saving}>
                {saving ? L('بيتحفظ…', 'Saving…') : L('حفظ', 'Save')}
              </button>
              <button type="button" className="account-ghost" onClick={() => setEditing(false)}>
                {L('إلغاء', 'Cancel')}
              </button>
            </div>
          </form>
        ) : hasBasics ? (
          <dl className="account-rows">
            {basicsRows.map((row) => (
              <div key={row.label}>
                <dt>{row.label}</dt>
                <dd>{row.value || '—'}</dd>
              </div>
            ))}
          </dl>
        ) : (
          <p className="account-note">
            {L('لسه مفيش بيانات. ضيف فصيلة الدم والحساسية والأمراض المزمنة عشان الممرض يبقى عارف كل حاجة قبل الزيارة.',
               'Nothing here yet. Add blood type, allergies and chronic conditions so the nurse knows before the visit.')}
          </p>
        )}
      </section>

      <section className="account-card">
        <h2>{L('سجل الملف الطبي', 'Medical record')}</h2>

        <div className="dash-tabs med-tabs">
          {ENTRY_KINDS.map((item) => (
            <button
              key={item}
              type="button"
              className={`dash-tab${kind === item ? ' active' : ''}`}
              onClick={() => setKind(item)}
            >
              {L(KIND_LABEL[item].ar, KIND_LABEL[item].en)}
            </button>
          ))}
        </div>

        <form className="med-add" onSubmit={submitEntry} noValidate>
          <label className="auth-field">
            <span>{L(copy.titleAr, copy.titleEn)}</span>
            <input type="text" value={entry.title} onChange={setEntryField('title')} />
          </label>
          <label className="auth-field">
            <span>{L(copy.detailAr, copy.detailEn)}</span>
            <input type="text" value={entry.detail} onChange={setEntryField('detail')} />
          </label>
          <label className="auth-field">
            <span>{L('التاريخ (اختياري)', 'Date (optional)')}</span>
            <input type="date" value={entry.recorded_on} onChange={setEntryField('recorded_on')} />
          </label>
          <div className="profile-actions">
            <button type="submit" className="main-button" disabled={adding}>
              {adding ? L('بيتضاف…', 'Adding…') : L('إضافة', 'Add')}
            </button>
          </div>
        </form>

        {entriesLoading ? (
          <p className="account-note">{L('بيتحمّل…', 'Loading…')}</p>
        ) : visible.length === 0 ? (
          <p className="dash-empty">
            {L('مفيش حاجة هنا لسه.', 'Nothing here yet.')}
          </p>
        ) : (
          <ul className="med-list">
            {visible.map((row) => (
              <li key={row.id}>
                <div className="med-item-text">
                  <strong>{row.title}</strong>
                  {row.detail && <small>{row.detail}</small>}
                  {row.recorded_on && <time dir="ltr">{row.recorded_on}</time>}
                </div>
                <button
                  type="button"
                  className="med-del"
                  onClick={() => removeEntry(row.id)}
                  aria-label={L('مسح', 'Delete')}
                >
                  ✕
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  )
}

export default MedicalSection
