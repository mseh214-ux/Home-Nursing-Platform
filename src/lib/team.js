/* الفريق: بيانات الممرضين اللي بتظهر في صفحة «الفريق» على الموقع،
   وإدارتها من اللوحة. */

import { supabase } from './supabase.js'

/* تصنيفات الفريق المعتمدة — نفس التمانية اللي بتظهر في اللوحة وفي فلتر الموقع */
export const TEAM_AVAILABILITY = [
  { value: 'available', ar: 'متاح', en: 'Available' },
  { value: 'busy', ar: 'مشغول', en: 'Busy' },
  { value: 'on_leave', ar: 'في إجازة', en: 'On leave' },
]

export function availabilityLabel(value, ar = true) {
  const hit = TEAM_AVAILABILITY.find((item) => item.value === value)
  if (!hit) return ar ? 'متاح' : 'Available'
  return ar ? hit.ar : hit.en
}

export const TEAM_CATEGORIES = [
  'تمريض عام',
  'تمريض منزلي',
  'رعاية كبار السن',
  'رعاية حديثي الولادة',
  'تمريض الحالات الحرجة',
  'تمريض ما بعد العمليات',
  'تمريض الجروح',
  'تمريض الأطفال',
]

function fail(error) {
  const message = String((error && error.message) || '')
  if (message.includes('not-admin')) throw new Error('not-admin')
  if (message.includes('name-required')) throw new Error('name-required')
  throw new Error(message || 'failed')
}

export async function publicTeam() {
  if (!supabase) return []
  try {
    const { data, error } = await supabase.rpc('public_team')
    if (error) return []
    return Array.isArray(data) ? data : []
  } catch (e) {
    return []
  }
}

export async function publicTeamMember(slug) {
  if (!supabase || !slug) return null
  try {
    const { data, error } = await supabase.rpc('public_team_member', { p_slug: slug })
    if (error) return null
    return data && data.id ? data : null
  } catch (e) {
    return null
  }
}

export async function adminNursesList() {
  if (!supabase) throw new Error('not-configured')
  const { data, error } = await supabase.rpc('admin_nurses_list')
  if (error) fail(error)
  return Array.isArray(data) ? data : []
}

export async function saveNurse(row) {
  if (!supabase) throw new Error('not-configured')
  const { data, error } = await supabase.rpc('admin_nurse_save', {
    p_id: row.id || null,
    p_name: row.name,
    p_photo_url: row.photo_url || null,
    p_credentials: row.credentials || null,
    p_experience_years:
      row.experience_years === '' || row.experience_years === null || row.experience_years === undefined
        ? null
        : Number(row.experience_years),
    p_bio: row.bio || null,
    p_active: Boolean(row.active),
    p_sort_order: Number(row.sort_order) || 100,
    p_phone: row.phone || null,
    p_certificates: Array.isArray(row.certificates) ? row.certificates : [],
    p_job_title: row.job_title || null,
    p_specialty: row.specialty || null,
    p_languages: Array.isArray(row.languages) ? row.languages : [],
    p_areas: Array.isArray(row.areas) ? row.areas : [],
    p_services: Array.isArray(row.services) ? row.services : [],
    p_categories: Array.isArray(row.categories) ? row.categories : [],
    p_approved: Boolean(row.approved),
    p_availability: row.availability || 'available',
  })
  if (error) fail(error)
  return data
}

export async function deleteNurse(id) {
  if (!supabase) throw new Error('not-configured')
  const { error } = await supabase.rpc('admin_nurse_delete', { p_id: id })
  if (error) fail(error)
}

/* أرشفة بدل الحذف: العضو اللي ليه حجوزات سابقة بيتشال من الموقع ويفضل محفوظ */
export async function archiveNurse(id, archive = true) {
  if (!supabase) throw new Error('not-configured')
  const { error } = await supabase.rpc('admin_nurse_archive', { p_id: id, p_archive: archive })
  if (error) fail(error)
}

