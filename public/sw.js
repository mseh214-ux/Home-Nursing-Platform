/* Medcare service worker: keeps the shell and the built assets available offline. */
const CACHE = 'medcare-v4'
const SHELL = ['/', '/index.html', '/manifest.webmanifest', '/icons/icon-192.png']

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(SHELL)).then(() => self.skipWaiting())
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  )
})

self.addEventListener('fetch', (event) => {
  const req = event.request
  if (req.method !== 'GET') return

  const url = new URL(req.url)
  const sameOrigin = url.origin === self.location.origin

  /* pages: network first so a new deploy shows up, cache as the offline fallback */
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone()
          caches.open(CACHE).then((cache) => cache.put('/index.html', copy)).catch(() => {})
          return res
        })
        .catch(() => caches.match('/index.html').then((hit) => hit || caches.match('/')))
    )
    return
  }

  /* built assets are hashed, so cache first is safe; fonts and images too */
  if (sameOrigin || /fonts\.(googleapis|gstatic)\.com/.test(url.host)) {
    event.respondWith(
      caches.match(req).then(
        (hit) =>
          hit ||
          fetch(req).then((res) => {
            if (res && res.status === 200 && (res.type === 'basic' || res.type === 'cors')) {
              const copy = res.clone()
              caches.open(CACHE).then((cache) => cache.put(req, copy)).catch(() => {})
            }
            return res
          })
      )
    )
  }
})

/* push notifications for new bookings */
/* the database trigger sends the booking as labelled lines. The notification
   itself is rebuilt from them, so the phone shows a title with the service and
   two short lines instead of the whole request dump. */
function bookingFromBody(body) {
  const keys = {
    'الاسم': 'name',
    'الموبايل': 'phone',
    'الخدمة': 'service',
    'الكود': 'code',
    'Name': 'name',
    'Phone': 'phone',
    'Service': 'service',
    'Code': 'code',
  }
  const out = {}

  String(body || '')
    .split('\n')
    .forEach((line) => {
      const cut = line.indexOf(':')
      if (cut === -1) return

      const field = keys[line.slice(0, cut).trim()]
      const value = line.slice(cut + 1).trim()

      if (field && value && !out[field]) out[field] = value
    })

  return out
}

self.addEventListener('push', (event) => {
  let data = {}
  try {
    data = event.data ? event.data.json() : {}
  } catch (e) {
    data = {}
  }

  const booking = bookingFromBody(data.body)

  const title = booking.service
    ? `حجز جديد · ${booking.service}`
    : data.title || 'حجز جديد'

  const lines = []

  if (booking.name) lines.push(booking.name)

  const second = [booking.phone, booking.code ? `كود ${booking.code}` : '']
    .filter(Boolean)
    .join(' · ')

  if (second) lines.push(second)

  const options = {
    body: lines.length ? lines.join('\n') : data.body || '',
    icon: '/icons/icon-192.png',
    /* the status-bar icon has to be a white shape on transparent,
       otherwise Android draws a grey blob */
    badge: '/icons/badge-96.png',
    dir: 'rtl',
    lang: 'ar',
    vibrate: [110, 60, 110],
    tag: booking.code ? `booking-${booking.code}` : 'medcare-booking',
    renotify: true,
    timestamp: Date.now(),
    actions: [{ action: 'open', title: 'فتح الطلب' }],
    data: { url: data.url || '/admin' },
  }

  event.waitUntil(self.registration.showNotification(title, options))
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const target = (event.notification.data && event.notification.data.url) || '/admin'

  event.waitUntil(
    self.clients
      .matchAll({ type: 'window', includeUncontrolled: true })
      .then((list) => {
        for (const client of list) {
          if (client.url.indexOf(target) !== -1 && 'focus' in client) return client.focus()
        }
        return self.clients.openWindow(target)
      })
  )
})
