import { useEffect, useMemo, useRef, useState } from 'react'
import { toast } from '../../lib/toast'
import {
  acceptConsent,
  completenessOf,
  emptyData,
  fetchConsent,
  listDocuments,
  medicalDocLink,
  normalizeData,
  removeMedicalDoc,
  saveMedicalFile,
  uploadMedicalDoc,
} from '../../lib/medical'

/* The twelve steps of the medical intake, in order. */
const STEP_COPY = [
  { id: 'personal', ar: 'البيانات الشخصية', en: 'Personal information' },
  { id: 'complaint', ar: 'الشكوى الحالية', en: 'Chief complaint' },
  { id: 'history', ar: 'التاريخ المرضي', en: 'Medical history' },
  { id: 'surgeries', ar: 'العمليات الجراحية', en: 'Surgical history' },
  { id: 'medications', ar: 'الأدوية الحالية', en: 'Current medications' },
  { id: 'allergies', ar: 'الحساسية', en: 'Allergies' },
  { id: 'functional', ar: 'القدرة الوظيفية', en: 'Functional assessment' },
  { id: 'devices', ar: 'الأجهزة والأنابيب الطبية', en: 'Medical devices & tubes' },
  { id: 'vitals', ar: 'العلامات الحيوية', en: 'Vital signs' },
  { id: 'nutrition', ar: 'التغذية والإخراج', en: 'Nutrition & elimination' },
  { id: 'documents', ar: 'المستندات الطبية', en: 'Medical documents' },
  { id: 'additional', ar: 'معلومات إضافية', en: 'Additional information' },
]

const BLOOD_TYPES = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-']

const CONSENT_TEXT_AR =
  'أوافق على جمع وحفظ بياناتي الطبية داخل ميدكير لاستخدامها في تقديم خدمة التمريض المنزلي، وعلى اطلاع فريق ميدكير والممرض المسؤول عن زياراتي عليها فقط. أعرف إن البيانات محفوظة في قاعدة بيانات محمية، وإن كل فتح أو تعديل للملف بيتسجل، وإن لي الحق أطلب مسح الملف في أي وقت.'
const CONSENT_TEXT_EN =
  'I agree to Medcare storing my medical data to provide home nursing care, and to the Medcare team and the nurse assigned to my visits viewing it. I understand the data is kept in a protected database, that every view and edit is logged, and that I can ask for the file to be deleted at any time.'

const emptyRow = (cols) => cols.reduce((acc, col) => ({ ...acc, [col.key]: '' }), {})

function Field({ label, children, wide, hint }) {
  return (
    <label className={`auth-field${wide ? ' profile-wide' : ''}`}>
      <span>{label}</span>
      {children}
      {hint && <small className="med-hint">{hint}</small>}
    </label>
  )
}

function ListEditor({ ar, cols, rows, onChange, addLabel }) {
  const add = () => onChange([...(rows || []), emptyRow(cols)])
  const setCell = (index, key, value) =>
    onChange((rows || []).map((row, i) => (i === index ? { ...row, [key]: value } : row)))
  const remove = (index) => onChange((rows || []).filter((_, i) => i !== index))

  return (
    <div className="med-rows">
      {(rows || []).map((row, index) => (
        <div className="med-row" key={index}>
          {cols.map((col) => (
            <label className="auth-field" key={col.key}>
              <span>{ar ? col.ar : col.en}</span>
              {col.type === 'select' ? (
                <select value={row[col.key] || ''} onChange={(e) => setCell(index, col.key, e.target.value)}>
                  <option value="">{ar ? 'اختار' : 'Select'}</option>
                  {col.options.map((opt) => (
                    <option key={opt.value} value={opt.value}>{ar ? opt.ar : opt.en}</option>
                  ))}
                </select>
              ) : (
                <input
                  type={col.type === 'date' ? 'date' : col.type === 'number' ? 'number' : 'text'}
                  value={row[col.key] || ''}
                  onChange={(e) => setCell(index, col.key, e.target.value)}
                />
              )}
            </label>
          ))}
          <button type="button" className="med-del" onClick={() => remove(index)} aria-label={ar ? 'مسح' : 'Remove'}>
            ✕
          </button>
        </div>
      ))}
      <button type="button" className="account-ghost med-add-row" onClick={add}>
        + {addLabel || (ar ? 'إضافة سطر' : 'Add row')}
      </button>
    </div>
  )
}

