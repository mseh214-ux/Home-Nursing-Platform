/* الفريق: بيانات الممرضين اللي بتظهر في صفحة «الفريق» على الموقع،
   وإدارتها من اللوحة. */

import { supabase } from './supabase.js'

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
  })
  if (error) fail(error)
  return data
}

export async function deleteNurse(id) {
  if (!supabase) throw new Error('not-configured')
  const { error } = await supabase.rpc('admin_nurse_delete', { p_id: id })
  if (error) fail(error)
}
