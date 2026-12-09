import { supabase } from './supabase.js'

/* The patient profile lives in public.profiles, one row per account, guarded
   by row level security so an account can only read and write its own row.
   Avatars go to the public `avatars` bucket under the account's own folder. */

export async function fetchProfile(userId) {
  if (!supabase || !userId) return null
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .maybeSingle()
  if (error) throw error
  return data || null
}

export async function saveProfile(userId, fields) {
  if (!supabase || !userId) throw new Error('auth-not-configured')
  const payload = {
    id: userId,
    full_name: fields.full_name || null,
    birth_date: fields.birth_date || null,
    gender: fields.gender || null,
    phone: fields.phone || null,
    emergency_phone: fields.emergency_phone || null,
    email: fields.email || null,
    governorate: fields.governorate || null,
    area: fields.area || null,
    address: fields.address || null,
    avatar_url: fields.avatar_url || null,
    updated_at: new Date().toISOString(),
  }
  const { error } = await supabase.from('profiles').upsert(payload, { onConflict: 'id' })
  if (error) throw error
  return true
}

export async function uploadAvatar(userId, file) {
  if (!supabase || !userId) throw new Error('auth-not-configured')
  const raw = (file.name.split('.').pop() || 'jpg').toLowerCase()
  const ext = /^[a-z0-9]{2,5}$/.test(raw) ? raw : 'jpg'
  const path = `${userId}/avatar-${Date.now()}.${ext}`
  const { error } = await supabase.storage
    .from('avatars')
    .upload(path, file, { upsert: true, contentType: file.type || 'image/jpeg' })
  if (error) throw error
  const { data } = supabase.storage.from('avatars').getPublicUrl(path)
  return data.publicUrl
}
