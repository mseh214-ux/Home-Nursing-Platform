/* حسابات العملاء: قايمة كل اللي عملوا حساب على الموقع، وتفاصيل كل حساب،
   وإيقاف/تفعيل. مفيش حذف نهائي لأي حساب. */

import { supabase } from './supabase.js'

function fail(error) {
  const message = String((error && error.message) || '')
  if (message.includes('not-admin')) throw new Error('not-admin')
  if (message.includes('account-not-found')) throw new Error('account-not-found')
  throw new Error(message || 'failed')
}

export async function listAccounts(search) {
  if (!supabase) throw new Error('not-configured')
  const { data, error } = await supabase.rpc('admin_accounts_list', {
    p_search: search ? String(search).trim() : null,
  })
  if (error) fail(error)
  return Array.isArray(data) ? data : []
}

export async function accountDetail(id) {
  if (!supabase) throw new Error('not-configured')
  const { data, error } = await supabase.rpc('admin_account_detail', { p_id: id })
  if (error) fail(error)
  return data || null
}

export async function setAccountStatus(id, status, reason) {
  if (!supabase) throw new Error('not-configured')
  const { data, error } = await supabase.rpc('admin_account_set_status', {
    p_id: id,
    p_status: status,
    p_reason: reason ? String(reason).slice(0, 300) : null,
  })
  if (error) fail(error)
  return data
}

/* حالة حساب المستخدم الحالي — الموقع بيستخدمها عشان يوقف الحساب الموقوف */
export async function myAccountStatus() {
  if (!supabase) return 'guest'
  try {
    const { data, error } = await supabase.rpc('my_account_status')
    if (error) return 'active'
    return String(data || 'active')
  } catch (e) {
    return 'active'
  }
}
