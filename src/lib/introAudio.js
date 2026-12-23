/* يخلي أي جزء في الصفحة يعرف إن تلاوة الافتتاح شغالة ولا لأ */
const listeners = new Set()
let playing = false

export function isIntroPlaying() {
  return playing
}

export function setIntroPlaying(value) {
  const next = Boolean(value)
  if (next === playing) return
  playing = next
  listeners.forEach((fn) => fn(playing))
}

export function onIntroPlaying(fn) {
  listeners.add(fn)
  fn(playing)
  return () => listeners.delete(fn)
}
