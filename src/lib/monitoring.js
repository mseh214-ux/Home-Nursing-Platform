/* قراءة مراقبة النظام من لوحة الإدارة: الأخطاء المتجمعة، وصحة الموقع. */

import { supabase } from './supabase.js'

function fail(error) {
  const message = String((error && error.message) || '')
  if (message.includes('not-admin')) throw new Error('not-admin')
  throw new Error(message || 'failed')
}

export async function adminErrorsGet(filters = {}) {
  if (!supabase) throw new Error('not-configured')
  const { data, error } = await supabase.rpc('admin_errors_get', {
    p_route: filters.route || null,
    p_kind: filters.kind || null,
    p_status: filters.status || null,
    p_hours: filters.hours ? Number(filters.hours) : null,
  })
  if (error) fail(error)
  return data || { rows: [], counts: {}, routes: [], kinds: [] }
}

export async function adminErrorSetStatus(id, status) {
  if (!supabase) throw new Error('not-configured')
  const { data, error } = await supabase.rpc('admin_error_set_status', {
    p_id: id,
    p_status: status,
  })
  if (error) fail(error)
  return data
}

export async function adminErrorsClear() {
  if (!supabase) throw new Error('not-configured')
  const { data, error } = await supabase.rpc('admin_errors_clear')
  if (error) fail(error)
  return data
}

export async function adminHealth() {
  if (!supabase) throw new Error('not-configured')
  const started = performance.now()
  const { data, error } = await supabase.rpc('admin_health')
  if (error) fail(error)
  return { ...(data || {}), latency_ms: Math.round(performance.now() - started) }
}

export async function adminSetNotifyError(on) {
  if (!supabase) throw new Error('not-configured')
  const { data, error } = await supabase.rpc('admin_set_notify_error', { p_on: Boolean(on) })
  if (error) fail(error)
  return data
}
