/* متابعة بعد الزيارة: قايمة الزيارات اللي خلصت، وتسجيل إن المتابعة اتبعتت،
   ومفتاح الإرسال التلقائي (مقفول افتراضيًا). */

import { supabase } from './supabase.js'

function fail(error) {
  const message = String((error && error.message) || '')
  if (message.includes('not-admin')) throw new Error('not-admin')
  throw new Error(message || 'failed')
}

export async function adminFollowupsGet() {
  if (!supabase) throw new Error('not-configured')
  const { data, error } = await supabase.rpc('admin_followups_get')
  if (error) fail(error)
  return data || { auto: false, rows: [], sent: [] }
}

export async function adminFollowupMark(id) {
  if (!supabase) throw new Error('not-configured')
  const { data, error } = await supabase.rpc('admin_followup_mark', { p_id: id })
  if (error) fail(error)
  return data
}

export async function setFollowupAuto(on) {
  if (!supabase) throw new Error('not-configured')
  const { data, error } = await supabase.rpc('admin_set_followup_auto', { p_on: Boolean(on) })
  if (error) fail(error)
  return data
}
