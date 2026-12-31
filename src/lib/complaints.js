import { supabase } from './supabase.js'

/* الشكاوى والدعم: المستخدم بيبعت شكوى وياخد كود متابعة، وبيرجع يشوف الرد
   بالكود ده. القراءة والكتابة بتمر على دوال محمية في قاعدة البيانات،
   والأدمن بس هو اللي بيشوف كل الشكاوى. */

export const COMPLAINT_KINDS = [
  { value: 'complaint', label: 'شكوى', en: 'Complaint' },
  { value: 'inquiry', label: 'استفسار', en: 'Question' },
  { value: 'support', label: 'دعم', en: 'Support' },
]

export const COMPLAINT_STATUS = ['new', 'replying', 'replied', 'closed']

export const COMPLAINT_STATUS_LABEL = {
  new: 'جديدة',
  replying: 'جاري الرد',
  replied: 'تم الرد',
  closed: 'مغلق',
}

export const COMPLAINT_STATUS_LABEL_EN = {
  new: 'New',
  replying: 'Being answered',
  replied: 'Answered',
  closed: 'Closed',
}

/* الحالة بالعربي أو بالإنجليزي حسب لغة الواجهة */
export function statusLabel(status, ar = true) {
  const key = COMPLAINT_STATUS_LABEL[status] ? status : 'new'
  return ar ? COMPLAINT_STATUS_LABEL[key] : COMPLAINT_STATUS_LABEL_EN[key]
}

export function kindLabel(kind, ar = true) {
  const hit = COMPLAINT_KINDS.find((item) => item.value === kind)
  if (!hit) return ar ? 'شكوى' : 'Complaint'
  return ar ? hit.label : hit.en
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
    .select('id, code, name, phone, kind, booking_code, message, status, reply, replied_at, reply_draft, created_at')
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
    reply_draft: null,
    reply_draft_at: null,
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

/* رد مكتوب على الشكوى نفسها، بيتولد في السيرفر والمفتاح بيفضل هناك */
export async function requestComplaintReply(id) {
  if (!id || !supabase) return null

  try {
    const { data } = await supabase.auth.getSession()
    const token = data && data.session ? data.session.access_token : ''
    if (!token) return null

    const response = await fetch('/api/complaint-reply', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ complaintId: id }),
    })

    if (!response.ok) return null
    return await response.json()
  } catch (error) {
    return null
  }
}

export async function saveComplaintDraft(id, text) {
  if (!supabase) throw new Error('supabase is not configured')

  const clean = String(text || '').trim().slice(0, 1200)
  if (!clean) throw new Error('empty reply')

  const { error } = await supabase
    .from('complaints')
    .update({ reply_draft: clean, reply_draft_at: new Date().toISOString() })
    .eq('id', id)

  if (error) throw error
}

export async function clearComplaintDraft(id) {
  if (!supabase) throw new Error('supabase is not configured')

  const { error } = await supabase
    .from('complaints')
    .update({ reply_draft: null, reply_draft_at: null })
    .eq('id', id)

  if (error) throw error
}

/* مسح الرد بيرجّع الشكوى «جديدة» ويشيل الرد من صفحة المتابعة */
export async function clearComplaintReply(id) {
  if (!supabase) throw new Error('supabase is not configured')

  const { error } = await supabase
    .from('complaints')
    .update({ reply: null, replied_at: null, status: 'new' })
    .eq('id', id)

  if (error) throw error
}

/* حذف الشكوى مع اشتراكات إشعارها */
export async function deleteComplaint(id) {
  if (!supabase) throw new Error('supabase is not configured')

  /* الحذف بيوديه سلة المحذوفات، ومنها يترجع أو يتمسح نهائي */
  const { error } = await supabase.rpc('admin_trash', { p_kind: 'complaint', p_id: id })
  if (error) throw error
}
