import { supabase } from './supabase.js'

/* الشكاوى والدعم: المستخدم بيبعت شكوى وياخد كود متابعة، وبيرجع يشوف الرد
   بالكود ده. القراءة والكتابة بتمر على دوال محمية في قاعدة البيانات،
   والأدمن بس هو اللي بيشوف كل الشكاوى. */

export const COMPLAINT_KINDS = [
  { value: 'complaint', label: 'شكوى' },
  { value: 'inquiry', label: 'استفسار' },
  { value: 'support', label: 'دعم' },
]

export const COMPLAINT_STATUS = ['new', 'replying', 'replied', 'closed']

export const COMPLAINT_STATUS_LABEL = {
  new: 'جديدة',
  replying: 'جاري الرد',
  replied: 'تم الرد',
  closed: 'مغلق',
}

export function kindLabel(kind) {
  const hit = COMPLAINT_KINDS.find((item) => item.value === kind)
  return hit ? hit.label : 'شكوى'
}

export async function createComplaint({ name, phone, kind, bookingCode, message }) {
  if (!supabase) throw new Error('supabase is not configured')

  const { data, error } = await supabase.rpc('create_complaint', {
    p_name: name,
    p_phone: phone,
    p_kind: kind,
    p_booking_code: bookingCode || '',
    p_message: message,
  })

  if (error) throw error
  return data
}

export async function getComplaint(code) {
  if (!supabase) return null

  const { data, error } = await supabase.rpc('get_complaint', { p_code: code })
  if (error) throw error
  return data || null
}

export async function saveComplaintPush(code, subscription) {
  if (!supabase) throw new Error('supabase is not configured')

  const json = subscription.toJSON()
  const { error } = await supabase.rpc('save_complaint_push', {
    p_code: code,
    p_endpoint: json.endpoint,
    p_p256dh: json.keys.p256dh,
    p_auth: json.keys.auth,
  })

  if (error) throw error
}

/* الأدمن بس: سياسات الجدول بتسمح بالقراءة والتعديل للحسابات الإدارية،
   وأي حساب تاني بيرجع فاضي أو بيترفض. */
export async function listComplaints() {
  if (!supabase) return []

  const { data, error } = await supabase
    .from('complaints')
    .select('id, code, name, phone, kind, booking_code, message, status, reply, replied_at, created_at, reply_auto')
    .order('created_at', { ascending: false })
    .limit(300)

  if (error) throw error
  return data || []
}

export async function replyToComplaint(id, { reply, status }) {
  if (!supabase) throw new Error('supabase is not configured')

  const text = String(reply || '').trim().slice(0, 1500)
  const patch = {
    reply: text || null,
    replied_at: text ? new Date().toISOString() : null,
    /* a real answer replaces the automatic one */
    reply_auto: false,
  }

  if (status) patch.status = status
  else if (text) patch.status = 'replied'

  const { error } = await supabase.from('complaints').update(patch).eq('id', id)
  if (error) throw error
}

export async function setComplaintStatus(id, status) {
  if (!supabase) throw new Error('supabase is not configured')

  const { error } = await supabase.from('complaints').update({ status }).eq('id', id)
  if (error) throw error
}

/* الرد التلقائي: نص واحد بيستخدمه الموقع، والأدمن بس هو اللي بيعدله */
export async function getAutoReply() {
  if (!supabase) return { text: '', on: true }

  const { data, error } = await supabase.rpc('complaint_auto_reply_get')
  if (error) throw error
  return data || { text: '', on: true }
}

export async function saveAutoReply(text, on) {
  if (!supabase) throw new Error('supabase is not configured')

  const { data, error } = await supabase.rpc('complaint_auto_reply_save', {
    p_text: String(text || '').trim().slice(0, 600),
    p_on: Boolean(on),
  })

  if (error) throw error
  return data
}
