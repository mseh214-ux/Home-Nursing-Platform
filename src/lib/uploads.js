import { supabase } from './supabase.js'

/* Prescriptions and lab results live in a private bucket: the visitor can
   upload, and only the admin can open what was uploaded. */
export const DOC_BUCKET = 'prescriptions'
export const DOC_MAX = 10 * 1024 * 1024
export const DOC_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'application/pdf']

export function docOk(file) {
  if (!file) return false
  if (file.size > DOC_MAX) return false
  if (!DOC_TYPES.includes(file.type)) return false
  return true
}

/* the bucket policy wants <uuid>/<file>, so every upload lands in its own
   unguessable folder and nobody can list what is inside */
function docPath(file) {
  const id =
    typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(16).slice(2)}`

  const ext = (file.name || '').split('.').pop().toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg'
  return `${id}/file.${ext}`
}

/* uploads one file and returns what the booking stores */
export async function uploadDoc(file) {
  if (!supabase) throw new Error('supabase is not configured')
  if (!docOk(file)) throw new Error('doc-rejected')

  const path = docPath(file)
  const { error } = await supabase.storage.from(DOC_BUCKET).upload(path, file, {
    cacheControl: '3600',
    upsert: false,
    contentType: file.type,
  })

  if (error) throw error

  return { path, name: (file.name || path).slice(0, 120), type: file.type }
}

/* the admin's session can read the private file; the link lasts an hour */
export async function docLink(path) {
  if (!supabase || !path) return null
  const { data, error } = await supabase.storage.from(DOC_BUCKET).createSignedUrl(path, 3600)
  if (error) return null
  return data ? data.signedUrl : null
}

export function docLabel(doc) {
  return (doc && (doc.name || doc.path)) || ''
}