function MedicalIntake({ patientId, ar, initialData, initialStatus, onSaved, onClose }) {
  const L = (a, e) => (ar ? a : e)
  const [data, setData] = useState(() => normalizeData(initialData))
  const [step, setStep] = useState(0)
  const [status, setStatus] = useState(initialStatus || 'draft')
  const [consent, setConsent] = useState(null)
  const [consentLoading, setConsentLoading] = useState(true)
  const [agree, setAgree] = useState(false)
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)
  const [savedAt, setSavedAt] = useState(null)
  const [docs, setDocs] = useState([])
  const [docBusy, setDocBusy] = useState(false)
  const [docKind, setDocKind] = useState('report')
  const fileRef = useRef(null)

  const pct = useMemo(() => completenessOf(data), [data])

  useEffect(() => {
    let alive = true
    fetchConsent()
      .then((row) => { if (alive) setConsent(row) })
      .catch(() => {})
      .finally(() => { if (alive) setConsentLoading(false) })
    listDocuments(patientId)
      .then((rows) => { if (alive) setDocs(rows) })
      .catch(() => {})
    return () => { alive = false }
  }, [patientId])

  const setField = (section, key, value) =>
    setData((prev) => ({ ...prev, [section]: { ...prev[section], [key]: value } }))
  const setRows = (section, key, value) =>
    setData((prev) => ({ ...prev, [section]: { ...prev[section], [key]: value } }))

  const validate = (index) => {
    const found = {}
    if (index === 0) {
      if (!String(data.personal.full_name || '').trim()) found.full_name = L('الاسم مطلوب', 'Name is required')
      if (!String(data.personal.phone || '').trim()) found.phone = L('رقم الموبايل مطلوب', 'Phone is required')
      if (!String(data.personal.blood_type || '').trim()) found.blood_type = L('فصيلة الدم مطلوبة', 'Blood type is required')
    }
    if (index === 1 && !String(data.complaint.text || '').trim()) {
      found.complaint_text = L('اكتب الشكوى الحالية', 'Describe the complaint')
    }
    if (index === 5 && !data.allergies.none && data.allergies.allergies.filter((r) => String(r.name || '').trim()).length === 0) {
      found.allergies = L('ضيف حساسية أو علّم «مفيش حساسية»', 'Add an allergy or tick “no allergies”')
    }
    if (index === 6 && !String(data.functional.mobility || '').trim()) {
      found.mobility = L('اختار القدرة على الحركة', 'Choose mobility')
    }
    setErrors(found)
    return Object.keys(found).length === 0
  }

  const persist = async (nextStatus) => {
    setSaving(true)
    try {
      const row = await saveMedicalFile({
        patientId,
        data,
        status: nextStatus || status,
        completeness: pct,
      })
      setStatus(nextStatus || status)
      setSavedAt(new Date())
      if (onSaved) onSaved(row)
      return row
    } catch (err) {
      toast.error(err && err.message ? err.message : L('مقدرناش نحفظ', 'Could not save'))
      return null
    } finally {
      setSaving(false)
    }
  }

  const next = async () => {
    if (!validate(step)) return
    const row = await persist(status)
    if (!row && status !== 'draft') return
    if (step < STEP_COPY.length - 1) {
      setStep(step + 1)
      setErrors({})
    }
  }

  const back = () => {
    if (step === 0) return
    setStep(step - 1)
    setErrors({})
  }

  const finish = async () => {
    if (!validate(step)) return
    const row = await persist('complete')
    if (row) {
      toast.success(L('الملف الطبي اتحفظ واكتمل', 'Medical file saved'))
      if (onClose) onClose()
    }
  }

  const startConsent = async () => {
    if (!agree) {
      toast.error(L('لازم توافق الأول', 'Please tick the consent box'))
      return
    }
    try {
      const row = await acceptConsent('v1')
      setConsent({ accepted_at: row && row.accepted_at, version: 'v1' })
      toast.success(L('الموافقة اتسجلت', 'Consent recorded'))
    } catch (err) {
      toast.error(err && err.message ? err.message : L('مقدرناش نسجل الموافقة', 'Could not record consent'))
    }
  }

  const uploadDoc = async (event) => {
    const file = event.target.files && event.target.files[0]
    event.target.value = ''
    if (!file) return
    setDocBusy(true)
    try {
      const row = await uploadMedicalDoc(patientId, file, { title: file.name, kind: docKind })
      if (row) setDocs((prev) => [row, ...prev])
      toast.success(L('المستند اترفع', 'Document uploaded'))
    } catch (err) {
      const code = err && err.message
      toast.error(
        code === 'doc-rejected'
          ? L('الملف كبير أو نوعه مش مدعوم (PDF أو صورة حتى 10 ميجا)', 'File too large or unsupported (PDF or image up to 10MB)')
          : L('مقدرناش نرفع الملف', 'Upload failed'),
      )
    } finally {
      setDocBusy(false)
    }
  }

  const openDoc = async (path, id) => {
    const url = await medicalDocLink(path, id)
    if (url) window.open(url, '_blank', 'noopener')
    else toast.error(L('مقدرناش نفتح الملف', 'Could not open the file'))
  }

  const dropDoc = async (id) => {
    try {
      await removeMedicalDoc(id)
      setDocs((prev) => prev.filter((row) => row.id !== id))
      toast.success(L('اتمسح', 'Removed'))
    } catch (err) {
      toast.error(L('مقدرناش نمسح', 'Could not remove'))
    }
  }

  if (consentLoading) {
    return <p className="account-note">{L('بيتحمّل…', 'Loading…')}</p>
  }

  if (!consent) {
    return (
      <section className="account-card med-consent">
        <h2>{L('موافقة معالجة البيانات الطبية', 'Medical data consent')}</h2>
        <p className="account-note">{L(CONSENT_TEXT_AR, CONSENT_TEXT_EN)}</p>
        <label className="med-check">
          <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
          <span>{L('قرأت الموافقة وأوافق', 'I have read and agree')}</span>
        </label>
        <div className="profile-actions">
          <button type="button" className="main-button" onClick={startConsent}>
            {L('أسجل الموافقة وأبدأ', 'Record consent and start')}
          </button>
          {onClose && (
            <button type="button" className="account-ghost" onClick={onClose}>
              {L('رجوع', 'Back')}
            </button>
          )}
        </div>
      </section>
    )
  }

  const copy = STEP_COPY[step]

  return (
    <section className="account-card med-intake">
      <div className="med-head">
        <h2>{L('ملفي الطبي', 'My medical file')}</h2>
        <span className="med-pct">{pct}%</span>
      </div>

      <div className="med-progress"><span style={{ width: `${pct}%` }} /></div>

      <div className="med-steps">
        {STEP_COPY.map((item, index) => (
          <button
            key={item.id}
            type="button"
            className={`med-step${index === step ? ' active' : ''}${index < step ? ' done' : ''}`}
            onClick={() => { setStep(index); setErrors({}) }}
            title={L(item.ar, item.en)}
          >
            {index + 1}
          </button>
        ))}
      </div>

      <h3 className="med-step-title">
        {step + 1}. {L(copy.ar, copy.en)}
      </h3>

      {step === 0 && (
        <div className="profile-form med-grid">
          <Field label={L('الاسم بالكامل *', 'Full name *')}>
            <input type="text" value={data.personal.full_name || ''} onChange={(e) => setField('personal', 'full_name', e.target.value)} />
            {errors.full_name && <small className="med-err">{errors.full_name}</small>}
          </Field>
          <Field label={L('تاريخ الميلاد', 'Date of birth')}>
            <input type="date" value={data.personal.birth_date || ''} onChange={(e) => setField('personal', 'birth_date', e.target.value)} />
          </Field>
          <Field label={L('النوع', 'Gender')}>
            <select value={data.personal.gender || ''} onChange={(e) => setField('personal', 'gender', e.target.value)}>
              <option value="">{L('اختار', 'Select')}</option>
              <option value="male">{L('ذكر', 'Male')}</option>
              <option value="female">{L('أنثى', 'Female')}</option>
            </select>
          </Field>
          <Field label={L('رقم الموبايل *', 'Mobile *')}>
            <input type="tel" dir="ltr" value={data.personal.phone || ''} onChange={(e) => setField('personal', 'phone', e.target.value)} />
            {errors.phone && <small className="med-err">{errors.phone}</small>}
          </Field>
          <Field label={L('فصيلة الدم *', 'Blood type *')}>
            <select value={data.personal.blood_type || ''} onChange={(e) => setField('personal', 'blood_type', e.target.value)}>
              <option value="">{L('اختار', 'Select')}</option>
              {BLOOD_TYPES.map((type) => <option key={type} value={type}>{type}</option>)}
            </select>
            {errors.blood_type && <small className="med-err">{errors.blood_type}</small>}
          </Field>
          <Field label={L('الطول (سم)', 'Height (cm)')}>
            <input type="number" value={data.personal.height_cm || ''} onChange={(e) => setField('personal', 'height_cm', e.target.value)} />
          </Field>
          <Field label={L('الوزن (كجم)', 'Weight (kg)')}>
            <input type="number" value={data.personal.weight_kg || ''} onChange={(e) => setField('personal', 'weight_kg', e.target.value)} />
          </Field>
          <Field label={L('رقم للطوارئ', 'Emergency contact')} wide>
            <input type="tel" dir="ltr" value={data.personal.emergency_phone || ''} onChange={(e) => setField('personal', 'emergency_phone', e.target.value)} />
          </Field>
          <Field label={L('العنوان', 'Address')} wide>
            <input type="text" value={data.personal.address || ''} onChange={(e) => setField('personal', 'address', e.target.value)} />
          </Field>
        </div>
      )}

      {step === 1 && (
        <div className="profile-form med-grid">
          <Field label={L('الشكوى الحالية *', 'Chief complaint *')} wide hint={L('اكتب اللي بيتعب المريض دلوقتي', 'What is bothering the patient now')}>
            <textarea rows={4} value={data.complaint.text || ''} onChange={(e) => setField('complaint', 'text', e.target.value)} />
            {errors.complaint_text && <small className="med-err">{errors.complaint_text}</small>}
          </Field>
          <Field label={L('بقالها قد إيه', 'Duration')}>
            <input type="text" value={data.complaint.duration || ''} onChange={(e) => setField('complaint', 'duration', e.target.value)} />
          </Field>
          <Field label={L('درجة الشدة', 'Severity')}>
            <select value={data.complaint.severity || ''} onChange={(e) => setField('complaint', 'severity', e.target.value)}>
              <option value="">{L('اختار', 'Select')}</option>
              <option value="mild">{L('خفيفة', 'Mild')}</option>
              <option value="moderate">{L('متوسطة', 'Moderate')}</option>
              <option value="severe">{L('شديدة', 'Severe')}</option>
            </select>
          </Field>
          <Field label={L('بدأت في', 'Started on')}>
            <input type="date" value={data.complaint.started_on || ''} onChange={(e) => setField('complaint', 'started_on', e.target.value)} />
          </Field>
        </div>
      )}

      {step === 2 && (
        <div className="profile-form med-grid">
          <div className="profile-wide">
            <p className="med-label">{L('الأمراض المزمنة', 'Chronic conditions')}</p>
            <ListEditor
              ar={ar}
              rows={data.history.conditions}
              onChange={(rows) => setRows('history', 'conditions', rows)}
              addLabel={L('إضافة مرض', 'Add condition')}
              cols={[
                { key: 'name', ar: 'المرض', en: 'Condition' },
                { key: 'since', ar: 'من سنة', en: 'Since' },
                {
                  key: 'controlled',
                  ar: 'الحالة',
                  en: 'Status',
                  type: 'select',
                  options: [
                    { value: 'controlled', ar: 'متضبط', en: 'Controlled' },
                    { value: 'uncontrolled', ar: 'غير متضبط', en: 'Not controlled' },
                  ],
                },
              ]}
            />
          </div>
          <Field label={L('تاريخ مرضي في العيلة', 'Family history')} wide>
            <textarea rows={3} value={data.history.family_history || ''} onChange={(e) => setField('history', 'family_history', e.target.value)} />
          </Field>
          <Field label={L('دخول مستشفيات سابق', 'Previous hospitalisations')} wide>
            <textarea rows={3} value={data.history.hospitalizations || ''} onChange={(e) => setField('history', 'hospitalizations', e.target.value)} />
          </Field>
        </div>
      )}

      {step === 3 && (
        <div className="profile-form med-grid">
          <div className="profile-wide">
            <p className="med-label">{L('العمليات الجراحية', 'Surgeries')}</p>
            <ListEditor
              ar={ar}
              rows={data.surgeries.surgeries}
              onChange={(rows) => setRows('surgeries', 'surgeries', rows)}
              addLabel={L('إضافة عملية', 'Add surgery')}
              cols={[
                { key: 'name', ar: 'العملية', en: 'Surgery' },
                { key: 'year', ar: 'السنة', en: 'Year' },
                { key: 'hospital', ar: 'المستشفى', en: 'Hospital' },
              ]}
            />
          </div>
        </div>
      )}

      {step === 4 && (
        <div className="profile-form med-grid">
          <div className="profile-wide">
            <p className="med-label">{L('الأدوية الحالية', 'Current medications')}</p>
            <ListEditor
              ar={ar}
              rows={data.medications.medications}
              onChange={(rows) => setRows('medications', 'medications', rows)}
              addLabel={L('إضافة دواء', 'Add medication')}
              cols={[
                { key: 'name', ar: 'اسم الدواء', en: 'Medicine' },
                { key: 'dose', ar: 'الجرعة', en: 'Dose' },
                { key: 'frequency', ar: 'عدد المرات', en: 'Frequency' },
                { key: 'since', ar: 'من إمتى', en: 'Since' },
              ]}
            />
          </div>
        </div>
      )}

      {step === 5 && (
        <div className="profile-form med-grid">
          <label className="med-check profile-wide">
            <input
              type="checkbox"
              checked={!!data.allergies.none}
              onChange={(e) => setField('allergies', 'none', e.target.checked)}
            />
            <span>{L('مفيش حساسية معروفة', 'No known allergies')}</span>
          </label>
          {!data.allergies.none && (
            <div className="profile-wide">
              <p className="med-label">{L('الحساسية', 'Allergies')}</p>
              <ListEditor
                ar={ar}
                rows={data.allergies.allergies}
                onChange={(rows) => setRows('allergies', 'allergies', rows)}
                addLabel={L('إضافة حساسية', 'Add allergy')}
                cols={[
                  { key: 'name', ar: 'المادة', en: 'Allergen' },
                  { key: 'reaction', ar: 'رد الفعل', en: 'Reaction' },
                  {
                    key: 'severity',
                    ar: 'الشدة',
                    en: 'Severity',
                    type: 'select',
                    options: [
                      { value: 'mild', ar: 'خفيفة', en: 'Mild' },
                      { value: 'moderate', ar: 'متوسطة', en: 'Moderate' },
                      { value: 'severe', ar: 'شديدة', en: 'Severe' },
                    ],
                  },
                ]}
              />
              {errors.allergies && <small className="med-err">{errors.allergies}</small>}
            </div>
          )}
        </div>
      )}

      {step === 6 && (
        <div className="profile-form med-grid">
          <Field label={L('الحركة *', 'Mobility *')}>
            <select value={data.functional.mobility || ''} onChange={(e) => setField('functional', 'mobility', e.target.value)}>
              <option value="">{L('اختار', 'Select')}</option>
              <option value="independent">{L('مستقل', 'Independent')}</option>
              <option value="assisted">{L('بمساعدة', 'Needs assistance')}</option>
              <option value="walker">{L('مشاية', 'Walker')}</option>
              <option value="wheelchair">{L('كرسي متحرك', 'Wheelchair')}</option>
              <option value="bedbound">{L('ملازم للسرير', 'Bedbound')}</option>
            </select>
            {errors.mobility && <small className="med-err">{errors.mobility}</small>}
          </Field>
          <Field label={L('العناية الشخصية', 'Self care')}>
            <select value={data.functional.self_care || ''} onChange={(e) => setField('functional', 'self_care', e.target.value)}>
              <option value="">{L('اختار', 'Select')}</option>
              <option value="independent">{L('مستقل', 'Independent')}</option>
              <option value="partial">{L('محتاج مساعدة جزئية', 'Partial help')}</option>
              <option value="full">{L('محتاج مساعدة كاملة', 'Full help')}</option>
            </select>
          </Field>
          <Field label={L('خطر السقوط', 'Fall risk')}>
            <select value={data.functional.fall_risk || ''} onChange={(e) => setField('functional', 'fall_risk', e.target.value)}>
              <option value="">{L('اختار', 'Select')}</option>
              <option value="low">{L('منخفض', 'Low')}</option>
              <option value="medium">{L('متوسط', 'Medium')}</option>
              <option value="high">{L('عالي', 'High')}</option>
            </select>
          </Field>
          <Field label={L('السمع', 'Hearing')}>
            <select value={data.functional.hearing || ''} onChange={(e) => setField('functional', 'hearing', e.target.value)}>
              <option value="">{L('اختار', 'Select')}</option>
              <option value="normal">{L('طبيعي', 'Normal')}</option>
              <option value="reduced">{L('ضعيف', 'Reduced')}</option>
              <option value="deaf">{L('فقد السمع', 'Deaf')}</option>
            </select>
          </Field>
          <Field label={L('النظر', 'Vision')}>
            <select value={data.functional.vision || ''} onChange={(e) => setField('functional', 'vision', e.target.value)}>
              <option value="">{L('اختار', 'Select')}</option>
              <option value="normal">{L('طبيعي', 'Normal')}</option>
              <option value="reduced">{L('ضعيف', 'Reduced')}</option>
              <option value="blind">{L('فقد البصر', 'Blind')}</option>
            </select>
          </Field>
          <Field label={L('ملاحظات', 'Notes')} wide>
            <textarea rows={3} value={data.functional.notes || ''} onChange={(e) => setField('functional', 'notes', e.target.value)} />
          </Field>
        </div>
      )}

      {step === 7 && (
        <div className="profile-form med-grid">
          <div className="profile-wide">
            <p className="med-label">{L('الأجهزة والأنابيب', 'Devices and tubes')}</p>
            <ListEditor
              ar={ar}
              rows={data.devices.devices}
              onChange={(rows) => setRows('devices', 'devices', rows)}
              addLabel={L('إضافة جهاز', 'Add device')}
              cols={[
                { key: 'name', ar: 'الجهاز', en: 'Device' },
                { key: 'since', ar: 'من إمتى', en: 'Since' },
                { key: 'note', ar: 'ملاحظات', en: 'Notes' },
              ]}
            />
          </div>
        </div>
      )}

      {step === 8 && (
        <div className="profile-form med-grid">
          <div className="profile-wide">
            <p className="med-label">{L('العلامات الحيوية', 'Vital signs')}</p>
            <ListEditor
              ar={ar}
              rows={data.vitals.vitals}
              onChange={(rows) => setRows('vitals', 'vitals', rows)}
              addLabel={L('إضافة قياس', 'Add reading')}
              cols={[
                { key: 'label', ar: 'القياس', en: 'Reading' },
                { key: 'value', ar: 'القيمة', en: 'Value' },
                { key: 'measured_at', ar: 'تاريخ القياس', en: 'Measured on', type: 'date' },
              ]}
            />
          </div>
        </div>
      )}

      {step === 9 && (
        <div className="profile-form med-grid">
          <Field label={L('الشهية', 'Appetite')}>
            <select value={data.nutrition.appetite || ''} onChange={(e) => setField('nutrition', 'appetite', e.target.value)}>
              <option value="">{L('اختار', 'Select')}</option>
              <option value="good">{L('كويسة', 'Good')}</option>
              <option value="fair">{L('متوسطة', 'Fair')}</option>
              <option value="poor">{L('ضعيفة', 'Poor')}</option>
            </select>
          </Field>
          <Field label={L('نوع الأكل', 'Diet')}>
            <select value={data.nutrition.diet || ''} onChange={(e) => setField('nutrition', 'diet', e.target.value)}>
              <option value="">{L('اختار', 'Select')}</option>
              <option value="normal">{L('عادي', 'Normal')}</option>
              <option value="diabetic">{L('سكري', 'Diabetic')}</option>
              <option value="low_salt">{L('قليل الملح', 'Low salt')}</option>
              <option value="soft">{L('أكل لين', 'Soft')}</option>
              <option value="liquid">{L('سوائل', 'Liquid')}</option>
            </select>
          </Field>
          <Field label={L('نزول وزن', 'Weight loss')}>
            <select value={data.nutrition.weight_loss || ''} onChange={(e) => setField('nutrition', 'weight_loss', e.target.value)}>
              <option value="">{L('اختار', 'Select')}</option>
              <option value="no">{L('لا', 'No')}</option>
              <option value="yes">{L('أيوه', 'Yes')}</option>
            </select>
          </Field>
          <Field label={L('الإخراج', 'Bowel')}>
            <select value={data.nutrition.bowel || ''} onChange={(e) => setField('nutrition', 'bowel', e.target.value)}>
              <option value="">{L('اختار', 'Select')}</option>
              <option value="normal">{L('طبيعي', 'Normal')}</option>
              <option value="constipation">{L('إمساك', 'Constipation')}</option>
              <option value="diarrhea">{L('إسهال', 'Diarrhoea')}</option>
            </select>
          </Field>
          <Field label={L('البول', 'Urine')}>
            <select value={data.nutrition.urine || ''} onChange={(e) => setField('nutrition', 'urine', e.target.value)}>
              <option value="">{L('اختار', 'Select')}</option>
              <option value="normal">{L('طبيعي', 'Normal')}</option>
              <option value="retention">{L('احتباس', 'Retention')}</option>
              <option value="catheter">{L('قسطرة', 'Catheter')}</option>
            </select>
          </Field>
          <Field label={L('ملاحظات', 'Notes')} wide>
            <textarea rows={3} value={data.nutrition.notes || ''} onChange={(e) => setField('nutrition', 'notes', e.target.value)} />
          </Field>
        </div>
      )}

      {step === 10 && (
        <div className="med-docs">
          <p className="account-note">
            {L('التقارير والتحاليل والأشعة. الملفات دي خاصة، ومحدش يقدر يفتحها غير بصلاحية، والرابط بيبقى مؤقت.',
               'Reports, labs and scans. These files are private, only permitted people can open them, and links expire.')}
          </p>
          <div className="med-doc-upload">
            <label className="auth-field">
              <span>{L('نوع المستند', 'Document type')}</span>
              <select value={docKind} onChange={(e) => setDocKind(e.target.value)}>
                <option value="report">{L('تقرير طبي', 'Medical report')}</option>
                <option value="lab">{L('تحاليل', 'Lab result')}</option>
                <option value="scan">{L('أشعة', 'Scan')}</option>
                <option value="prescription">{L('روشتة', 'Prescription')}</option>
                <option value="other">{L('أخرى', 'Other')}</option>
              </select>
            </label>
            <button type="button" className="main-button" disabled={docBusy} onClick={() => fileRef.current && fileRef.current.click()}>
              {docBusy ? L('بيرفع…', 'Uploading…') : L('رفع مستند', 'Upload document')}
            </button>
            <input ref={fileRef} type="file" accept=".pdf,image/*" hidden onChange={uploadDoc} />
          </div>

          {docs.length === 0 ? (
            <p className="dash-empty">{L('مفيش مستندات لسه.', 'No documents yet.')}</p>
          ) : (
            <ul className="med-list">
              {docs.map((doc) => (
                <li key={doc.id}>
                  <div className="med-item-text">
                    <strong>{doc.title || doc.storage_path}</strong>
                    <small>{doc.kind} · {Math.round((doc.byte_size || 0) / 1024)} KB</small>
                  </div>
                  <button type="button" className="account-ghost" onClick={() => openDoc(doc.storage_path, doc.id)}>
                    {L('فتح', 'Open')}
                  </button>
                  <button type="button" className="med-del" onClick={() => dropDoc(doc.id)} aria-label={L('مسح', 'Delete')}>✕</button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {step === 11 && (
        <div className="profile-form med-grid">
          <Field label={L('تعليمات الرعاية', 'Care instructions')} wide>
            <textarea rows={3} value={data.additional.care_instructions || ''} onChange={(e) => setField('additional', 'care_instructions', e.target.value)} />
          </Field>
          <Field label={L('المستشفى المفضل', 'Preferred hospital')}>
            <input type="text" value={data.additional.preferred_hospital || ''} onChange={(e) => setField('additional', 'preferred_hospital', e.target.value)} />
          </Field>
          <Field label={L('التأمين الصحي', 'Insurance')}>
            <input type="text" value={data.additional.insurance || ''} onChange={(e) => setField('additional', 'insurance', e.target.value)} />
          </Field>
          <Field label={L('أي حاجة تانية', 'Anything else')} wide>
            <textarea rows={4} value={data.additional.notes || ''} onChange={(e) => setField('additional', 'notes', e.target.value)} />
          </Field>
        </div>
      )}

      <div className="profile-actions med-actions">
        <button type="button" className="account-ghost" onClick={back} disabled={step === 0}>
          {L('السابق', 'Back')}
        </button>
        <button type="button" className="account-ghost" onClick={() => persist('draft')} disabled={saving}>
          {saving ? L('بيتحفظ…', 'Saving…') : L('حفظ كمسودة', 'Save draft')}
        </button>
        {step < STEP_COPY.length - 1 ? (
          <button type="button" className="main-button" onClick={next} disabled={saving}>
            {L('التالي', 'Next')}
          </button>
        ) : (
          <button type="button" className="main-button" onClick={finish} disabled={saving}>
            {L('إتمام الملف', 'Complete file')}
          </button>
        )}
        {onClose && (
          <button type="button" className="account-ghost" onClick={onClose}>
            {L('إغلاق', 'Close')}
          </button>
        )}
      </div>
      {savedAt && (
        <p className="account-note">
          {L('آخر حفظ', 'Last saved')}: <time dir="ltr">{savedAt.toLocaleTimeString('ar-EG')}</time>
        </p>
      )}
    </section>
  )
}

export default MedicalIntake
