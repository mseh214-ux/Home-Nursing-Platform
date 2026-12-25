import { useEffect, useState } from 'react'
import { supabase } from './supabase.js'
import { loadCatalog } from '../data/catalog'

/* إعدادات الموقع: مصدر واحد للحاجات اللي بتتحكم من لوحة الإدارة.

   القراءة العامة بتيجي من دالة واحدة (public_site_config) عشان الموقع كله
   يستخدم نفس القيم، والكتابة من لوحة الإدارة بس (admin_settings_*). كل قيمة
   ليها افتراضي هنا، فلو الدالة اتأخرت أو فشلت الموقع بيفضل شغال زي ما هو. */

export const DEFAULT_CONFIG = {
  contact: {
    phone: '+201021323348',
    whatsapp: '201021323348',
    email: 'medcare048@gmail.com',
  },
  social: { facebook: '', instagram: '', tiktok: '' },
  /* نسبة رسوم الطلب الطارئ، بتتظبط من قسم «الأسعار» في الإدارة */
  urgent_fee_pct: 50,
  maintenance: { on: false, message: '' },
  booking: {
    work_days: '0,1,2,3,4,5,6',
    open: '00:00',
    close: '23:59',
    capacity: 0,
    horizon_days: 30,
    auto_confirm: false,
    cancel_window_hours: 0,
    min_notice_hours: 0,
  },
}

let cache = null
let loading = null
const listeners = new Set()

function merge(raw) {
  if (!raw || typeof raw !== 'object') return DEFAULT_CONFIG
  const pick = (a, b) => ({ ...a, ...(b && typeof b === 'object' ? b : {}) })
  return {
    contact: pick(DEFAULT_CONFIG.contact, raw.contact),
    social: pick(DEFAULT_CONFIG.social, raw.social),
    urgent_fee_pct: Number(raw.urgent_fee_pct ?? DEFAULT_CONFIG.urgent_fee_pct) || 0,
    maintenance: pick(DEFAULT_CONFIG.maintenance, raw.maintenance),
    booking: pick(DEFAULT_CONFIG.booking, raw.booking),
  }
}

export function getSiteConfig() {
  return cache || DEFAULT_CONFIG
}

export function subscribeSiteConfig(fn) {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

export async function loadSiteConfig(force = false) {
  if (cache && !force) return cache
  if (loading && !force) return loading

  loading = (async () => {
    if (!supabase) return getSiteConfig()
    try {
      const { data, error } = await supabase.rpc('public_site_config')
      if (!error && data) {
        cache = merge(data)
        listeners.forEach((fn) => fn(cache))
      }
    } catch (e) {
      /* the defaults keep the site exactly as it was */
    }
    loading = null
    return getSiteConfig()
  })()

  return loading
}

export function useSiteConfig() {
  const [config, setConfig] = useState(getSiteConfig)

  useEffect(() => {
    let alive = true
    const off = subscribeSiteConfig((next) => {
      if (alive) setConfig(next)
    })
    loadSiteConfig().then((next) => {
      if (alive) setConfig(next)
    })
    return () => {
      alive = false
      off()
    }
  }, [])

  return config
}

/* ---------------- helpers the pages share ---------------- */

const digits = (value) => String(value || '').replace(/[^\d]/g, '')

export const telHref = (config) => `tel:+${digits(config.contact.phone)}`

export const waNumber = (config) => digits(config.contact.whatsapp)

export const waHref = (config, text) =>
  `https://wa.me/${waNumber(config)}${text ? `?text=${encodeURIComponent(text)}` : ''}`

/* +201021323348 -> +20 102 132 3348 */
export function prettyPhone(value) {
  const raw = String(value || '').trim()
  const d = digits(raw)
  if (!d) return ''
  const plus = raw.startsWith('+') || (d.startsWith('20') && d.length === 12)
  let out = d
  if (d.startsWith('20') && d.length === 12) {
    out = `20 ${d.slice(2, 5)} ${d.slice(5, 8)} ${d.slice(8)}`
  } else if (d.length === 11 && d.startsWith('0')) {
    out = `${d.slice(0, 3)} ${d.slice(3, 6)} ${d.slice(6)}`
  }
  return plus ? `+${out}` : out
}

export function socialLinks(config) {
  const rows = [
    ['facebook', config.social.facebook, 'فيسبوك', 'Facebook'],
    ['instagram', config.social.instagram, 'إنستجرام', 'Instagram'],
    ['tiktok', config.social.tiktok, 'تيك توك', 'TikTok'],
  ]
  return rows
    .filter(([, href]) => Boolean(href))
    .map(([key, href, ar, en]) => ({ key, href, ar, en }))
}

/* ---------------- booking rules ---------------- */

export const DAY_NAMES_AR = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت']
export const DAY_NAMES_EN = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

export function workDaysOf(config) {
  const list = String(config.booking.work_days || '')
    .split(',')
    .map((n) => Number(String(n).trim()))
    .filter((n) => Number.isInteger(n) && n >= 0 && n <= 6)
  return list.length ? list : [0, 1, 2, 3, 4, 5, 6]
}

export function todayISO() {
  const now = new Date()
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60000)
  return local.toISOString().slice(0, 10)
}

