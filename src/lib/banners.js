import { supabase } from './supabase.js'

/* إعلانات الموقع: بانرات يكتبها المسؤول من لوحة الإدارة وتظهر للزوار في
   المدة اللي يحددها. الصورة على bucket عام، والنصوص في جدول banners،
   وRLS هي اللي بتمنع إن إعلان موقوف أو خارج مدته يطلع لزائر. */

export const BANNER_BUCKET = 'banners'
export const BANNER_MAX = 3 * 1024 * 1024
export const BANNER_TYPES = ['image/jpeg', 'image/png', 'image/webp']

const FIELDS =
  'id, title, message, image_url, link_url, link_label, sort_order, active, starts_at, ends_at, created_at'

export function bannerImageOk(file) {
  if (!file) return false
  if (!BANNER_TYPES.includes(file.type)) return false
  return file.size <= BANNER_MAX
}

/* الإعلان ظاهر دلوقتي؟ شغال، ومبدأش لسه ولا خلص */
export function bannerLive(banner, now = Date.now()) {
  if (!banner || banner.active === false) return false

  const start = banner.starts_at ? Date.parse(banner.starts_at) : NaN
  const end = banner.ends_at ? Date.parse(banner.ends_at) : NaN

  if (!Number.isNaN(start) && start > now) return false
  if (!Number.isNaN(end) && end < now) return false
  return true
}

export function bannerStatus(banner, now = Date.now()) {
  if (!banner) return 'off'
  if (banner.active === false) return 'off'

  const start = banner.starts_at ? Date.parse(banner.starts_at) : NaN
  const end = banner.ends_at ? Date.parse(banner.ends_at) : NaN

  if (!Number.isNaN(end) && end < now) return 'ended'
  if (!Number.isNaN(start) && start > now) return 'scheduled'
  return 'live'
}

export async function listLiveBanners() {
  if (!supabase) return []

  const { data, error } = await supabase
    .from('banners')
    .select(FIELDS)
    .eq('active', true)
    .order('sort_order', { ascending: true })
    .order('created_at', { ascending: false })
    .limit(8)

  if (error) throw error

  const now = Date.now()
  return (data || []).filter((row) => bannerLive(row, now))
}

export async function listAllBanners() {
  if (!supabase) return []

  const { data, error } = await supabase
    .from('banners')
    .select(FIELDS)
    .order('sort_order', { ascending: true })
    .order('created_at', { ascending: false })
    .limit(100)

  if (error) throw error
  return data || []
}

/* الروابط بس http(s) أو مسار داخلي، عشان مفيش javascript: في اللينكات */
function cleanUrl(value) {
  const url = String(value || '').trim()
  if (!url) return null
  if (!/^https?:\/\//i.test(url) && !url.startsWith('/')) return null
  return url.slice(0, 500)
}

function stamp(value) {
  const raw = String(value || '').trim()
  if (!raw) return null
  const d = new Date(raw)
  return Number.isNaN(d.getTime()) ? null : d.toISOString()
}

export function bannerPayload(form) {
  const order = Number(form.sort_order)

  return {
    title: String(form.title || '').trim().slice(0, 90) || null,
    message: String(form.message || '').trim().slice(0, 400),
    image_url: cleanUrl(form.image_url),
    link_url: cleanUrl(form.link_url),
    link_label: String(form.link_label || '').trim().slice(0, 40) || null,
    active: form.active !== false,
    sort_order: Number.isFinite(order) ? order : 0,
    starts_at: stamp(form.starts_at),
    ends_at: stamp(form.ends_at),
  }
}

export async function createBanner(form) {
  if (!supabase) throw new Error('supabase is not configured')

  const { data, error } = await supabase
    .from('banners')
    .insert(bannerPayload(form))
    .select(FIELDS)
    .single()

  if (error) throw error
  return data
}

export async function updateBanner(id, form) {
  if (!supabase) throw new Error('supabase is not configured')

  const { data, error } = await supabase
    .from('banners')
    .update(bannerPayload(form))
    .eq('id', id)
    .select(FIELDS)
    .single()

  if (error) throw error
  return data
}

export async function setBannerActive(id, active) {
  if (!supabase) throw new Error('supabase is not configured')

  const { error } = await supabase.from('banners').update({ active }).eq('id', id)
  if (error) throw error
}

export async function deleteBanner(id) {
  if (!supabase) throw new Error('supabase is not configured')

  const { error } = await supabase.from('banners').delete().eq('id', id)
  if (error) throw error
}

/* الصورة تترفع على الـ bucket العام وترجع لينك جاهز يتخزن مع الإعلان */
export async function uploadBannerImage(file) {
  if (!supabase) throw new Error('supabase is not configured')
  if (!bannerImageOk(file)) throw new Error('banner-image-rejected')

  const ext = (file.name || '').split('.').pop().toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg'
  const id =
    typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(16).slice(2)}`

  const path = `${id}.${ext}`
  const { error } = await supabase.storage.from(BANNER_BUCKET).upload(path, file, {
    cacheControl: '3600',
    upsert: false,
    contentType: file.type,
  })

  if (error) throw error

  const { data } = supabase.storage.from(BANNER_BUCKET).getPublicUrl(path)
  return data.publicUrl
}

export function whenText(value) {
  if (!value) return ''
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return ''
  const pad = (n) => String(n).padStart(2, '0')
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} · ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

/* datetime-local بيتعامل مع التوقيت المحلي، فبنقص القيمة من غير تحويل */
export function toLocalInput(value) {
  if (!value) return ''
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return ''
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}
