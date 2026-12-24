import { supabase } from './supabase.js'

/* public half of the VAPID key pair; the private half lives in the Vercel function */
const VAPID_PUBLIC_KEY =
  'BJS-vutGeKhe-ibr1VN2qNXha7VVdOIRKpsP22teKRReKu_5zDefwGGnqlmwD7By80mPHjtYt-MPwcGEwe29alU'

function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4)
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/')
  const raw = atob(base64)
  const output = new Uint8Array(raw.length)

  for (let i = 0; i < raw.length; i += 1) {
    output[i] = raw.charCodeAt(i)
  }

  return output
}

export function pushSupported() {
  return (
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window
  )
}

export async function currentPushSubscription() {
  if (!pushSupported()) return null

  const registration = await navigator.serviceWorker.ready
  return registration.pushManager.getSubscription()
}

export async function enablePush() {
  if (!pushSupported()) throw new Error('push-unsupported')

  const permission = await Notification.requestPermission()
  if (permission !== 'granted') throw new Error('permission-denied')

  const registration = await navigator.serviceWorker.ready
  const existing = await registration.pushManager.getSubscription()

  const subscription =
    existing ||
    (await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY),
    }))

  await saveSubscription(subscription)
  return true
}

/* the browser keeps a subscription even when the row never reached the database,
   so saving is separate from subscribing and safe to repeat */
export async function saveSubscription(subscription) {
  const json = subscription.toJSON()
  const { error } = await supabase.rpc('save_push_subscription', {
    p_endpoint: json.endpoint,
    p_p256dh: json.keys.p256dh,
    p_auth: json.keys.auth,
  })

  if (error) throw error
}

/* Patient side: subscribe this device to updates about one request.
   The row is keyed by the booking code, so only that patient's device gets
   pushed when the status changes. */
export async function enablePatientPush(code) {
  if (!pushSupported()) throw new Error('push-unsupported')
  if (!code) throw new Error('missing-code')

  const permission = await Notification.requestPermission()
  if (permission !== 'granted') throw new Error('permission-denied')

  const registration = await navigator.serviceWorker.ready
  const existing = await registration.pushManager.getSubscription()

  const subscription =
    existing ||
    (await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY),
    }))

  const json = subscription.toJSON()
  const { error } = await supabase.rpc('save_patient_push', {
    p_code: code,
    p_endpoint: json.endpoint,
    p_p256dh: json.keys.p256dh,
    p_auth: json.keys.auth,
  })

  if (error) throw error
  return true
}

/* Support side: subscribe this device to the answer on one complaint.
   The row is keyed by the follow-up code, so only that person's device is
   pushed when the reply is written. */
export async function enableComplaintPush(code) {
  if (!pushSupported()) throw new Error('push-unsupported')
  if (!code) throw new Error('missing-code')

  const permission = await Notification.requestPermission()
  if (permission !== 'granted') throw new Error('permission-denied')

  const registration = await navigator.serviceWorker.ready
  const existing = await registration.pushManager.getSubscription()

  const subscription =
    existing ||
    (await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY),
    }))

  const json = subscription.toJSON()
  const { error } = await supabase.rpc('save_complaint_push', {
    p_code: code,
    p_endpoint: json.endpoint,
    p_p256dh: json.keys.p256dh,
    p_auth: json.keys.auth,
  })

  if (error) throw error
  return true
}

/* Visitor side: subscribe this device to the management's answer on one review.
   The row is keyed by the review id, so only the visitor who wrote it is pushed
   when a reply is posted. */
export async function enableReviewPush(reviewId) {
  if (!pushSupported()) throw new Error('push-unsupported')
  if (!reviewId) throw new Error('missing-review')

  const permission = Notification.permission === 'default'
    ? await Notification.requestPermission()
    : Notification.permission
  if (permission !== 'granted') throw new Error('permission-denied')

  const registration = await navigator.serviceWorker.ready
  const existing = await registration.pushManager.getSubscription()

  const subscription =
    existing ||
    (await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY),
    }))

  const json = subscription.toJSON()
  const { error } = await supabase.rpc('save_review_push', {
    p_review_id: reviewId,
    p_endpoint: json.endpoint,
    p_p256dh: json.keys.p256dh,
    p_auth: json.keys.auth,
  })

  if (error) throw error
  return true
}

/* The browser can keep a subscription that never made it into the database
   (a failed save, a cleared row, a reinstall), and then no push reaches the
   device at all. Re-saving on load heals that without asking the user. */
export async function refreshPushSubscription() {
  if (!pushSupported()) return false
  if (typeof Notification === 'undefined') return false
  if (Notification.permission !== 'granted') return false

  try {
    const registration = await navigator.serviceWorker.ready
    const subscription = await registration.pushManager.getSubscription()
    if (!subscription) return false

    await saveSubscription(subscription)
    return true
  } catch (e) {
    return false
  }
}

/* Stop pushes to this device: drops the browser subscription. */
export async function disablePush() {
  const subscription = await currentPushSubscription()
  if (subscription) await subscription.unsubscribe()
  return true
}