export function addDays(iso, days) {
  if (!iso) return ''
  const d = new Date(`${iso}T12:00:00`)
  d.setDate(d.getDate() + Number(days || 0))
  return d.toISOString().slice(0, 10)
}

/* رسالة المشكلة في الموعد المختار، أو نص فاضي لو الموعد ماشي على القواعد.
   الفحص النهائي بيحصل في قاعدة البيانات برضه، فالصفحة مجرد توضيح مبكر. */
export function scheduleProblem(config, dateISO, timeText, ar = true) {
  const rules = config.booking
  const today = todayISO()
  const horizon = Number(rules.horizon_days) || 0
  const days = workDaysOf(config)

  if (!dateISO || !/^\d{4}-\d{2}-\d{2}$/.test(dateISO)) {
    return ar ? 'اختار تاريخ الموعد.' : 'Pick a date for the visit.'
  }

  if (dateISO < today) {
    return ar ? 'التاريخ ده فات.' : 'That date has already passed.'
  }

  if (horizon > 0 && dateISO > addDays(today, horizon)) {
    return ar
      ? `أقصى مدة للحجز المسبق ${horizon} يوم. اختار تاريخ أقرب.`
      : `Bookings open up to ${horizon} days ahead. Pick an earlier date.`
  }

  const dow = new Date(`${dateISO}T12:00:00`).getDay()
  if (!days.includes(dow)) {
    const names = (ar ? DAY_NAMES_AR : DAY_NAMES_EN).filter((_, i) => days.includes(i))
    return ar
      ? `اليوم ده مش من أيام العمل. بنستقبل الحجوزات: ${names.join('، ')}.`
      : `We don't take bookings that day. Booking days: ${names.join(', ')}.`
  }

  if (timeText) {
    const match = String(timeText).match(/^(\d{1,2}):(\d{2})/)
    if (match) {
      const minutes = Number(match[1]) * 60 + Number(match[2])
      const open = String(rules.open || '00:00').split(':').map(Number)
      const close = String(rules.close || '23:59').split(':').map(Number)
      const openMin = open[0] * 60 + (open[1] || 0)
      const closeMin = close[0] * 60 + (close[1] || 0)
      if (minutes < openMin || minutes > closeMin) {
        return ar
          ? `مواعيد العمل من ${rules.open} لـ ${rules.close}. اختار وقت جوه الفترة دي.`
          : `We work from ${rules.open} to ${rules.close}. Pick a time inside that window.`
      }
    }
  }

  return ''
}

/* كود الخطأ اللي راجع من قاعدة البيانات -> جملة يفهمها العميل */
const RULE_ERRORS = {
  'booking-full': {
    ar: 'اليوم ده بقى كامل. اختار يوم تاني، أو كلمنا على واتساب.',
    en: 'That day is fully booked. Pick another day, or message us on WhatsApp.',
  },
  'booking-closed-day': {
    ar: 'اليوم ده مش من أيام العمل. اختار يوم تاني.',
    en: 'We do not take bookings that day. Pick another day.',
  },
  'booking-closed-hours': {
    ar: 'الوقت ده بره مواعيد العمل. اختار وقت تاني.',
    en: 'That time is outside our working hours. Pick another time.',
  },
  'booking-too-far': {
    ar: 'التاريخ ده أبعد من المدة المسموح بها للحجز المسبق.',
    en: 'That date is further ahead than we accept bookings.',
  },
  'booking-past': {
    ar: 'التاريخ ده فات.',
    en: 'That date has already passed.',
  },
  'booking-too-soon': {
    ar: 'الموعد ده قريب جدًا. لازم تحجز قبل الموعد بمدة أطول.',
    en: 'That slot is too soon. Please pick a later time.',
  },
  'cancel-window': {
    ar: 'المهلة المسموح بها للإلغاء عدّت. كلمنا على واتساب وهنساعدك.',
    en: 'The cancellation window has passed. Message us on WhatsApp and we will help.',
  },
}

export function bookingErrorText(error, ar = true) {
  const message = String((error && (error.message || error.error_description)) || '')
  for (const key of Object.keys(RULE_ERRORS)) {
    if (message.includes(key)) {
      return ar ? RULE_ERRORS[key].ar : RULE_ERRORS[key].en
    }
  }
  return ''
}

export async function bookingDayInfo(dateISO) {
  if (!supabase || !dateISO) return null
  try {
    const { data, error } = await supabase.rpc('booking_day_info', { p_date: dateISO })
    if (error) return null
    return data || null
  } catch (e) {
    return null
  }
}

/* ---------------- الأسعار وحالة الخدمات ---------------- */

export async function publicServicePrices() {
  if (!supabase) return []
  try {
    const { data, error } = await supabase.rpc('public_service_prices')
    if (error) return []
    return Array.isArray(data) ? data : []
  } catch (e) {
    return []
  }
}

