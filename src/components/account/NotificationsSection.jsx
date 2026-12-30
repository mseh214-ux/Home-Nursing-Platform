import { useEffect, useMemo, useState } from 'react'
import { STATUS_LABEL } from '../../lib/bookings'
import { markNotifsRead, notifReadIds, serviceName } from '../../lib/accountData'
import { SectionIcon } from './sections'

const STATUS_EN = {
  received: 'Request received',
  confirmed: 'Appointment confirmed',
  on_the_way: 'Nurse on the way',
  done: 'Service completed',
  cancelled: 'Cancelled',
}

const TABS = [
  { id: 'all', ar: 'الكل', en: 'All' },
  { id: 'booking', ar: 'الحجوزات', en: 'Bookings' },
  { id: 'review', ar: 'التقييمات', en: 'Reviews' },
  { id: 'support', ar: 'الدعم', en: 'Support' },
]

const KIND_ICON = { booking: 'calendar', review: 'star', support: 'help' }

function whenText(value, ar) {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return String(value).slice(0, 10)
  const diff = Date.now() - date.getTime()
  const mins = Math.round(diff / 60000)
  if (mins >= 0 && mins < 60) return ar ? `قبل ${Math.max(1, mins)} دقيقة` : `${Math.max(1, mins)} min ago`
  const hours = Math.round(mins / 60)
  if (mins >= 0 && hours < 24) return ar ? `قبل ${hours} ساعة` : `${hours}h ago`
  const days = Math.round(hours / 24)
  if (mins >= 0 && days < 7) return ar ? `قبل ${days} يوم` : `${days}d ago`
  return date.toLocaleDateString(ar ? 'ar-EG-u-nu-latn' : 'en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
}

function NotificationsSection({ bookings, replies, tickets, ar, onReadChange }) {
  const L = (a, e) => (ar ? a : e)
  const [tab, setTab] = useState('all')
  const [read, setRead] = useState(() => notifReadIds())

  const items = useMemo(() => {
    const list = []

    ;(bookings || [])
      .filter((b) => b.status && b.status !== 'cancelled')
      .forEach((b) => {
        list.push({
          id: `booking-${b.id || b.code}-${b.status}`,
          kind: 'booking',
          title: L(STATUS_LABEL[b.status] || b.status, STATUS_EN[b.status] || b.status),
          body: `${serviceName(b.service, ar)} · ${L('كود', 'code')} ${b.code || '—'}`,
          when: b.status_at || b.updated_at || b.created_at,
          href: `/track?code=${encodeURIComponent(b.code || '')}`,
          action: L('متابعة الطلب', 'Track booking'),
        })
      })

    ;(replies || []).forEach((r) => {
      list.push({
        id: `review-${r.id}-${r.admin_reply_at}`,
        kind: 'review',
        title: L('رد الإدارة على تقييمك', 'The team replied to your review'),
        body: r.admin_reply,
        when: r.admin_reply_at,
        href: '/account/favorites',
        action: L('شوف التقييم', 'See the review'),
      })
    })

    ;(tickets || []).forEach((t) => {
      list.push({
        id: `ticket-${t.id}`,
        kind: 'support',
        title: L('تذكرة دعم', 'Support ticket'),
        body: t.subject || t.body || '',
        when: t.created_at,
        href: '/account/support',
        action: L('شوف التذكرة', 'Open the ticket'),
      })
    })

    return list
      .filter((item) => item.when)
      .sort((a, b) => String(b.when).localeCompare(String(a.when)))
  }, [bookings, replies, tickets, ar])

  const unread = items.filter((item) => !read.includes(item.id))
  const rows = useMemo(() => {
    if (tab === 'all') return items
    return items.filter((item) => item.kind === tab)
  }, [items, tab])

  useEffect(() => {
    if (onReadChange) onReadChange(unread.length)
  }, [unread.length])

  const markAll = () => {
    const ids = items.map((item) => item.id)
    markNotifsRead(ids)
    setRead(notifReadIds())
    if (onReadChange) onReadChange(0)
  }

  const markOne = (id) => {
    markNotifsRead([id])
    const next = notifReadIds()
    setRead(next)
    if (onReadChange) onReadChange(items.filter((item) => !next.includes(item.id)).length)
  }

  return (
    <section className="account-card">
      <div className="acc-card-head">
        <div>
          <p className="account-note">
            {unread.length === 1
              ? L('عندك إشعار جديد واحد.', 'You have 1 new notification.')
              : unread.length > 1
                ? L(`عندك ${unread.length} إشعارات جديدة.`, `You have ${unread.length} new notifications.`)
                : L('كل الإشعارات مقروءة.', 'Everything is read.')}
          </p>
        </div>
        {unread.length > 0 && (
          <button type="button" className="account-ghost acc-btn-inline" onClick={markAll}>
            {L('تحديد الكل كمقروء', 'Mark all as read')}
          </button>
        )}
      </div>

      <div className="dash-tabs">
        {TABS.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`dash-tab${tab === item.id ? ' active' : ''}`}
            onClick={() => setTab(item.id)}
          >
            {L(item.ar, item.en)}
          </button>
        ))}
      </div>

      {rows.length === 0 && (
        <div className="acc-empty">
          <span className="acc-empty-icon"><SectionIcon name="bell" /></span>
          <p>
            {L('مفيش إشعارات هنا. أي تحديث على حجز أو رد على تقييم هيوصلك هنا على طول.',
               'Nothing here yet. Booking updates and review replies land here.')}
          </p>
        </div>
      )}

      {rows.length > 0 && (
        <ul className="acc-notifs">
          {rows.map((item) => {
            const isRead = read.includes(item.id)
            return (
              <li key={item.id} className={`acc-notif${isRead ? ' read' : ''}`}>
                <span className={`acc-notif-icon kind-${item.kind}`}>
                  <SectionIcon name={KIND_ICON[item.kind]} />
                </span>
                <div className="acc-notif-body">
                  <strong>{item.title}</strong>
                  <p className="account-note">{item.body}</p>
                  <div className="acc-notif-actions">
                    <a className="acc-link" href={item.href}>{item.action}</a>
                    {!isRead && (
                      <button type="button" className="acc-link" onClick={() => markOne(item.id)}>
                        {L('تمييز كمقروء', 'Mark read')}
                      </button>
                    )}
                  </div>
                </div>
                <time className="acc-notif-when">{whenText(item.when, ar)}</time>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}

export default NotificationsSection
