/* الإشعارات الجماعية: نبعت إشعار لكل الأجهزة المشتركة في الموقع، ونسجّل كل
   بث في سجل بالتاريخ والنص وعدد اللي وصلهم. */

import { supabase } from './supabase.js'

function fail(error) {
  const message = String((error && error.message) || '')
  if (message.includes('not-admin')) throw new Error('not-admin')
  if (message.includes('bad-broadcast')) throw new Error('bad-broadcast')
  throw new Error(message || 'failed')
}

export async function adminBroadcastsGet() {
  if (!supabase) throw new Error('not-configured')
  const { data, error } = await supabase.rpc('admin_broadcasts_get')
  if (error) fail(error)
  return data || { rows: [], audience: { web: 0, app: 0, total: 0 } }
}

export async function adminBroadcastSend({ title, body, url }) {
  if (!supabase) throw new Error('not-configured')
  const { data, error } = await supabase.rpc('admin_broadcast_send', {
    p_title: title,
    p_body: body,
    p_url: url || '/',
  })
  if (error) fail(error)
  return data
}
