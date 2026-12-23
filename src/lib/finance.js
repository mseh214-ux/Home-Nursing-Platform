import { supabase } from './supabase.js'

/* إعدادات الموقع المالية: العمولة، رسوم العاجل، أجر الممرض الافتراضي */
export async function getSettings() {
  if (!supabase) return {}
  const { data, error } = await supabase.from('site_settings').select('key, value')
  if (error) throw error
  const out = {}
  ;(data || []).forEach((row) => {
    out[row.key] = row.value
  })
  return out
}

export async function saveSetting(key, value) {
  if (!supabase) throw new Error('supabase is not configured')
  const { error } = await supabase
    .from('site_settings')
    .upsert({ key, value: String(value), updated_at: new Date().toISOString() }, { onConflict: 'key' })
  if (error) throw error
}

/* أسعار الخدمات: سعر لكل خدمة ولكل مدة */
export async function listServicePrices() {
  if (!supabase) return []
  const { data, error } = await supabase
    .from('service_prices')
    .select('id, service, duration, price, urgent_fee')
    .order('service')
  if (error) throw error
  return data || []
}

export async function saveServicePrice({ service, duration, price, urgent_fee }) {
  if (!supabase) throw new Error('supabase is not configured')
  const { error } = await supabase.from('service_prices').upsert(
    {
      service,
      duration,
      price: Number(price) || 0,
      urgent_fee: Number(urgent_fee) || 0,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'service,duration' }
  )
  if (error) throw error
}

export async function priceFor(service, duration) {
  if (!supabase) return null
  const { data, error } = await supabase
    .from('service_prices')
    .select('price, urgent_fee')
    .eq('service', service)
    .eq('duration', duration)
    .maybeSingle()
  if (error) return null
  return data
}

/* الممرضين وأجورهم */
export async function listNurses() {
  if (!supabase) return []
  const { data, error } = await supabase
    .from('nurses')
    .select('id, name, phone, active, default_wage')
    .order('name')
  if (error) throw error
  return data || []
}

export async function saveNurse(nurse) {
  if (!supabase) throw new Error('supabase is not configured')
  const payload = {
    name: String(nurse.name || '').trim(),
    phone: nurse.phone || null,
    active: nurse.active !== false,
    default_wage: Number(nurse.default_wage) || 0,
  }
  if (!payload.name) throw new Error('name required')

  if (nurse.id) {
    const { error } = await supabase.from('nurses').update(payload).eq('id', nurse.id)
    if (error) throw error
    return nurse.id
  }

  const { data, error } = await supabase.from('nurses').insert(payload).select('id').single()
  if (error) throw error
  return data.id
}

export async function deleteNurse(id) {
  if (!supabase) throw new Error('supabase is not configured')
  const { error } = await supabase.from('nurses').delete().eq('id', id)
  if (error) throw error
}

/* سجل الدفعات */
export async function listPayments(bookingId) {
  if (!supabase) return []
  const { data, error } = await supabase
    .from('payments')
    .select('id, amount, method, note, paid_at')
    .eq('booking_id', bookingId)
    .order('paid_at', { ascending: false })
  if (error) throw error
  return data || []
}

export async function addPayment({ bookingId, amount, method, note }) {
  if (!supabase) throw new Error('supabase is not configured')
  const { error } = await supabase.from('payments').insert({
    booking_id: bookingId,
    amount: Number(amount) || 0,
    method: method || null,
    note: note || null,
  })
  if (error) throw error
}

export async function removePayment(id) {
  if (!supabase) throw new Error('supabase is not configured')
  const { error } = await supabase.from('payments').delete().eq('id', id)
  if (error) throw error
}
