/* سلة المحذوفات: الحذف بينقل الصف للسلة بدل ما يمسحه خالص، والاسترجاع بيرجّعه
   زي ما كان بكل حاجته المرتبطة بيه. */

import { supabase } from './supabase.js'

function fail(error) {
  const message = String((error && error.message) || '')
  if (message.includes('not-admin')) throw new Error('not-admin')
  if (message.includes('not-found')) throw new Error('not-found')
  if (message.includes('already-exists')) throw new Error('already-exists')
  if (message.includes('bad-kind')) throw new Error('bad-kind')
  throw new Error(message || 'failed')
}

export async function adminTrashGet() {
  if (!supabase) throw new Error('not-configured')
  const { data, error } = await supabase.rpc('admin_trash_get')
  if (error) fail(error)
  return data || { rows: [], counts: {}, purged: 0 }
}

export async function adminTrash(kind, id) {
  if (!supabase) throw new Error('not-configured')
  const { data, error } = await supabase.rpc('admin_trash', { p_kind: kind, p_id: id })
  if (error) fail(error)
  return data
}

export async function adminUntrash(id) {
  if (!supabase) throw new Error('not-configured')
  const { data, error } = await supabase.rpc('admin_untrash', { p_id: id })
  if (error) fail(error)
  return data
}

export async function adminTrashPurge(id) {
  if (!supabase) throw new Error('not-configured')
  const { data, error } = await supabase.rpc('admin_trash_purge', { p_id: id })
  if (error) fail(error)
  return data
}
