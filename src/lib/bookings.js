import { supabase } from './supabase.js'

/* the order the customer sees on the tracking page */
export const STATUS_FLOW = ['received', 'confirmed', 'on_the_way', 'done']

/* every status an admin can set, cancelled included */
export const STATUSES = [...STATUS_FLOW, 'cancelled']

export const STATUS_LABEL = {
  received: 'تم استلام الطلب',
  confirmed: 'تم تأكيد الموعد',
  on_the_way: 'الممرض في الطريق',
  done: 'تمت الخدمة',
  cancelled: 'ملغي',
}

export async function createBooking(booking) {
  if (!supabase) throw new Error('supabase is not configured')

  const { data, error } = await supabase.rpc('create_booking', {
    p_name: booking.name,
    p_phone: booking.phone,
    p_service: booking.service,
    p_request_type: booking.requestType,
    p_duration: booking.duration,
    p_nurse: booking.nurse,
    p_address: booking.address,
    p_lat: booking.lat,
    p_lng: booking.lng,
    p_date: booking.date,
    p_time: booking.time,
    p_notes: booking.notes,
    p_documents: Array.isArray(booking.documents) ? booking.documents : [],
    p_discount_code: booking.discountCode || null,
  })

  if (error) throw error
  return data
}

/* the patient's age is saved on its own once the booking exists; when the
   database has no age column yet the call fails quietly and the booking
   itself is untouched */
export async function setBookingAge(code, age) {
  if (!supabase || !code) return

  const value = Number(age)
  if (!Number.isFinite(value) || value < 0) return

  const { error } = await supabase.rpc('set_booking_age', {
    p_code: code,
    p_age: Math.round(value),
  })

  if (error) return
}

export async function setBookingGender(code, gender) {
  if (!supabase || !code) return
  if (gender !== 'male' && gender !== 'female') return

  const { error } = await supabase.rpc('set_booking_gender', {
    p_code: code,
    p_gender: gender,
  })

  if (error) return
}

/* العضو اللي الزائر طلبه من صفحته؛ بيتكتب بعد ما الحجز يتعمل، ولو الدالة
   لسه مش موجودة الحجز نفسه بيفضل سليم */
export async function setBookingRequestedNurse(code, nurseId, nurseName) {
  if (!supabase || !code || !nurseName) return

  const { error } = await supabase.rpc('set_booking_requested_nurse', {
    p_code: code,
    p_nurse_id: nurseId || null,
    p_nurse_name: String(nurseName).slice(0, 120),
  })

  if (error) return
}

export async function trackBooking(code) {
  if (!supabase) throw new Error('supabase is not configured')

  const { data, error } = await supabase.rpc('track_booking', {
    p_code: code,
  })

  if (error) throw error
  return Array.isArray(data) ? data[0] || null : data
}

export async function cancelBooking(code, reason) {
  if (!supabase) throw new Error('supabase is not configured')

  const { data, error } = await supabase.rpc('cancel_booking', {
    p_code: code,
    p_reason: reason ? String(reason).slice(0, 300) : null,
  })

  if (error) throw error
  return Array.isArray(data) ? data[0] || null : data
}

export async function listBookings() {
  if (!supabase) throw new Error('supabase is not configured')

  /* الملغي بيتأرشف تلقائيًا: بيختفي من القايمة وبيروح المحذوفات */
  const { data, error } = await supabase
    .from('bookings')
    .select('*')
    .is('archived_at', null)
    .order('created_at', { ascending: false })
    .limit(200)

  if (error) throw error
  return data || []
}

export async function setBookingStatus(id, status) {
  if (!supabase) throw new Error('supabase is not configured')

  const { error } = await supabase
    .from('bookings')
    .update({ status })
    .eq('id', id)

  if (error) throw error
}

export function trackUrl(code) {
  return `${window.location.origin}/track?code=${encodeURIComponent(code)}`
}

export async function deleteBooking(id) {
  if (!supabase) throw new Error('supabase is not configured')

  /* الحذف بيوديه سلة المحذوفات، ومنها يترجع أو يتمسح نهائي */
  const { error } = await supabase.rpc('admin_trash', { p_kind: 'booking', p_id: id })
  if (error) throw error
}

export async function saveBookingNotes(id, notes) {
  if (!supabase) throw new Error('supabase is not configured')

  const { error } = await supabase
    .from('bookings')
    .update({ admin_notes: notes })
    .eq('id', id)

  if (error) throw error
}

/* بيانات الفلوس والتنفيذ اللي بتغذي ملف الإكسل */
export async function saveBookingMoney(id, fields) {
  if (!supabase) throw new Error('supabase is not configured')

  const patch = {}
  const numbers = ['price', 'urgent_fee', 'discount', 'paid_amount', 'nurse_wage', 'extra_expenses', 'refund_amount']
  const texts = ['payment_method', 'payment_status', 'nurse_name', 'refund_status']
  const ints = ['rating']

  numbers.forEach((key) => {
    if (key in fields) patch[key] = fields[key] === '' || fields[key] === null ? null : Number(fields[key])
  })
  texts.forEach((key) => {
    if (key in fields) patch[key] = fields[key] === '' ? null : fields[key]
  })
  ints.forEach((key) => {
    if (key in fields) patch[key] = fields[key] === '' || fields[key] === null ? null : Number(fields[key])
  })

  if (!Object.keys(patch).length) return

  const { error } = await supabase.from('bookings').update(patch).eq('id', id)
  if (error) throw error
}

/* who changed the status and when, newest first */
export async function listStatusEvents(bookingId) {
  if (!supabase) throw new Error('supabase is not configured')

  const { data, error } = await supabase
    .from('booking_status_events')
    .select('id, status, changed_by, changed_at')
    .eq('booking_id', bookingId)
    .order('changed_at', { ascending: false })
    .limit(50)

  if (error) throw error
  return data || []
}

/* the signed-in patient's own bookings, via a security definer function */
export async function myBookings() {
  if (!supabase) throw new Error('supabase is not configured')

  const { data, error } = await supabase.rpc('my_bookings')

  if (error) throw error
  return data || []
}

/* حجز من اللوحة: نفس قواعد الموقع، إلا لو الأدمن قرر يتجاوزها بنفسه.
   بيرجع { id, code, status, price, discount, overridden }. */
export async function createAdminBooking(payload) {
  if (!supabase) throw new Error('supabase is not configured')

  const { data, error } = await supabase.rpc('admin_create_booking', {
    p_name: payload.name,
    p_phone: payload.phone,
    p_service: payload.service,
    p_duration: payload.duration || null,
    p_request_type: payload.requestType === 'scheduled' ? 'scheduled' : 'urgent',
    p_date: payload.date || null,
    p_time: payload.time || null,
    p_address: payload.address || null,
    p_notes: payload.notes || null,
    p_discount_code: payload.discountCode || null,
    p_price: payload.price === '' || payload.price === null || payload.price === undefined
      ? null
      : Number(payload.price),
    p_override: Boolean(payload.override),
    p_override_note: payload.overrideNote || null,
  })

  if (error) throw error
  return data
}
