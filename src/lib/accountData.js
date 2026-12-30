import { supabase } from './supabase.js'
import { getServices } from '../data/catalog.js'

/* بيانات لوحة الحساب: أفراد الأسرة، العناوين المحفوظة، المفضلة، وسجل الأنشطة.
   كل جدول محمي بـ RLS على صاحب الحساب نفسه، فالحساب بيشوف صفوفه هو بس.
   لو الداتابيز مش متاحة بترجع القوائم فاضية بدل ما الصفحة تقع. */


/* اسم الخدمة بيتعرض بلغة الواجهة: الحجز بيخزن الاسم العربي، وبنقابله
   بالكتالوج عشان الإنجليزي يقراه إنجليزي */
export function serviceName(value, ar) {
  if (value === null || value === undefined || value === '') return ar ? 'خدمة' : 'Service'
  const services = getServices()
  const found = services.find(
    (s) =>
      String(s.id) === String(value) ||
      s.title === value ||
      s.slug === value ||
      s.titleEn === value,
  )
  if (!found) return String(value)
  return ar ? found.title : found.titleEn || found.title
}

/* ---------- أفراد الأسرة ---------- */

export async function listFamily(ownerId) {
  if (!supabase || !ownerId) return []
  const { data, error } = await supabase
    .from('family_members')
    .select('*')
    .eq('owner_id', ownerId)
    .order('created_at', { ascending: true })
  if (error) throw error
  return data || []
}

export async function saveFamilyMember(ownerId, member) {
  if (!supabase || !ownerId) throw new Error('auth-not-configured')
  const payload = {
    owner_id: ownerId,
    full_name: (member.full_name || '').trim(),
    relation: member.relation || null,
    gender: member.gender || null,
    birth_date: member.birth_date || null,
    phone: member.phone || null,
    blood_type: member.blood_type || null,
    allergies: member.allergies || null,
    conditions: member.conditions || null,
    notes: member.notes || null,
    updated_at: new Date().toISOString(),
  }
  const query = member.id
    ? supabase.from('family_members').update(payload).eq('id', member.id).select().maybeSingle()
    : supabase.from('family_members').insert(payload).select().maybeSingle()
  const { data, error } = await query
  if (error) throw error
  return data
}

export async function removeFamilyMember(id) {
  if (!supabase || !id) throw new Error('auth-not-configured')
  const { error } = await supabase.from('family_members').delete().eq('id', id)
  if (error) throw error
  return true
}

/* ---------- العناوين المحفوظة ---------- */

export async function listAddresses(ownerId) {
  if (!supabase || !ownerId) return []
  const { data, error } = await supabase
    .from('saved_addresses')
    .select('*')
    .eq('owner_id', ownerId)
    .order('is_default', { ascending: false })
    .order('created_at', { ascending: true })
  if (error) throw error
  return data || []
}

export async function saveAddress(ownerId, address) {
  if (!supabase || !ownerId) throw new Error('auth-not-configured')
  const payload = {
    owner_id: ownerId,
    label: (address.label || '').trim() || null,
    governorate: address.governorate || null,
    area: address.area || null,
    address: (address.address || '').trim(),
    landmark: address.landmark || null,
    phone: address.phone || null,
    lat: address.lat === '' || address.lat === undefined ? null : Number(address.lat),
    lon: address.lon === '' || address.lon === undefined ? null : Number(address.lon),
    updated_at: new Date().toISOString(),
  }
  if (address.is_default) payload.is_default = true

  const query = address.id
    ? supabase.from('saved_addresses').update(payload).eq('id', address.id).select().maybeSingle()
    : supabase.from('saved_addresses').insert(payload).select().maybeSingle()
  const { data, error } = await query
  if (error) throw error
  if (address.is_default && data && data.id) {
    /* عنوان واحد بس بيفضل الافتراضي */
    await supabase
      .from('saved_addresses')
      .update({ is_default: false })
      .eq('owner_id', ownerId)
      .neq('id', data.id)
  }
  return data
}

export async function makeDefaultAddress(ownerId, id) {
  if (!supabase || !ownerId || !id) throw new Error('auth-not-configured')
  const { error } = await supabase
    .from('saved_addresses')
    .update({ is_default: false })
    .eq('owner_id', ownerId)
  if (error) throw error
  const second = await supabase.from('saved_addresses').update({ is_default: true }).eq('id', id)
  if (second.error) throw second.error
  return true
}

export async function removeAddress(id) {
  if (!supabase || !id) throw new Error('auth-not-configured')
  const { error } = await supabase.from('saved_addresses').delete().eq('id', id)
  if (error) throw error
  return true
}

/* ---------- المفضلة ---------- */

export async function listFavorites(ownerId) {
  if (!supabase || !ownerId) return []
  const { data, error } = await supabase
    .from('account_favorites')
    .select('id, service_key, created_at')
    .eq('owner_id', ownerId)
    .order('created_at', { ascending: false })
  if (error) throw error
  return data || []
}

