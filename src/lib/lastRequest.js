/* Remembers the request codes this browser booked, newest first, so the
   patient can come back later and find every request without retyping them. */
const KEY = 'medcare-last-request'
const HIDDEN_KEY = 'medcare-last-request-hidden'
const MAX = 10

function readRaw() {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    /* older builds stored a single { code, name } object */
    const items = Array.isArray(parsed) ? parsed : parsed && parsed.code ? [parsed] : []
    return items.filter((item) => item && item.code)
  } catch (e) {
    return []
  }
}

export function saveLastRequest(code, name) {
  if (!code) return
  try {
    const next = [
      { code, name: name || '', at: Date.now() },
      ...readRaw().filter((item) => item.code !== code),
    ].slice(0, MAX)
    localStorage.setItem(KEY, JSON.stringify(next))
    /* a fresh booking brings the strip back even if it was dismissed */
    localStorage.removeItem(HIDDEN_KEY)
  } catch (e) {
    /* private mode or blocked storage: the code is still on screen */
  }
}

export function readLastRequests() {
  return readRaw()
}

export function readLastRequest() {
  return readRaw()[0] || null
}

/* the strip stays hidden until the next booking */
export function hideStrip() {
  try {
    localStorage.setItem(HIDDEN_KEY, '1')
  } catch (e) {
    /* nothing to hide */
  }
}

export function isStripHidden() {
  try {
    return localStorage.getItem(HIDDEN_KEY) === '1'
  } catch (e) {
    return false
  }
}

/* "my data" setting: forget the codes saved on this device */
export function clearLastRequests() {
  try {
    localStorage.removeItem(KEY)
    localStorage.removeItem(HIDDEN_KEY)
  } catch (e) {
    /* nothing stored */
  }
}
