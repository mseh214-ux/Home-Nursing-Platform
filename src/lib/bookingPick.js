/* The service page hands the booking form its picks through the session.
   They are read once and removed straight away, so a refresh opens the form
   clean instead of restoring the previous selections. */
let cache = null

export function takeBookingPick() {
  if (cache) return cache

  const pick = { serviceId: null, shift: null, docs: [] }

  try {
    const savedService = sessionStorage.getItem('medcare-pick-service')
    const savedShift = sessionStorage.getItem('medcare-pick-shift')

    if (savedService) {
      const id = Number(savedService)
      if (!Number.isNaN(id)) pick.serviceId = id
    }

    if (savedShift) pick.shift = savedShift

    const savedDocs = sessionStorage.getItem('medcare-pick-docs')
    if (savedDocs) {
      const parsed = JSON.parse(savedDocs)
      if (Array.isArray(parsed)) pick.docs = parsed
    }

    sessionStorage.removeItem('medcare-pick-service')
    sessionStorage.removeItem('medcare-pick-shift')
    sessionStorage.removeItem('medcare-pick-docs')
  } catch (e) {
    /* storage blocked, the form opens clean */
  }

  cache = pick
  return pick
}
