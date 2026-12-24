import { getServices } from '../data/catalog'

/* الحجز القديم بيخزن اسم الخدمة، والجديد ممكن يوصل بالـ id — الاتنين بيتعرضوا بالاسم. */
export function serviceLabel(value, t) {
  if (value === null || value === undefined || value === '') return '-'
  const services = getServices()
  const found = services.find(
    (s) =>
      String(s.id) === String(value) ||
      s.title === value ||
      s.slug === value ||
      (t && t(s.title) === value)
  )
  if (!found) return String(value)
  return t ? t(found.title) : found.title
}
