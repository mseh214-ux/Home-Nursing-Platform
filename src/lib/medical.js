import { supabase } from './supabase.js'

/* the four lists inside the medical file */
export const ENTRY_KINDS = ['medication', 'lab', 'vital', 'vaccine']

export const KIND_LABEL = {
  medication: { ar: 'الأدوية', en: 'Medicines' },
  lab: { ar: 'التحاليل', en: 'Labs' },
  vital: { ar: 'العلامات الحيوية', en: 'Vital signs' },
  vaccine: { ar: 'التطعيمات', en: 'Vaccines' },
}

export async function fetchMedicalBasics(userId) {
  if (!supabase || !userId) return null
  const { data, error } = await supabase
    .from('medical_profiles')
    .select('blood_type, allergies, conditions, notes, updated_at')
    .eq('user_id', userId)
    .maybeSingle()
  if (error) throw error
  return data || null
}

export async function saveMedicalBasics(userId, patch) {
  if (!supabase) throw new Error('supabase is not configured')
  const { data, error } = await supabase
    .from('medical_profiles')
    .upsert({ user_id: userId, ...patch, updated_at: new Date().toISOString() })
    .select('blood_type, allergies, conditions, notes, updated_at')
    .maybeSingle()
  if (error) throw error
  return data
}

export async function listEntries(userId) {
  if (!supabase || !userId) return []
  const { data, error } = await supabase
    .from('medical_entries')
    .select('id, kind, title, detail, recorded_on, created_at')
    .eq('user_id', userId)
    .order('recorded_on', { ascending: false, nullsFirst: false })
    .order('created_at', { ascending: false })
    .limit(300)
  if (error) throw error
  return data || []
}

export async function addEntry(userId, entry) {
  if (!supabase) throw new Error('supabase is not configured')
  const { data, error } = await supabase
    .from('medical_entries')
    .insert({
      user_id: userId,
      kind: entry.kind,
      title: entry.title,
      detail: entry.detail || null,
      recorded_on: entry.recorded_on || null,
    })
    .select('id, kind, title, detail, recorded_on, created_at')
    .maybeSingle()
  if (error) throw error
  return data
}

export async function deleteEntry(id) {
  if (!supabase) throw new Error('supabase is not configured')
  const { error } = await supabase.from('medical_entries').delete().eq('id', id)
  if (error) throw error
}
