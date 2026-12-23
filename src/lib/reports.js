/* تقرير المناطق والخدمات: أرقام من الحجوزات الحقيقية بس. */

import { supabase } from './supabase.js'

export async function adminAreasServicesReport(from, to) {
  if (!supabase) throw new Error('not-configured')
  const { data, error } = await supabase.rpc('admin_report_areas_services', {
    p_from: from || null,
    p_to: to || null,
  })
  if (error) {
    if (String(error.message || '').includes('not-admin')) throw new Error('not-admin')
    throw new Error(String(error.message || 'failed'))
  }
  return data || { bookings: 0, revenue: 0, missing_area: 0, missing_price: 0, areas: [], services: [] }
}
