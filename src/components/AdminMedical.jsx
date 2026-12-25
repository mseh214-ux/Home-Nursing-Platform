import { useEffect, useMemo, useState } from 'react'
import { supabase } from '../lib/supabase.js'
import { toast } from '../lib/toast'
import AdminNurseAccounts from './AdminNurseAccounts'
import {
  activeMedications,
  allergyAlerts,
  completenessOf,
  conditionList,
  deviceList,
  fetchMedicalFile,
  listAccessLog,
  listDocuments,
  logMedicalView,
  medicalDocLink,
  normalizeData,
  vitalList,
} from '../lib/medical'
import Select from './Select'

const ROLE_LABEL = { patient: 'المريض', admin: 'إدارة', nurse: 'ممرض', anon: 'غير معروف', other: 'أخرى' }
const ACTION_LABEL = {
  view: 'فتح الملف',
  edit: 'تعديل',
  create: 'إنشاء',
  upload: 'رفع مستند',
  delete: 'حذف مستند',
  consent: 'موافقة',
}

const NURSING_FIELDS = [
  { key: 'general_appearance', label: 'المظهر العام', type: 'select', options: [['good', 'كويس'], ['fair', 'متوسط'], ['poor', 'ضعيف']] },
  { key: 'consciousness', label: 'درجة الوعي', type: 'select', options: [['alert', 'واعي'], ['drowsy', 'نعسان'], ['confused', 'مشوش'], ['unresponsive', 'لا يستجيب']] },
  { key: 'vitals', label: 'العلامات الحيوية', type: 'text', hint: 'ضغط / نبض / حرارة / تنفس / سكر' },
  { key: 'pain', label: 'تقييم الألم', type: 'select', options: [['none', 'مفيش'], ['mild', 'خفيف'], ['moderate', 'متوسط'], ['severe', 'شديد']] },
  { key: 'skin', label: 'الجلد', type: 'select', options: [['intact', 'سليم'], ['rash', 'طفح'], ['wound', 'جرح'], ['pressure_ulcer', 'قرحة فراش']] },
  { key: 'mobility', label: 'الحركة', type: 'select', options: [['independent', 'مستقل'], ['assisted', 'بمساعدة'], ['wheelchair', 'كرسي متحرك'], ['bedbound', 'ملازم للسرير']] },
  { key: 'respiratory', label: 'الجهاز التنفسي', type: 'select', options: [['normal', 'طبيعي'], ['distress', 'ضيق نفس'], ['oxygen', 'على أكسجين']] },
  { key: 'cardiovascular', label: 'القلب والدورة', type: 'select', options: [['normal', 'طبيعي'], ['edema', 'تورم'], ['arrhythmia', 'عدم انتظام ضربات']] },
  { key: 'wound', label: 'الجروح والغرز', type: 'textarea' },
  { key: 'interventions', label: 'التدخلات التمريضية', type: 'textarea' },
  { key: 'response', label: 'استجابة المريض', type: 'textarea' },
  { key: 'notes', label: 'ملاحظات الممرض', type: 'textarea' },
]

const emptyAssessment = () => NURSING_FIELDS.reduce((acc, f) => ({ ...acc, [f.key]: '' }), {})