export async function activityLog(limit = 100, entityId = null) {
  if (!supabase) throw new Error('not-configured')
  const { data, error } = await supabase.rpc('admin_activity_log', {
    p_limit: limit,
    p_entity_id: entityId,
  })
  if (error) fail(error)
  return Array.isArray(data) ? data : []
}

export async function permissionsList() {
  if (!supabase) throw new Error('not-configured')
  const { data, error } = await supabase.rpc('admin_permissions_list')
  if (error) fail(error)
  return Array.isArray(data) ? data : []
}

export async function setPermission(userId, perm, value) {
  if (!supabase) throw new Error('not-configured')
  const { error } = await supabase.rpc('admin_permissions_set', {
    p_user_id: userId,
    p_perm: perm,
    p_value: value,
  })
  if (error) fail(error)
}

export async function assignBookingNurse(code, nurseId) {
  if (!supabase) throw new Error('not-configured')
  const { data, error } = await supabase.rpc('admin_booking_assign_nurse', {
    p_code: code,
    p_nurse_id: nurseId || null,
  })
  if (error) fail(error)
  return data
}

/* ملف العضو: مستندات، ملاحظات، مستحقات، جدول، حضور، وملخص أداء */
export async function nurseFile(id) {
  if (!supabase) throw new Error('not-configured')
  const { data, error } = await supabase.rpc('admin_nurse_file', { p_nurse_id: id })
  if (error) fail(error)
  return data || null
}

export async function addNurseDocument(row) {
  if (!supabase) throw new Error('not-configured')
  const { data, error } = await supabase.rpc('admin_nurse_document_add', {
    p_nurse_id: row.nurseId,
    p_title: row.title,
    p_kind: row.kind || 'other',
    p_path: row.path,
    p_mime: row.mime || null,
    p_size: row.size || null,
    p_expires: row.expires || null,
  })
  if (error) fail(error)
  return data
}

export async function deleteNurseDocument(id) {
  if (!supabase) throw new Error('not-configured')
  const { data, error } = await supabase.rpc('admin_nurse_document_delete', { p_id: id })
  if (error) fail(error)
  return data
}

export async function addNurseNote(row) {
  if (!supabase) throw new Error('not-configured')
  const { error } = await supabase.rpc('admin_nurse_note_add', {
    p_nurse_id: row.nurseId,
    p_kind: row.kind || 'note',
    p_body: row.body,
  })
  if (error) fail(error)
}

export async function resolveNurseNote(id) {
  if (!supabase) throw new Error('not-configured')
  const { error } = await supabase.rpc('admin_nurse_note_resolve', { p_id: id })
  if (error) fail(error)
}

export async function deleteNurseNote(id) {
  if (!supabase) throw new Error('not-configured')
  const { error } = await supabase.rpc('admin_nurse_note_delete', { p_id: id })
  if (error) fail(error)
}

export async function addNurseDue(row) {
  if (!supabase) throw new Error('not-configured')
  const { error } = await supabase.rpc('admin_nurse_due_add', {
    p_nurse_id: row.nurseId,
    p_kind: row.kind || 'due',
    p_amount: Number(row.amount),
    p_note: row.note || null,
    p_happened_on: row.date || null,
  })
  if (error) fail(error)
}

export async function deleteNurseDue(id) {
  if (!supabase) throw new Error('not-configured')
  const { error } = await supabase.rpc('admin_nurse_due_delete', { p_id: id })
  if (error) fail(error)
}

export async function addNurseSchedule(row) {
  if (!supabase) throw new Error('not-configured')
  const { error } = await supabase.rpc('admin_nurse_schedule_add', {
    p_nurse_id: row.nurseId,
    p_kind: row.kind || 'shift',
    p_starts_on: row.startsOn,
    p_ends_on: row.endsOn || null,
    p_note: row.note || null,
  })
  if (error) fail(error)
}

