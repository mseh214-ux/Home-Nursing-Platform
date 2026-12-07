import { useEffect, useRef, useState } from 'react'
import { TOAST_EVENT } from '../lib/toast'
import { useLang } from '../i18n'

function CheckIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path
        d="m5 12.6 4.2 4.2L19 6.9"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function InfoIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <circle cx="12" cy="12" r="8.4" fill="none" stroke="currentColor" strokeWidth="1.9" />
      <path d="M12 11v5.2" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      <circle cx="12" cy="7.9" r="1.15" fill="currentColor" />
    </svg>
  )
}

function AlertIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path
        d="M12 4.6 3.9 18.4h16.2L12 4.6z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinejoin="round"
      />
      <path d="M12 10v3.9" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      <circle cx="12" cy="16.5" r="1.05" fill="currentColor" />
    </svg>
  )
}

function Toaster() {
  const { lang } = useLang()
  const ar = lang === 'ar'
  const [items, setItems] = useState([])
  const seq = useRef(0)

  useEffect(() => {
    const timers = new Map()

    const drop = (id) => {
      setItems((prev) => prev.filter((item) => item.id !== id))
      const t = timers.get(id)
      if (t) {
        clearTimeout(t)
        timers.delete(id)
      }
    }

    const onToast = (e) => {
      const detail = e.detail || {}
      if (!detail.title) return
      seq.current += 1
      const id = `toast-${seq.current}`
      const duration = typeof detail.duration === 'number' ? detail.duration : 4200
      setItems((prev) => [...prev, { ...detail, id, duration }].slice(-3))
      timers.set(id, setTimeout(() => drop(id), duration))
    }

    const onDismiss = (e) => {
      if (e.detail && e.detail.id) drop(e.detail.id)
    }

    window.addEventListener(TOAST_EVENT, onToast)
    window.addEventListener('medcare:toast-dismiss', onDismiss)
    return () => {
      window.removeEventListener(TOAST_EVENT, onToast)
      window.removeEventListener('medcare:toast-dismiss', onDismiss)
      timers.forEach((t) => clearTimeout(t))
      timers.clear()
    }
  }, [])

  if (items.length === 0) return null

  return (
    <div className="toaster" role="region" aria-live="polite" aria-label={ar ? 'الإشعارات المنبثقة' : 'Pop-up notifications'}>
      {items.map((item) => (
        <div key={item.id} className={`toast toast-${item.type || 'info'}`} role="status">
          <span className="toast-icon" aria-hidden="true">
            {item.type === 'success' ? <CheckIcon /> : item.type === 'error' ? <AlertIcon /> : <InfoIcon />}
          </span>

          <div className="toast-text">
            <span className="toast-title">{item.title}</span>
            {item.body ? <span className="toast-body">{item.body}</span> : null}
          </div>

          <button
            type="button"
            className="toast-close"
            aria-label={ar ? 'إغلاق' : 'Close'}
            onClick={() =>
              window.dispatchEvent(
                new CustomEvent('medcare:toast-dismiss', { detail: { id: item.id } })
              )
            }
          >
            ✕
          </button>

          <span
            className="toast-bar"
            aria-hidden="true"
            style={{ animationDuration: `${item.duration}ms` }}
          />
        </div>
      ))}
    </div>
  )
}

export default Toaster
