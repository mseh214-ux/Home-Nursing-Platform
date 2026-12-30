import { useEffect, useMemo, useState } from 'react'
import { STATUS_LABEL } from '../../lib/bookings'
import { listActivity, serviceName } from '../../lib/accountData'
import { SectionIcon } from './sections'

const STATUS_EN = {
  received: 'Request received',
  confirmed: 'Appointment confirmed',
  on_the_way: 'Nurse on the way',
  done: 'Service completed',
  cancelled: 'Cancelled',
}

const ACTIONS = {
  'profile.update': { ar: 'تحديث البيانات الشخصية', en: 'Personal details updated', icon: 'user', kind: 'account' },
  'profile.photo': { ar: 'تغيير الصورة الشخصية', en: 'Profile photo changed', icon: 'user', kind: 'account' },
  'family.add': { ar: 'إضافة فرد من الأسرة', en: 'Family member added', icon: 'family', kind: 'family' },
  'family.update': { ar: 'تحديث بيانات فرد من الأسرة', en: 'Family member updated', icon: 'family', kind: 'family' },
  'family.remove': { ar: 'حذف فرد من الأسرة', en: 'Family member removed', icon: 'family', kind: 'family' },
  'address.add': { ar: 'إضافة عنوان', en: 'Address added', icon: 'pin', kind: 'address' },
  'address.update': { ar: 'تحديث عنوان', en: 'Address updated', icon: 'pin', kind: 'address' },
  'address.remove': { ar: 'حذف عنوان', en: 'Address removed', icon: 'pin', kind: 'address' },
  'address.default': { ar: 'تغيير العنوان الافتراضي', en: 'Default address changed', icon: 'pin', kind: 'address' },
  'favorite.add': { ar: 'إضافة خدمة للمفضلة', en: 'Service added to favorites', icon: 'star', kind: 'account' },
  'favorite.remove': { ar: 'إزالة خدمة من المفضلة', en: 'Service removed from favorites', icon: 'star', kind: 'account' },
  'security.password': { ar: 'تغيير كلمة السر', en: 'Password changed', icon: 'shield', kind: 'security' },
  'security.export': { ar: 'تنزيل نسخة من البيانات', en: 'Data copy downloaded', icon: 'download', kind: 'security' },
}

const TABS = [
  { id: 'all', ar: 'الكل', en: 'All' },
  { id: 'booking', ar: 'الحجوزات', en: 'Bookings' },
  { id: 'account', ar: 'الحساب', en: 'Account' },
  { id: 'security', ar: 'الأمان', en: 'Security' },
]

function dayLabel(value, ar) {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  const today = new Date()
  const sameDay = (a, b) =>
    a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate()
  if (sameDay(date, today)) return ar ? 'النهاردة' : 'Today'
  const yesterday = new Date(today.getTime() - 86400000)
  if (sameDay(date, yesterday)) return ar ? 'إمبارح' : 'Yesterday'
  return date.toLocaleDateString(ar ? 'ar-EG-u-nu-latn' : 'en-GB', { weekday: 'long', day: 'numeric', month: 'long' })
}

function timeLabel(value, ar) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleTimeString(ar ? 'ar-EG-u-nu-latn' : 'en-GB', { hour: '2-digit', minute: '2-digit' })
}

function ActivitySection({ user, bookings, tickets, ar }) {
  const L = (a, e) => (ar ? a : e)
  const userId = user && user.id
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [tab, setTab] = useState('all')

  useEffect(() => {
    if (!userId) return
    let alive = true
    listActivity(userId, 200)
      .then((list) => alive && setRows(list))
      .catch(() => {})
      .finally(() => alive && setLoading(false))
    return () => {
      alive = false
    }
  }, [userId])

  const items = useMemo(() => {
    const list = []

    ;(bookings || []).forEach((b) => {
      list.push({
        id: `b-new-${b.id || b.code}`,
        kind: 'booking',
        icon: 'calendar',
        title: L('حجز جديد', 'New booking'),
        detail: `${serviceName(b.service, ar)} · ${b.code || ''}`,
        when: b.created_at,
      })
      if (b.status && b.status !== 'received') {
        list.push({
          id: `b-${b.id || b.code}-${b.status}`,
          kind: 'booking',
          icon: 'pulse',
          title: L('تغيّر حالة الحجز', 'Booking status changed'),
          detail: `${serviceName(b.service, ar)} · ${L(STATUS_LABEL[b.status] || b.status, STATUS_EN[b.status] || b.status)}`,
          when: b.status_at || b.updated_at,
        })
      }
    })

    ;(tickets || []).forEach((t) => {
      list.push({
        id: `t-${t.id}`,
        kind: 'support',
        icon: 'help',
        title: L('تذكرة دعم', 'Support ticket'),
        detail: t.subject || '',
        when: t.created_at,
      })
    })

    ;(rows || []).forEach((row) => {
      const meta = ACTIONS[row.action] || { ar: row.action, en: row.action, icon: 'clock', kind: 'account' }
      list.push({
        id: `a-${row.id}`,
        kind: meta.kind,
        icon: meta.icon,
        title: L(meta.ar, meta.en),
        detail: row.detail || '',
        when: row.created_at,
      })
    })

    return list
      .filter((item) => item.when)
      .sort((a, b) => String(b.when).localeCompare(String(a.when)))
  }, [bookings, tickets, rows, ar])

  const filtered = useMemo(() => {
    if (tab === 'all') return items
    return items.filter((item) => item.kind === tab)
  }, [items, tab])

  const grouped = useMemo(() => {
    const map = new Map()
    filtered.forEach((item) => {
      const key = String(item.when).slice(0, 10)
      if (!map.has(key)) map.set(key, [])
      map.get(key).push(item)
    })
    return [...map.entries()]
  }, [filtered])

  return (
    <section className="account-card">
      <div className="acc-card-head">
        <div>
          <p className="account-note">
            {L('كل حركة حصلت على حسابك: حجوزات، بيانات، أمان. السجل ده ليك انت بس.',
               'Everything that happened on your account: bookings, details, security. Only you can see it.')}
          </p>
        </div>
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

      {loading && <p className="account-note">{L('لحظة…', 'One moment…')}</p>}

      {!loading && filtered.length === 0 && (
        <div className="acc-empty">
          <span className="acc-empty-icon"><SectionIcon name="clock" /></span>
          <p>
            {L('مفيش حركات في السجل لسه. أي تعديل أو حجز جديد هيتسجل هنا لوحده.',
               'Nothing in the log yet. Any change or new booking is recorded here automatically.')}
          </p>
        </div>
      )}

      {grouped.map(([day, list]) => (
        <div className="acc-day" key={day}>
          <p className="acc-day-title">{dayLabel(list[0].when, ar)}</p>
          <ul className="acc-timeline">
            {list.map((item) => (
              <li key={item.id}>
                <span className="acc-timeline-icon">
                  <SectionIcon name={item.icon} />
                </span>
                <div>
                  <strong>{item.title}</strong>
                  {item.detail && <p className="account-note">{item.detail}</p>}
                </div>
                <time dir="ltr">{timeLabel(item.when, ar)}</time>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  )
}

export default ActivitySection