export async function publicServiceStatus() {
  if (!supabase) return []
  try {
    const { data, error } = await supabase.rpc('public_service_status')
    if (error) return []
    return Array.isArray(data?.soon) ? data.soon : []
  } catch (e) {
    return []
  }
}

/* الخدمات اللي معلّمة «قريبًا» بتيجي من الإعدادات، والكود مجرد افتراضي */
export function useServiceAvailability() {
  const [soon, setSoon] = useState([])

  useEffect(() => {
    let alive = true
    publicServiceStatus().then((list) => {
      if (alive) setSoon(list)
    })
    return () => {
      alive = false
    }
  }, [])

  return (service) => {
    if (!service) return false
    if (soon.length) return soon.includes(service.slug)
    return Boolean(service.soon)
  }
}

export async function checkDiscountCode(code, amount) {
  if (!supabase) return { ok: false, reason: 'not-configured' }
  const { data, error } = await supabase.rpc('check_discount', {
    p_code: code,
    p_amount: Number(amount) || 0,
  })
  if (error) return { ok: false, reason: 'error' }
  return data || { ok: false, reason: 'error' }
}

/* ---------------- admin side ---------------- */

function fail(error) {
  const message = String((error && error.message) || '')
  if (message.includes('not-admin')) throw new Error('not-admin')
  if (message.includes('user-not-found')) throw new Error('user-not-found')
  if (message.includes('cannot-remove-self')) throw new Error('cannot-remove-self')
  if (message.includes('last-admin')) throw new Error('last-admin')
  if (message.includes('bad-')) throw new Error(message.trim())
  throw new Error(message || 'failed')
}

export async function adminGetSettings() {
  if (!supabase) throw new Error('not-configured')
  const { data, error } = await supabase.rpc('admin_settings_get')
  if (error) fail(error)
  return data
}

export async function adminSaveSettings(patch) {
  if (!supabase) throw new Error('not-configured')
  const { data, error } = await supabase.rpc('admin_settings_save', { p: patch })
  if (error) fail(error)
  /* the public pages pick the change up on their next load */
  cache = null
  loadSiteConfig(true)
  return data
}

export async function adminAddAdmin(email) {
  if (!supabase) throw new Error('not-configured')
  const { data, error } = await supabase.rpc('admin_add_admin', { p_email: email })
  if (error) fail(error)
  return data
}

export async function adminRemoveAdmin(email) {
  if (!supabase) throw new Error('not-configured')
  const { data, error } = await supabase.rpc('admin_remove_admin', { p_email: email })
  if (error) fail(error)
  return data
}

export async function adminPricesGet() {
  const { data, error } = await supabase.rpc('admin_prices_get')
  if (error) fail(error)
  return data
}

export async function adminPricesSave(payload) {
  const { data, error } = await supabase.rpc('admin_prices_save', { p: payload })
  if (error) fail(error)
  cache = null
  loadSiteConfig(true)
  return data
}

export async function adminBookingHoursGet() {
  const { data, error } = await supabase.rpc('admin_booking_hours_get')
  if (error) fail(error)
  return data
}

export async function adminBookingHoursSave(payload) {
  const { data, error } = await supabase.rpc('admin_booking_hours_save', { p: payload })
  if (error) fail(error)
  cache = null
  loadSiteConfig(true)
  return data
}

export async function adminServicesStatusGet() {
  const { data, error } = await supabase.rpc('admin_services_status_get')
  if (error) fail(error)
  return data
}

export async function adminServicesList() {
  const { data, error } = await supabase.rpc('admin_services_list')
  if (error) fail(error)
  return Array.isArray(data) ? data : []
}

export async function adminServiceSave(payload) {
  const { data, error } = await supabase.rpc('admin_service_save', { p: payload })
  if (error) fail(error)
  cache = null
  loadSiteConfig(true)
  loadCatalog()
  return data
}

export async function adminServiceReorder(ids) {
  const { data, error } = await supabase.rpc('admin_service_reorder', { p_ids: ids })
  if (error) fail(error)
  loadCatalog()
  return data
}

export async function adminServicesStatusSave(soon) {
  const { data, error } = await supabase.rpc('admin_services_status_save', { p: { soon } })
  if (error) fail(error)
  loadCatalog()
  return data
}

export async function adminDiscountsGet() {
  const { data, error } = await supabase.rpc('admin_discounts_get')
  if (error) fail(error)
  return data
}

export async function adminDiscountSave(payload) {
  const { data, error } = await supabase.rpc('admin_discount_save', { p: payload })
  if (error) fail(error)
  return data
}

export async function adminDiscountDelete(id) {
  const { data, error } = await supabase.rpc('admin_discount_delete', { p_id: id })
  if (error) fail(error)
  return data
}

export async function adminGetAudit(limit = 40) {
  if (!supabase) throw new Error('not-configured')
  const { data, error } = await supabase.rpc('admin_settings_audit', { p_limit: limit })
  if (error) fail(error)
  return Array.isArray(data) ? data : []
}

export async function adminTestAlert() {
  if (!supabase) throw new Error('not-configured')
  const { data, error } = await supabase.rpc('admin_test_alert')
  if (error) fail(error)
  return data
}