/* التقييم التمريضي: بيتسجل في الزيارة، وبيتقفل على اسم الممرض والتاريخ */
function NursingAssessmentForm({ patientId, bookingId, onSaved, onClose }) {
  const [nurses, setNurses] = useState([])
  const [nurseId, setNurseId] = useState('')
  const [nurseName, setNurseName] = useState('')
  const [visitDate, setVisitDate] = useState(new Date().toISOString().slice(0, 10))
  const [data, setData] = useState(emptyAssessment)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!supabase) return
    supabase.rpc('admin_nurses_list').then(({ data: rows }) => {
      setNurses((rows || []).filter((row) => !row.archived_at))
    }).catch(() => {})
  }, [])

  const pickNurse = (id) => {
    setNurseId(id)
    const row = nurses.find((n) => n.id === id)
    setNurseName(row ? row.name : '')
  }

  const save = async () => {
    if (!nurseName) { toast.error('اختار الممرض'); return }
    if (!visitDate) { toast.error('حدد تاريخ الزيارة'); return }
    setSaving(true)
    try {
      const { data: row, error } = await supabase.rpc('nursing_assessment_save', {
        p_patient: patientId,
        p_data: data,
        p_booking: bookingId || null,
        p_nurse_id: nurseId || null,
        p_nurse_name: nurseName,
        p_visit_date: visitDate,
      })
      if (error) throw error
      toast.success('التقييم التمريضي اتسجل')
      if (onSaved) onSaved(row)
      if (onClose) onClose()
    } catch (err) {
      toast.error('مش قادر أسجل التقييم', String(err.message || err))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="med-assess">
      <div className="med-assess-grid">
        <label className="auth-field">
          <span>الممرض</span>
          <Select
            value={nurseId}
            onChange={(next) => pickNurse(next)}
            placeholder="اختار"
            ariaLabel="الممرض"
            options={[
              { value: '', label: 'اختار' },
              ...nurses.map((row) => ({ value: row.id, label: row.name })),
            ]}
          />
        </label>
        <label className="auth-field">
          <span>تاريخ الزيارة</span>
          <input type="date" value={visitDate} onChange={(e) => setVisitDate(e.target.value)} />
        </label>
      </div>

      {NURSING_FIELDS.map((field) => (
        <label className={`auth-field${field.type === 'textarea' ? ' profile-wide' : ''}`} key={field.key}>
          <span>{field.label}{field.hint ? ` (${field.hint})` : ''}</span>
          {field.type === 'select' ? (
            <Select
              value={data[field.key]}
              onChange={(next) => setData({ ...data, [field.key]: next })}
              placeholder="اختار"
              ariaLabel={field.label}
              options={[
                { value: '', label: 'اختار' },
                ...field.options.map(([value, label]) => ({ value, label })),
              ]}
            />
          ) : field.type === 'textarea' ? (
            <textarea rows={2} value={data[field.key]} onChange={(e) => setData({ ...data, [field.key]: e.target.value })} />
          ) : (
            <input type="text" value={data[field.key]} onChange={(e) => setData({ ...data, [field.key]: e.target.value })} />
          )}
        </label>
      ))}

      <div className="profile-actions">
        <button type="button" className="main-button" onClick={save} disabled={saving}>
          {saving ? 'بيتسجل…' : 'حفظ التقييم'}
        </button>
        <button type="button" className="account-ghost" onClick={onClose}>إلغاء</button>
      </div>
    </div>
  )
}

function Row({ label, value }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>{value || '—'}</dd>
    </div>
  )
}

/* Read-only view of one patient's medical file. Used by the medical page and
   by the booking panel, where it also shows the frozen booking snapshot. */