export async function deleteNurseSchedule(id) {
  if (!supabase) throw new Error('not-configured')
  const { error } = await supabase.rpc('admin_nurse_schedule_delete', { p_id: id })
  if (error) fail(error)
}

export async function addNurseAttendance(row) {
  if (!supabase) throw new Error('not-configured')
  const { error } = await supabase.rpc('admin_nurse_attendance_add', {
    p_nurse_id: row.nurseId,
    p_day: row.day,
    p_status: row.status || 'present',
    p_note: row.note || null,
  })
  if (error) fail(error)
}

export async function deleteNurseAttendance(id) {
  if (!supabase) throw new Error('not-configured')
  const { error } = await supabase.rpc('admin_nurse_attendance_delete', { p_id: id })
  if (error) fail(error)
}

/* مستندات العضو في باكت خاص: القراءة والكتابة للأدمن بس */
export const PRIVATE_BUCKET = 'team-private'

export async function uploadPrivateFile(file, nurseId) {
  if (!supabase) throw new Error('not-configured')
  if (!file) throw new Error('file-required')
  if (file.size > 10 * 1024 * 1024) throw new Error('file-too-big')

  const id =
    typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(16).slice(2)}`
  const ext = (file.name || '').split('.').pop().toLowerCase().replace(/[^a-z0-9]/g, '') || 'bin'
  const path = `${nurseId || 'general'}/${id}.${ext}`

  const { error } = await supabase.storage.from(PRIVATE_BUCKET).upload(path, file, {
    cacheControl: '0',
    upsert: false,
    contentType: file.type || 'application/octet-stream',
  })
  if (error) throw error

  return { path, mime: file.type || '', size: file.size, name: file.name || '' }
}

export async function privateFileUrl(path) {
  if (!supabase || !path) return ''
  const { data, error } = await supabase.storage.from(PRIVATE_BUCKET).createSignedUrl(path, 300)
  if (error) return ''
  return data ? data.signedUrl : ''
}

export async function removePrivateFile(path) {
  if (!supabase || !path) return
  try {
    await supabase.storage.from(PRIVATE_BUCKET).remove([path])
  } catch (e) {
    /* الملف ممكن يكون اتشال قبل كده */
  }
}

/* صور الفريق وشهاداته بتترفع على باكت «team»: قراءة عامة عشان تظهر على
   صفحة الفريق، والكتابة للأدمن بس. */
export const TEAM_BUCKET = 'team'
export const TEAM_MAX = 5 * 1024 * 1024
export const TEAM_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf']

export function teamFileOk(file) {
  if (!file) return false
  if (file.size > TEAM_MAX) return false
  if (!TEAM_TYPES.includes(file.type)) return false
  return true
}

export function teamFileUrl(path) {
  if (!path) return ''
  if (/^https?:\/\//i.test(path)) return path
  if (!supabase) return ''
  const { data } = supabase.storage.from(TEAM_BUCKET).getPublicUrl(path)
  return data ? data.publicUrl : ''
}

export async function uploadTeamFile(file) {
  if (!supabase) throw new Error('not-configured')
  if (!teamFileOk(file)) throw new Error('file-rejected')

  const id =
    typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(16).slice(2)}`
  const ext = (file.name || '').split('.').pop().toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg'
  const path = `${id}/file.${ext}`

  const { error } = await supabase.storage.from(TEAM_BUCKET).upload(path, file, {
    cacheControl: '3600',
    upsert: false,
    contentType: file.type,
  })
  if (error) throw error

  return {
    path,
    url: teamFileUrl(path),
    type: file.type === 'application/pdf' ? 'pdf' : 'image',
    name: (file.name || '').slice(0, 120),
  }
}

export async function removeTeamFile(path) {
  if (!supabase || !path || /^https?:\/\//i.test(path)) return
  try {
    await supabase.storage.from(TEAM_BUCKET).remove([path])
  } catch (e) {
    /* الملف ممكن يكون اتشال قبل كده */
  }
}
