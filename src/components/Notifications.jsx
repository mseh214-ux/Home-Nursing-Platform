import { useEffect, useRef, useState } from 'react'
import { notifications } from '../data/notifications'
import { useLang } from '../i18n'
import { toast } from '../lib/toast'

const READ_KEY = 'medcare-notif-read'

function BellIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path
        d="M12 3.2a5.6 5.6 0 0 0-5.6 5.6v3.1L4.7 15.4h14.6l-1.7-3.5V8.8A5.6 5.6 0 0 0 12 3.2z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path d="M9.6 18.2a2.5 2.5 0 0 0 4.8 0" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  )
}

function formatDate(iso, ar) {
  try {
    return new Date(iso).toLocaleDateString(ar ? 'ar-EG' : 'en-GB', {
      day: 'numeric',
      month: 'long',
    })
  } catch (e) {
    return iso
  }
}

function Notifications() {
  const { lang } = useLang()
  const ar = lang === 'ar'

  const [open, setOpen] = useState(false)
  const [showAll, setShowAll] = useState(false)
  const [read, setRead] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(READ_KEY) || '[]')
      return Array.isArray(saved) ? saved : []
    } catch (e) {
      return []
    }
  })

  const wrapRef = useRef(null)

  useEffect(() => {
    try {
      localStorage.setItem(READ_KEY, JSON.stringify(read))
    } catch (e) {
      /* storage blocked, the badge just resets next visit */
    }
  }, [read])

  useEffect(() => {
    if (!open) return
    const onDown = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false)
    }
    const onKey = (e) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  const unread = notifications.filter((n) => !read.includes(n.id)).length
  const visible = showAll ? notifications : notifications.slice(0, 3)

  const markRead = (id) => {
    setRead((prev) => (prev.includes(id) ? prev : [...prev, id]))
  }

  const markAllRead = () => {
    setRead(notifications.map((n) => n.id))
    toast.success(
      ar ? 'تم تحديد الكل كمقروء' : 'All marked as read',
      ar ? 'مفيش إشعارات جديدة دلوقتي' : 'No new notifications right now'
    )
  }

  return (
    <div className="notif" ref={wrapRef}>
      <button
        type="button"
        className="notif-btn"
        onClick={() => setOpen(!open)}
        aria-label={ar ? 'الإشعارات' : 'Notifications'}
        aria-expanded={open}
      >
        <BellIcon />
        {unread > 0 && <span className="notif-dot" aria-hidden="true">{unread}</span>}
      </button>

      {open && (
        <div className="notif-panel" role="dialog" aria-label={ar ? 'الإشعارات' : 'Notifications'}>
          <div className="notif-head">
            <strong>{ar ? 'الإشعارات' : 'Notifications'}</strong>
            {unread > 0 && (
              <span className="notif-count">{ar ? `${unread} جديد` : `${unread} new`}</span>
            )}
          </div>

          <div className="notif-list">
            {visible.map((n) => {
              const isRead = read.includes(n.id)
              return (
                <button
                  key={n.id}
                  type="button"
                  className={isRead ? 'notif-item read' : 'notif-item'}
                  onClick={() => markRead(n.id)}
                >
                  <span className="notif-item-top">
                    <span className="notif-item-title">{ar ? n.title.ar : n.title.en}</span>
                    {!isRead && <span className="notif-item-dot" aria-hidden="true" />}
                  </span>
                  <span className="notif-item-body">{ar ? n.body.ar : n.body.en}</span>
                  <span className="notif-item-date">{formatDate(n.date, ar)}</span>
                </button>
              )
            })}
          </div>

          <div className="notif-foot">
            <button
              type="button"
              className="notif-foot-btn"
              onClick={() => setShowAll(!showAll)}
            >
              {showAll
                ? ar ? 'عرض أقل' : 'Show less'
                : ar ? 'عرض كل الإشعارات' : 'View all notifications'}
            </button>

            <button
              type="button"
              className="notif-foot-btn notif-foot-muted"
              onClick={markAllRead}
              disabled={unread === 0}
            >
              {ar ? 'تحديد الكل كمقروء' : 'Mark all as read'}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

export default Notifications
