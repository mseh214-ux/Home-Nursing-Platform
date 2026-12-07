/* A tiny event-based toast helper: any component can fire a toast without
   threading a provider through the tree. The Toaster component listens. */
export const TOAST_EVENT = 'medcare:toast'

export function showToast({ title, body = '', type = 'info', duration = 4200 }) {
  if (!title) return
  window.dispatchEvent(
    new CustomEvent(TOAST_EVENT, { detail: { title, body, type, duration } })
  )
}

export const toast = {
  success: (title, body) => showToast({ title, body, type: 'success' }),
  info: (title, body) => showToast({ title, body, type: 'info' }),
  error: (title, body) => showToast({ title, body, type: 'error' }),
}
