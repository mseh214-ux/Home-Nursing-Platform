import { supabase } from './supabase.js'

/* The patient medical file: one row per patient in `medical_files`, with the
   twelve sections kept as jsonb in `data`. Documents live in a private bucket
   and only signed links are ever handed out. */

export const MED_BUCKET = 'patient-medical'
export const DOC_MAX = 10 * 1024 * 1024
export const DOC_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'application/pdf']

export const STEPS = [
  'personal',
  'complaint',
  'history',
  'surgeries',
  'medications',
  'allergies',
  'functional',
  'devices',
  'vitals',
  'nutrition',
  'documents',
  'additional',
]

export function emptyData() {
  return {
    personal: {},
    complaint: {},
    history: { conditions: [], family_history: '', hospitalizations: '' },
    surgeries: { surgeries: [] },
    medications: { medications: [] },
    allergies: { allergies: [], none: false },
    functional: {},
    devices: { devices: [] },
    vitals: { vitals: [] },
    nutrition: {},
    documents: {},
    additional: {},
  }
}

/* merges what the database holds over an empty skeleton, so a missing section
   never crashes the form */
export function normalizeData(raw) {
  const base = emptyData()
  if (!raw || typeof raw !== 'object') return base
  const out = { ...base }
  Object.keys(base).forEach((key) => {
    const value = raw[key]
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      out[key] = { ...base[key], ...value }
    }
  })
  return out
}

export function docOk(file) {
  if (!file) return false
  if (file.size > DOC_MAX) return false
  return DOC_TYPES.includes(file.type)
}

function randomId() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID()
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`
}

/* ---- reading and writing the file ---- */

export async function fetchMedicalFile(patientId) {
  if (!supabase || !patientId) return null
  const { data, error } = await supabase
    .from('medical_files')
    .select('user_id, status, completeness, data, chief_complaint, patient_name, blood_type, allergies, conditions, medications, notes, height_cm, weight_kg, updated_at')
    .eq('user_id', patientId)
    .maybeSingle()
  if (error) throw error
  return data || null
}

export async function saveMedicalFile({ patientId, data, status, completeness }) {
  if (!supabase) throw new Error('supabase is not configured')
  const { data: row, error } = await supabase.rpc('medical_save', {
    p_patient: patientId || null,
    p_data: data,
    p_status: status || 'draft',
    p_completeness: completeness || 0,
  })
  if (error) throw error
  return row
}

/* every open of the file is written to the audit log, patients included */
export async function logMedicalView(patientId, section) {
  if (!supabase || !patientId) return
  const { error } = await supabase.rpc('medical_log', {
    p_patient: patientId,
    p_action: 'view',
    p_section: section || null,
  })
  if (error) throw error
}

export async function listAccessLog(patientId, limit) {
  if (!supabase || !patientId) return []
  const { data, error } = await supabase
    .from('medical_access_log')
    .select('id, actor_id, actor_role, action, section, detail, created_at')
    .eq('patient_id', patientId)
    .order('created_at', { ascending: false })
    .limit(limit || 50)
  if (error) throw error
  return data || []
}

/* ---- consent ---- */

export async function fetchConsent() {
  if (!supabase) return null
  const { data, error } = await supabase.rpc('medical_consent_status')
  if (error) throw error
  return data && data.accepted_at ? data : null
}

export async function acceptConsent(version) {
  if (!supabase) throw new Error('supabase is not configured')
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : ''
  const { data, error } = await supabase.rpc('medical_consent', {
    p_version: version || 'v1',
    p_user_agent: ua,
  })
  if (error) throw error
  return data
}

/* ---- documents ---- */

export async function listDocuments(patientId) {
  if (!supabase || !patientId) return []
  const { data, error } = await supabase
    .from('medical_documents')
    .select('id, title, kind, storage_path, mime_type, byte_size, created_at')
    .eq('user_id', patientId)
    .is('deleted_at', null)
    .order('created_at', { ascending: false })
  if (error) throw error
  return data || []
}

export async function uploadMedicalDoc(patientId, file, meta) {
  if (!supabase) throw new Error('supabase is not configured')
  if (!docOk(file)) throw new Error('doc-rejected')
  const ext = (file.name || '').split('.').pop().toLowerCase().replace(/[^a-z0-9]/g, '') || 'pdf'
  const path = `${patientId}/${randomId()}.${ext}`
  const { error: upErr } = await supabase.storage.from(MED_BUCKET).upload(path, file, {
    cacheControl: '3600',
    upsert: false,
    contentType: file.type,
  })
  if (upErr) throw upErr
  const { data, error } = await supabase.rpc('medical_document_add', {
    p_title: (meta && meta.title) || file.name || 'مستند',
    p_kind: (meta && meta.kind) || 'report',
    p_path: path,
    p_mime: file.type,
    p_size: file.size,
  })
  if (error) throw error
  return data
}

/* الرابط بيتولد بعد ما الداتابيز تتأكد إن لسه ليه حق الوصول، وعمره 60 ثانية،
   فلو اتشال من الحجز الرابط القديم بيموت بسرعة ومش قادر يولّد جديد */
export async function medicalDocLink(path, docId) {
  if (!supabase || !path) return null
  if (docId) {
    const { error: checkError } = await supabase.rpc('medical_document_link_check', { p_doc_id: docId })
    if (checkError) return null
  }
  const { data, error } = await supabase.storage.from(MED_BUCKET).createSignedUrl(path, 60)
  if (error) return null
  return data ? data.signedUrl : null
}

export async function removeMedicalDoc(id) {
  if (!supabase) throw new Error('supabase is not configured')
  const { error } = await supabase.rpc('medical_document_remove', { p_id: id })
  if (error) throw error
}

/* ---- completeness and alerts ---- */

const CORE = [
  ['personal', 'full_name'],
  ['personal', 'birth_date'],
  ['personal', 'gender'],
  ['personal', 'phone'],
  ['personal', 'blood_type'],
  ['complaint', 'text'],
  ['history', 'family_history'],
  ['functional', 'mobility'],
  ['functional', 'self_care'],
  ['nutrition', 'appetite'],
]

export function completenessOf(data) {
  const d = normalizeData(data)
  let filled = CORE.filter(([section, key]) => String(d[section][key] || '').trim()).length
  let total = CORE.length
  /* lists and notes count once each */
  const lists = [
    d.history.conditions.length,
    d.surgeries.surgeries.length,
    d.medications.medications.length,
    d.allergies.none ? 1 : d.allergies.allergies.length,
    d.devices.devices.length,
    d.vitals.vitals.length,
  ]
  total += lists.length
  filled += lists.filter((n) => n > 0).length
  total += 1
  if (String(d.additional.notes || '').trim() || String(d.additional.care_instructions || '').trim()) filled += 1
  return Math.round((filled / total) * 100)
}

export function allergyAlerts(data) {
  const d = normalizeData(data)
  if (d.allergies.none) return []
  return d.allergies.allergies
    .filter((row) => String(row.name || '').trim())
    .map((row) => ({ name: row.name, reaction: row.reaction || '', severity: row.severity || '' }))
}

export function conditionList(data) {
  const d = normalizeData(data)
  return d.history.conditions.filter((row) => String(row.name || '').trim())
}

export function activeMedications(data) {
  const d = normalizeData(data)
  return d.medications.medications.filter((row) => String(row.name || '').trim())
}

export function deviceList(data) {
  const d = normalizeData(data)
  return d.devices.devices.filter((row) => String(row.name || '').trim())
}

export function vitalList(data) {
  const d = normalizeData(data)
  return d.vitals.vitals.filter((row) => String(row.label || row.value || '').trim())
}