export function MedicalFilePanel({ patientId, patientName, bookingId, onClose, source }) {
  const [file, setFile] = useState(null)
  const [loading, setLoading] = useState(true)
  const [docs, setDocs] = useState([])
  const [log, setLog] = useState([])
  const [snapshot, setSnapshot] = useState(null)
  const [assessments, setAssessments] = useState([])
  const [assessing, setAssessing] = useState(false)

  useEffect(() => {
    let alive = true
    if (!patientId) { setLoading(false); return () => { alive = false } }
    fetchMedicalFile(patientId)
      .then((row) => { if (alive) setFile(row) })
      .catch(() => { if (alive) setFile(null) })
      .finally(() => { if (alive) setLoading(false) })
    listDocuments(patientId).then((rows) => { if (alive) setDocs(rows) }).catch(() => {})
    listAccessLog(patientId, 25).then((rows) => { if (alive) setLog(rows) }).catch(() => {})
    if (supabase) {
      supabase
        .from('nursing_assessments')
        .select('id, nurse_name, visit_date, data, created_at')
        .eq('patient_id', patientId)
        .order('created_at', { ascending: false })
        .then(({ data: rows }) => { if (alive) setAssessments(rows || []) })
        .catch(() => {})
    }
    logMedicalView(patientId, source || (bookingId ? 'booking' : 'admin')).catch(() => {})

    if (bookingId && supabase) {
      supabase
        .from('booking_medical_snapshots')
        .select('booking_id, taken_at, snapshot')
        .eq('booking_id', bookingId)
        .maybeSingle()
        .then(({ data }) => { if (alive) setSnapshot(data || null) })
        .catch(() => {})
    }
    return () => { alive = false }
  }, [patientId, bookingId])

  const data = useMemo(() => normalizeData(file && file.data), [file])
  const allergies = allergyAlerts(data)
  const conditions = conditionList(data)
  const meds = activeMedications(data)
  const devices = deviceList(data)
  const vitals = vitalList(data)
  const pct = file ? (file.completeness || completenessOf(data)) : 0

  const openDoc = async (path, id) => {
    const url = await medicalDocLink(path, id)
    if (url) window.open(url, '_blank', 'noopener')
    else toast.error('مش قادر أفتح الملف', 'جرب تاني بعد شوية')
  }

  if (loading) return <p className="admin-empty">بنجيب الملف…</p>

  if (!file) {
    return (
      <div className="med-view">
        <div className="med-view-head">
          <h3>{patientName || 'المريض'}</h3>
          {onClose && <button type="button" className="account-ghost" onClick={onClose}>إغلاق</button>}
        </div>
        <p className="admin-empty">المريض ده لسه معملش ملف طبي.</p>
      </div>
    )
  }

  return (
    <div className="med-view">
      <div className="med-view-head">
        <h3>{file.patient_name || patientName || 'المريض'}</h3>
        <span className={`med-badge ${file.status}`}>{file.status === 'complete' ? 'مكتمل' : 'مسودة'}</span>
        <span className="med-count">{pct}%</span>
        <button
          type="button"
          className="account-ghost"
          onClick={() => {
            document.documentElement.classList.add('printing-medical')
            window.print()
            setTimeout(() => document.documentElement.classList.remove('printing-medical'), 500)
          }}
        >
          طباعة
        </button>
        {onClose && <button type="button" className="account-ghost" onClick={onClose}>إغلاق</button>}
      </div>

      <div className="med-progress"><span style={{ width: `${pct}%` }} /></div>

      {allergies.length > 0 && (
        <div className="med-alert">
          <strong>تنبيه حساسية: </strong>
          {allergies.map((row) => `${row.name}${row.reaction ? ` (${row.reaction})` : ''}${row.severity ? ` - ${row.severity}` : ''}`).join(' · ')}
        </div>
      )}

      {snapshot && (
        <div className="med-snapshot">
          <strong>نسخة وقت الحجز</strong>
          <span dir="ltr">{new Date(snapshot.taken_at).toLocaleString('ar-EG')}</span>
          <span>
            {snapshot.snapshot && snapshot.snapshot.file_updated_at
              ? `آخر تحديث للملف وقتها: ${new Date(snapshot.snapshot.file_updated_at).toLocaleString('ar-EG')}`
              : 'بدون تاريخ'}
          </span>
        </div>
      )}

      <dl className="account-rows med-view-rows">
        <Row label="الاسم" value={data.personal.full_name || file.patient_name} />
        <Row label="تاريخ الميلاد" value={data.personal.birth_date} />
        <Row label="النوع" value={data.personal.gender === 'male' ? 'ذكر' : data.personal.gender === 'female' ? 'أنثى' : ''} />
        <Row label="الموبايل" value={data.personal.phone} />
        <Row label="فصيلة الدم" value={file.blood_type || data.personal.blood_type} />
        <Row label="الطول / الوزن" value={[data.personal.height_cm, data.personal.weight_kg].filter(Boolean).join(' / ')} />
        <Row label="العنوان" value={data.personal.address} />
        <Row label="الشكوى الحالية" value={file.chief_complaint || data.complaint.text} />
        <Row label="مدة الشكوى" value={data.complaint.duration} />
        <Row label="الأمراض المزمنة" value={conditions.map((r) => `${r.name}${r.since ? ` (${r.since})` : ''}`).join('، ')} />
        <Row label="العمليات" value={(data.surgeries.surgeries || []).map((r) => `${r.name}${r.year ? ` ${r.year}` : ''}`).join('، ')} />
        <Row label="الأدوية" value={meds.map((r) => `${r.name}${r.dose ? ` - ${r.dose}` : ''}${r.frequency ? ` - ${r.frequency}` : ''}`).join(' · ')} />
        <Row label="الحساسية" value={data.allergies.none ? 'لا يوجد' : allergies.map((r) => r.name).join('، ')} />
        <Row label="الحركة" value={data.functional.mobility} />
        <Row label="العناية الشخصية" value={data.functional.self_care} />
        <Row label="خطر السقوط" value={data.functional.fall_risk} />
        <Row label="السمع / النظر" value={[data.functional.hearing, data.functional.vision].filter(Boolean).join(' / ')} />
        <Row label="الأجهزة" value={devices.map((r) => `${r.name}${r.since ? ` (${r.since})` : ''}`).join('، ')} />
        <Row label="العلامات الحيوية" value={vitals.map((r) => `${r.label}: ${r.value}${r.measured_at ? ` (${r.measured_at})` : ''}`).join(' · ')} />
        <Row label="الشهية / الأكل" value={[data.nutrition.appetite, data.nutrition.diet].filter(Boolean).join(' / ')} />
        <Row label="الإخراج" value={[data.nutrition.bowel, data.nutrition.urine].filter(Boolean).join(' / ')} />
        <Row label="تعليمات الرعاية" value={data.additional.care_instructions} />
        <Row label="المستشفى المفضل" value={data.additional.preferred_hospital} />
        <Row label="التأمين" value={data.additional.insurance} />
        <Row label="ملاحظات" value={data.additional.notes} />
        <Row label="تاريخ مرضي بالعيلة" value={data.history.family_history} />
      </dl>

      <h4 className="med-sub">المستندات ({docs.length})</h4>
      {docs.length === 0 ? (
        <p className="admin-empty">مفيش مستندات.</p>
      ) : (
        <ul className="med-list">
          {docs.map((doc) => (
            <li key={doc.id}>
              <div className="med-item-text">
                <strong>{doc.title || doc.storage_path}</strong>
                <small>{doc.kind} · {Math.round((doc.byte_size || 0) / 1024)} KB</small>
              </div>
              <button type="button" className="account-ghost" onClick={() => openDoc(doc.storage_path, doc.id)}>فتح</button>
            </li>
          ))}
        </ul>
      )}

      <h4 className="med-sub">التقييمات التمريضية ({assessments.length})</h4>
      {!assessing && (
        <button type="button" className="account-ghost" onClick={() => setAssessing(true)}>+ تسجيل تقييم تمريضي</button>
      )}
      {assessing && (
        <NursingAssessmentForm
          patientId={patientId}
          bookingId={bookingId}
          onClose={() => setAssessing(false)}
          onSaved={(row) => { if (row) setAssessments((prev) => [row, ...prev]) }}
        />
      )}
      {assessments.length === 0 ? (
        <p className="admin-empty">مفيش تقييمات مسجلة.</p>
      ) : (
        <ul className="med-assess-list">
          {assessments.map((row) => (
            <li key={row.id}>
              <strong>{row.nurse_name}</strong>
              <span dir="ltr">{row.visit_date}</span>
              <small>
                {NURSING_FIELDS.filter((f) => row.data && row.data[f.key]).slice(0, 4)
                  .map((f) => `${f.label}: ${(f.options && (f.options.find((o) => o[0] === row.data[f.key]) || [])[1]) || row.data[f.key]}`)
                  .join(' · ')}
              </small>
            </li>
          ))}
        </ul>
      )}

      <h4 className="med-sub">سجل الاطلاع ({log.length})</h4>
      <ul className="med-log">
        {log.map((row) => (
          <li key={row.id}>
            <span dir="ltr">{new Date(row.created_at).toLocaleString('ar-EG')}</span>
            <span>{ACTION_LABEL[row.action] || row.action} · {ROLE_LABEL[row.actor_role] || row.actor_role}{row.section ? ` · ${row.section}` : ''}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

/* The admin page: search patients, see completeness, open one file. */
const MED_FILTERS = [
  { id: '', label: 'الكل' },
  { id: 'incomplete', label: 'محتاج استكمال' },
  { id: 'alerts', label: 'فيه تنبيه طبي' },
  { id: 'stale', label: 'محتاج تحديث' },
]

function AdminMedical() {
  const [rows, setRows] = useState([])
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('')
  const [loading, setLoading] = useState(true)
  const [selected, setSelected] = useState(null)
  const [tab, setTab] = useState('files')

  const load = (nextFilter) => {
    if (!supabase) { setLoading(false); return }
    setLoading(true)
    const active = nextFilter === undefined ? filter : nextFilter
    supabase
      .rpc('medical_files_list', { p_search: search || null, p_filter: active || null })
      .then(({ data, error }) => {
        if (error) { setRows([]); return }
        setRows(data || [])
      })
      .finally(() => setLoading(false))
  }

  useEffect(() => { load() }, [])

  if (tab === 'accounts') {
    return (
      <section className="admin-section">
        <div className="admin-head">
          <h2>حسابات الممرضات</h2>
        </div>
        <div className="dash-tabs med-admin-filters">
          <button type="button" className="dash-tab" onClick={() => setTab('files')}>الملفات الطبية</button>
          <button type="button" className="dash-tab active" onClick={() => setTab('accounts')}>حسابات الممرضات</button>
        </div>
        <AdminNurseAccounts />
      </section>
    )
  }

  return (
    <section className="admin-section">
      <div className="admin-head">
        <h2>الملفات الطبية</h2>
        <div className="admin-search">
          <input
            type="search"
            value={search}
            placeholder="ابحث بالاسم أو الموبايل"
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') load() }}
          />
          <button type="button" onClick={load}>بحث</button>
        </div>
      </div>

      <div className="dash-tabs med-admin-filters">
        <button type="button" className="dash-tab active" onClick={() => setTab('files')}>الملفات الطبية</button>
        <button type="button" className="dash-tab" onClick={() => setTab('accounts')}>حسابات الممرضات</button>
      </div>

      <div className="dash-tabs med-admin-filters">
        {MED_FILTERS.map((item) => (
          <button
            key={item.id || 'all'}
            type="button"
            className={`dash-tab${filter === item.id ? ' active' : ''}`}
            onClick={() => { setFilter(item.id); load(item.id) }}
          >
            {item.label}
          </button>
        ))}
      </div>

      {loading ? (
        <p className="admin-empty">بنجيب الملفات…</p>
      ) : rows.length === 0 ? (
        <p className="admin-empty">مفيش ملفات طبية مطابقة.</p>
      ) : (
        <div className="med-admin-grid">
          <ul className="med-admin-list">
            {rows.map((row) => (
              <li key={row.user_id}>
                <button
                  type="button"
                  className={`med-admin-item${selected && selected.user_id === row.user_id ? ' active' : ''}`}
                  onClick={() => setSelected(row)}
                >
                  <strong>{row.patient_name || 'بدون اسم'}</strong>
                  <span className={`med-badge ${row.status}`}>{row.status === 'complete' ? 'مكتمل' : 'مسودة'}</span>
                  <small>{row.completeness || 0}% · <span dir="ltr">{new Date(row.updated_at).toLocaleDateString('ar-EG')}</span></small>
                  {row.allergies && <em>حساسية: {row.allergies}</em>}
                </button>
              </li>
            ))}
          </ul>

          <div className="med-admin-file">
            {selected ? (
              <MedicalFilePanel patientId={selected.user_id} patientName={selected.patient_name} />
            ) : (
              <p className="admin-empty">اختار مريض من القائمة.</p>
            )}
          </div>
        </div>
      )}
    </section>
  )
}

export default AdminMedical
