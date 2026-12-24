import { useEffect, useMemo, useState } from 'react'
import {
  allergyAlerts,
  completenessOf,
  conditionList,
  deviceList,
  activeMedications,
  fetchMedicalFile,
  listAccessLog,
  listDocuments,
  logMedicalView,
  medicalDocLink,
  normalizeData,
  vitalList,
} from '../../lib/medical'
import MedicalIntake from './MedicalIntake'

function MedicalSection({ user, ar }) {
  const L = (a, e) => (ar ? a : e)
  const patientId = user && user.id
  const [file, setFile] = useState(null)
  const [loading, setLoading] = useState(true)
  const [editing, setEditing] = useState(false)
  const [docs, setDocs] = useState([])
  const [log, setLog] = useState([])
  const [showLog, setShowLog] = useState(false)

  const load = () => {
    if (!patientId) return Promise.resolve()
    setLoading(true)
    return fetchMedicalFile(patientId)
      .then((row) => setFile(row))
      .catch(() => setFile(null))
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    if (!patientId) return
    load()
    listDocuments(patientId).then(setDocs).catch(() => {})
    /* opening the file is itself a logged event */
    logMedicalView(patientId, 'summary').catch(() => {})
  }, [patientId])

  const data = useMemo(() => normalizeData(file && file.data), [file])
  const pct = file ? (file.completeness || completenessOf(data)) : 0
  const allergies = allergyAlerts(data)
  const conditions = conditionList(data)
  const meds = activeMedications(data)
  const devices = deviceList(data)
  const vitals = vitalList(data)
  const status = (file && file.status) || 'empty'

  const openDoc = async (path, id) => {
    const url = await medicalDocLink(path, id)
    if (url) window.open(url, '_blank', 'noopener')
  }

  if (editing) {
    return (
      <MedicalIntake
        patientId={patientId}
        ar={ar}
        initialData={data}
        initialStatus={status === 'empty' ? 'draft' : status}
        onSaved={(row) => { if (row) setFile(row) }}
        onClose={() => { setEditing(false); load() }}
      />
    )
  }

  return (
    <>
      <section className="account-card">
        <div className="med-head">
          <h2>{L('ملفي الطبي', 'My medical file')}</h2>
          <span className={`med-badge ${status}`}>
            {status === 'complete' ? L('مكتمل', 'Complete') : status === 'draft' ? L('مسودة', 'Draft') : L('لسه فاضي', 'Empty')}
          </span>
        </div>

        {loading ? (
          <p className="account-note">{L('بيتحمّل…', 'Loading…')}</p>
        ) : (
          <>
            <div className="med-progress"><span style={{ width: `${pct}%` }} /></div>
            <p className="account-note">
              {L('الملف مكتمل', 'File complete')}: <strong>{pct}%</strong>
              {file && file.updated_at && (
                <> · {L('آخر تحديث', 'Updated')} <time dir="ltr">{new Date(file.updated_at).toLocaleDateString('ar-EG')}</time></>
              )}
            </p>

            {allergies.length > 0 && (
              <div className="med-alert">
                <strong>{L('تنبيه حساسية', 'Allergy alert')}: </strong>
                {allergies.map((row) => `${row.name}${row.reaction ? ` (${row.reaction})` : ''}`).join(' · ')}
              </div>
            )}

            <dl className="account-rows">
              <div>
                <dt>{L('فصيلة الدم', 'Blood type')}</dt>
                <dd>{(file && file.blood_type) || '—'}</dd>
              </div>
              <div>
                <dt>{L('الشكوى الحالية', 'Chief complaint')}</dt>
                <dd>{(file && file.chief_complaint) || '—'}</dd>
              </div>
              <div>
                <dt>{L('الأمراض المزمنة', 'Chronic conditions')}</dt>
                <dd>{conditions.length ? conditions.map((row) => row.name).join('، ') : '—'}</dd>
              </div>
              <div>
                <dt>{L('الأدوية الحالية', 'Current medications')}</dt>
                <dd>{meds.length ? meds.map((row) => `${row.name}${row.dose ? ` (${row.dose})` : ''}`).join('، ') : '—'}</dd>
              </div>
              <div>
                <dt>{L('الأجهزة الطبية', 'Medical devices')}</dt>
                <dd>{devices.length ? devices.map((row) => row.name).join('، ') : '—'}</dd>
              </div>
              <div>
                <dt>{L('العلامات الحيوية', 'Vital signs')}</dt>
                <dd>{vitals.length ? vitals.map((row) => `${row.label}: ${row.value}`).join(' · ') : '—'}</dd>
              </div>
            </dl>

            <div className="profile-actions">
              <button type="button" className="main-button" onClick={() => setEditing(true)}>
                {pct === 0 ? L('ابدأ ملفي الطبي', 'Start my medical file') : L('استكمال / تعديل الملف', 'Update medical file')}
              </button>
            </div>
          </>
        )}
      </section>

      <section className="account-card">
        <div className="med-head">
          <h2>{L('المستندات الطبية', 'Medical documents')}</h2>
          <span className="med-count">{docs.length}</span>
        </div>
        {docs.length === 0 ? (
          <p className="account-note">
            {L('ارفع التقارير والتحاليل من داخل الملف الطبي عشان الممرض يشوفها قبل الزيارة.',
               'Upload reports and labs from inside the medical file so the nurse sees them before the visit.')}
          </p>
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
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="account-card">
        <div className="med-head">
          <h2>{L('مين فتح ملفي', 'Who opened my file')}</h2>
          <button
            type="button"
            className="account-ghost"
            onClick={async () => {
              const next = !showLog
              setShowLog(next)
              if (next) {
                try { setLog(await listAccessLog(patientId, 30)) } catch { setLog([]) }
              }
            }}
          >
            {showLog ? L('إخفاء', 'Hide') : L('اعرض السجل', 'Show log')}
          </button>
        </div>
        {showLog && (
          log.length === 0 ? (
            <p className="account-note">{L('مفيش سجل لسه.', 'No entries yet.')}</p>
          ) : (
            <ul className="med-log">
              {log.map((row) => (
                <li key={row.id}>
                  <span dir="ltr">{new Date(row.created_at).toLocaleString('ar-EG')}</span>
                  <span>{row.action} · {row.actor_role}{row.section ? ` · ${row.section}` : ''}</span>
                </li>
              ))}
            </ul>
          )
        )}
        <p className="account-note">
          {L('كل فتح أو تعديل لملفك بيتسجل تلقائيًا، وإنت تقدر تشوفه هنا.',
             'Every view and edit of your file is logged automatically, and you can see it here.')}
        </p>
      </section>
    </>
  )
}

export default MedicalSection