export async function addFavorite(ownerId, serviceKey) {
  if (!supabase || !ownerId || !serviceKey) throw new Error('auth-not-configured')
  const { error } = await supabase
    .from('account_favorites')
    .insert({ owner_id: ownerId, service_key: serviceKey })
  if (error && error.code !== '23505') throw error
  return true
}

export async function removeFavorite(ownerId, serviceKey) {
  if (!supabase || !ownerId || !serviceKey) throw new Error('auth-not-configured')
  const { error } = await supabase
    .from('account_favorites')
    .delete()
    .eq('owner_id', ownerId)
    .eq('service_key', serviceKey)
  if (error) throw error
  return true
}

/* ---------- سجل الأنشطة ---------- */

export async function logActivity(ownerId, action, detail) {
  if (!supabase || !ownerId) return
  try {
    await supabase.from('account_activity').insert({
      owner_id: ownerId,
      action,
      detail: detail || null,
    })
  } catch (e) {
    /* السجل مش هيوقف أي عملية أساسية */
  }
}

export async function listActivity(ownerId, limit) {
  if (!supabase || !ownerId) return []
  const { data, error } = await supabase
    .from('account_activity')
    .select('id, action, detail, created_at')
    .eq('owner_id', ownerId)
    .order('created_at', { ascending: false })
    .limit(limit || 100)
  if (error) throw error
  return data || []
}

/* ---------- الفواتير: من بيانات الحجز نفسها ---------- */

const num = (value) => {
  const n = Number(value)
  return Number.isFinite(n) ? n : 0
}

/* كل حجز مدفوع/غير مدفوع بيبقى فاتورة. المبلغ النهائي هو السعر بعد الخصم
   وزائد رسوم الطوارئ، والمدفوع هو اللي اتسجل في الحجز. */
export function invoiceOf(booking) {
  const price = num(booking.price)
  const urgent = num(booking.urgent_fee)
  const discount = num(booking.discount)
  const refund = num(booking.refund_amount)
  const total = Math.max(0, price + urgent - discount)
  const paid = num(booking.paid_amount)
  const remaining = Math.max(0, total - paid)
  const refunded = refund > 0 ? refund : 0

  let status = 'unpaid'
  if (total > 0 && remaining <= 0) status = 'paid'
  else if (paid > 0) status = 'partial'
  if (refunded > 0) status = 'refunded'

  return {
    id: booking.id,
    code: booking.code,
    service: booking.service,
    date: booking.scheduled_date || booking.created_at,
    total,
    paid,
    remaining,
    refunded,
    status,
    method: booking.payment_method || '',
    methodStatus: booking.payment_status || '',
    priced: total > 0,
  }
}

export function invoiceTotals(invoices) {
  return invoices.reduce(
    (acc, inv) => ({
      total: acc.total + inv.total,
      paid: acc.paid + inv.paid,
      remaining: acc.remaining + inv.remaining,
      refunded: acc.refunded + inv.refunded,
    }),
    { total: 0, paid: 0, remaining: 0, refunded: 0 },
  )
}

export function money(value, ar) {
  const n = num(value)
  /* أرقام لاتينية زي باقي الموقع، والجنيه بعده */
  const text = n.toLocaleString('en-US', { maximumFractionDigits: 2 })
  return ar ? `${text} ج.م` : `EGP ${text}`
}

/* ---------- الإشعارات: من أحداث حقيقية في الحساب ---------- */

const READ_KEY = 'medcare-account-notif-read'

export function notifReadIds() {
  try {
    const saved = JSON.parse(localStorage.getItem(READ_KEY) || '[]')
    return Array.isArray(saved) ? saved : []
  } catch (e) {
    return []
  }
}

export function markNotifsRead(ids) {
  try {
    const all = new Set([...notifReadIds(), ...ids])
    localStorage.setItem(READ_KEY, JSON.stringify([...all].slice(-300)))
  } catch (e) {
    /* التخزين مقفول، الإشعار هيفضل مقروء من غير علامة */
  }
}

/* معرّفات الإشعارات بتتكوّن من الصفوف الحقيقية نفسها، فالشاشة اللي فيها
   الشارات والمركز بيعرضوا نفس العدد بالظبط */
export function notificationIds({ bookings, replies, tickets }) {
  const ids = []
  ;(bookings || []).forEach((b) => {
    if (b.status && b.status !== 'cancelled') ids.push(`booking-${b.id || b.code}-${b.status}`)
  })
  ;(replies || []).forEach((r) => ids.push(`review-${r.id}-${r.admin_reply_at}`))
  ;(tickets || []).forEach((t) => ids.push(`ticket-${t.id}`))
  return ids
}

export function unreadNotifications(payload) {
  const read = new Set(notifReadIds())
  return notificationIds(payload).filter((id) => !read.has(id)).length
}
