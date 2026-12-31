import { useEffect, useRef, useState } from 'react'
import { notifications } from '../data/notifications'
import { useLang } from '../i18n'
import { toast } from '../lib/toast'
import { readLastRequests } from '../lib/lastRequest'
import { trackBooking, STATUS_LABEL } from '../lib/bookings'
import { listMyReplies, replySeen, markReplySeen } from '../lib/myReviews'
import { currentSession } from '../lib/auth'

const READ_KEY = 'medcare-notif-read'
const SEEN_KEY = 'medcare-notif-live-seen'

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
  const { lang, t } = useLang()
  const ar = lang === 'ar'

  const [open, setOpen] = useState(false)
  const [signedIn, setSignedIn] = useState(false)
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

  /* the management's answers on the reviews written from this device */
  const [replies, setReplies] = useState([])
  const [seenReplies, setSeenReplies] = useState(() => replySeen())

  /* live request status for this device: shown while the service is still
     running, gone by itself once it is done or cancelled */
  const [liveRows, setLiveRows] = useState([])
  const [seen, setSeen] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(SEEN_KEY) || '{}')
      return saved && typeof saved === 'object' ? saved : {}
    } catch (e) {
      return {}
    }
  })

  useEffect(() => {
    const codes = readLastRequests()
      .slice(0, 3)
      .map((item) => item.code)
    if (!codes.length) return

    let cancelled = false

    const load = () => {
      if (document.hidden) return
      Promise.all(codes.map((code) => trackBooking(code).catch(() => null))).then((rows) => {
        if (cancelled) return
        setLiveRows(
          rows.filter((row) => row && row.status !== 'done' && row.status !== 'cancelled')
        )
      })
    }

    load()
    const timer = setInterval(load, 90000)

    return () => {
      cancelled = true
      clearInterval(timer)
    }
  }, [])

  useEffect(() => {
    let cancelled = false

    const load = () => {
      if (document.hidden) return
      listMyReplies().then((rows) => {
        if (!cancelled) setReplies(rows)
      })
    }

    load()
    const timer = setInterval(load, 120000)

    return () => {
      cancelled = true
      clearInterval(timer)
    }
  }, [open])

  /* opening the panel counts the answers on screen as seen */
  useEffect(() => {
    let alive = true
    currentSession()
      .then((session) => { if (alive) setSignedIn(Boolean(session && session.user)) })
      .catch(() => { if (alive) setSignedIn(false) })
    return () => { alive = false }
  }, [])

  useEffect(() => {
    if (!open || !replies.length) return
    const next = { ...seenReplies }
    replies.forEach((row) => {
      next[row.id] = row.admin_reply_at
      markReplySeen(row.id, row.admin_reply_at)
    })
    setSeenReplies(next)
  }, [open, replies])

  /* opening the panel counts the statuses on screen as seen */
  useEffect(() => {
    if (!open || !liveRows.length) return
    setSeen((prev) => {
      const next = { ...prev }
      liveRows.forEach((row) => {
        next[row.code] = row.status
      })
      try {
        localStorage.setItem(SEEN_KEY, JSON.stringify(next))
      } catch (e) {
        /* storage blocked, the badge just resets next visit */
      }
      return next
    })
  }, [open, liveRows])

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

  const liveNew = liveRows.filter((row) => seen[row.code] !== row.status).length
  const replyNew = replies.filter((row) => seenReplies[row.id] !== row.admin_reply_at).length
  /* المنشورات العامة مش إشعارات شخصية: مش بتتحسب في الشارة */
  const unread = liveNew + replyNew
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

  /* الزائر غير المسجل ميشوفش جرس ولا شارة */
  if (!signedIn) return null

  return (
    <div className="notif" ref={wrapRef}>
      <button
        type="button"
        className="notif-btn"
        onClick={() => setOpen(!open)}
        aria-label={
          unread > 0
            ? ar ? `الإشعارات، ${unread} جديد` : `Notifications, ${unread} new`
            : ar ? 'الإشعارات' : 'Notifications'
        }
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
            {replies.map((row) => (
              <a
                key={`reply-${row.id}`}
                className="notif-live"
                href={`/reviews#review-${row.id}`}
                onClick={() => setOpen(false)}
              >
                <span className="notif-live-top">
                  <span className="notif-live-title">
                    {ar ? 'رد على تقييمك' : 'Reply to your review'}
                  </span>
                  <span className="notif-live-dot" aria-hidden="true" />
                </span>
                <span className="notif-live-body">{row.admin_reply}</span>
                <span className="notif-live-link">
                  {ar ? 'شوف الرد ←' : 'See the reply →'}
                </span>
              </a>
            ))}

            {liveRows.map((row) => (
              <a
                key={row.code}
                className="notif-live"
                href={`/track?code=${encodeURIComponent(row.code)}`}
                onClick={() => setOpen(false)}
              >
                <span className="notif-live-top">
                  <span className="notif-live-title">
                    {ar ? 'طلبك' : 'Your request'}{' '}
                    <b dir="ltr">{row.code}</b>
                  </span>
                  <span className="notif-live-dot" aria-hidden="true" />
                </span>
                <span className="notif-live-status">
                  {t(STATUS_LABEL[row.status] || STATUS_LABEL.received)}
                </span>
                <span className="notif-live-link">
                  {ar ? 'تابع الطلب ←' : 'Track the request →'}
                </span>
              </a>
            ))}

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
