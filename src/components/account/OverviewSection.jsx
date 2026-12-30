import { useEffect, useMemo, useState } from 'react'
import { STATUS_LABEL } from '../../lib/bookings'
import { cancelBooking } from '../../lib/bookings'
import { toast } from '../../lib/toast'
import { SectionIcon } from './sections'
import {
  invoiceOf,
  invoiceTotals,
  listAddresses,
  listFamily,
  listFavorites,
  money,
  notifReadIds,
  serviceName,
} from '../../lib/accountData'

function fmtDate(value, ar) {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return String(value)
  return date.toLocaleDateString(ar ? 'ar-EG-u-nu-latn' : 'en-GB', { day: 'numeric', month: 'short' })
}

const OPEN = ['received', 'confirmed', 'on_the_way']
/* الترجمة الإنجليزية لحالات الحجز، لأن STATUS_LABEL عربي بس */
const STATUS_LABEL_EN = {
  received: 'Request received',
  confirmed: 'Appointment confirmed',
  on_the_way: 'Nurse on the way',
  done: 'Service completed',
  cancelled: 'Cancelled',
}


function OverviewSection({ user, profile, bookings, medical, replies, ar, onChanged }) {
  const L = (a, e) => (ar ? a : e)
  const [family, setFamily] = useState([])
  const [addresses, setAddresses] = useState([])
  const [favorites, setFavorites] = useState([])
  const [busyCode, setBusyCode] = useState('')

  const userId = user && user.id

  useEffect(() => {
    if (!userId) return
    let alive = true
    Promise.all([
      listFamily(userId).catch(() => []),
      listAddresses(userId).catch(() => []),
      listFavorites(userId).catch(() => []),
    ]).then(([f, a, fav]) => {
      if (!alive) return
      setFamily(f)
      setAddresses(a)
      setFavorites(fav)
    })
    return () => {
      alive = false
    }
  }, [userId])

  const live = useMemo(() => (bookings || []).filter((b) => b.status !== 'cancelled'), [bookings])
  const upcoming = useMemo(
    () =>
      live
        .filter((b) => OPEN.includes(b.status))
        .sort((a, b) =>
          `${a.scheduled_date || ''} ${a.scheduled_time || ''}`.localeCompare(
            `${b.scheduled_date || ''} ${b.scheduled_time || ''}`,
          ),
        ),
    [live],
  )
  const next = upcoming[0] || null
  const done = live.filter((b) => b.status === 'done')

  const invoices = useMemo(() => live.map(invoiceOf), [live])
  const totals = useMemo(() => invoiceTotals(invoices), [invoices])

  const completeness = medical ? medical.completeness || 0 : 0

  const unreadCount = useMemo(() => {
    const read = new Set(notifReadIds())
    const items = []
    live.forEach((b) => {
      if (b.status) items.push(`booking-${b.id || b.code}-${b.status}`)
    })
    ;(replies || []).forEach((r) => items.push(`review-${r.id}-${r.admin_reply_at}`))
    return items.filter((id) => !read.has(id)).length
  }, [live, replies])

  const cancel = async (booking) => {
    const ok = window.confirm(
      L(
        'متأكد إنك عايز تلغي الحجز؟ الإلغاء متاح قبل الموعد بـ48 ساعة على الأقل.',
        'Cancel this booking? Cancellation is available up to 48 hours before the appointment.',
      ),
    )
    if (!ok) return
    setBusyCode(booking.code)
    try {
      await cancelBooking(booking.code, L('إلغاء من لوحة الحساب', 'Cancelled from the account dashboard'))
      toast.success(L('تم إلغاء الحجز', 'Booking cancelled'))
      if (onChanged) onChanged()
    } catch (err) {
      toast.error(L('مقدرناش نلغي الحجز', 'Could not cancel the booking'), err && err.message ? err.message : '')
    } finally {
      setBusyCode('')
    }
  }

  const stats = [
    {
      key: 'upcoming',
      icon: 'calendar',
      value: String(upcoming.length),
      label: L('حجوزات جاية', 'Upcoming bookings'),
      href: '/account/bookings',
      tone: 'teal',
    },
    {
      key: 'done',
      icon: 'check',
      value: String(done.length),
      label: L('زيارات مكتملة', 'Completed visits'),
      href: '/account/bookings',
      tone: 'green',
    },
    {
      key: 'medical',
      icon: 'pulse',
      value: `${completeness}%`,
      label: L('اكتمال الملف الطبي', 'Medical file complete'),
      href: '/account/medical',
      tone: 'navy',
    },
    {
      key: 'due',
      icon: 'wallet',
      value: totals.remaining > 0 ? money(totals.remaining, ar) : L('مسدد', 'Settled'),
      label: L('المتبقي على الحساب', 'Balance due'),
      href: '/account/invoices',
      tone: totals.remaining > 0 ? 'amber' : 'green',
    },
  ]

  return (
    <>
      <section className="acc-hero">
        <div className="acc-hero-text">
          <h2>
            {profile && profile.full_name
              ? L(`أهلاً ${profile.full_name.split(' ')[0]}`, `Welcome, ${profile.full_name.split(' ')[0]}`)
              : L('أهلاً بيك', 'Welcome')}
          </h2>
          <p>
            {next
              ? L(
                  `${upcoming.length === 1 ? 'عندك حجز واحد جاي' : `عندك ${upcoming.length} حجوزات جاية`}، أقربهم ${fmtDate(next.scheduled_date, ar)}${next.scheduled_time ? ' الساعة ' + next.scheduled_time : ''}.`,
                  `You have ${upcoming.length} upcoming booking${upcoming.length > 1 ? 's' : ''}, the next on ${fmtDate(next.scheduled_date, ar)}${next.scheduled_time ? ' at ' + next.scheduled_time : ''}.`,
                )
              : L(
                  'مفيش حجوزات جاية دلوقتي. لو محتاج ممرض في البيت، احجز في دقيقة.',
                  'No upcoming bookings right now. If you need a nurse at home, booking takes a minute.',
                )}
          </p>
        </div>
        <div className="acc-hero-actions">
          <a className="main-button" href="/booking">
            {L('احجز خدمة', 'Book a service')}
          </a>
          <a className="account-ghost" href="/account/support">
            {L('محتاج مساعدة', 'Need help')}
          </a>
        </div>
      </section>

      <div className="acc-stats">
        {stats.map((s) => (
          <a key={s.key} className={`acc-stat tone-${s.tone}`} href={s.href}>
            <span className="acc-stat-icon">
              <SectionIcon name={s.icon} />
            </span>
            <strong>{s.value}</strong>
            <small>{s.label}</small>
          </a>
        ))}
      </div>

      <div className="acc-cols">
        <div className="acc-col">
          <section className="account-card">
            <div className="acc-card-head">
              <h2>{L('أقرب حجز', 'Next booking')}</h2>
              <a className="acc-link" href="/account/bookings">
                {L('كل الحجوزات', 'All bookings')}
              </a>
            </div>

            {!next && (
              <div className="dash-empty">
                <p className="account-note">
                  {L('مفيش حجز جاي. أول ما تحجز هتلاقي تفاصيل الزيارة هنا.',
                     'No upcoming booking. Once you book, the visit details show up here.')}
                </p>
              </div>
            )}

            {next && (
              <div className="acc-next">
                <div className="acc-next-top">
                  <strong>{serviceName(next.service, ar)}</strong>
                  <span className={`dash-status s-${next.status}`}>
                    {L(STATUS_LABEL[next.status] || next.status, STATUS_LABEL_EN[next.status] || next.status)}
                  </span>
                </div>
                <dl className="acc-rows">
                  <div>
                    <dt>{L('الموعد', 'When')}</dt>
                    <dd dir="ltr">
                      {[next.scheduled_date, next.scheduled_time].filter(Boolean).join(' · ') || '—'}
                    </dd>
                  </div>
                  <div>
                    <dt>{L('العنوان', 'Address')}</dt>
                    <dd>{next.address || '—'}</dd>
                  </div>
                  <div>
                    <dt>{L('الممرض', 'Nurse')}</dt>
                    <dd>{next.nurse || L('هيتحدد قبل الزيارة', 'Confirmed before the visit')}</dd>
                  </div>
                  <div>
                    <dt>{L('كود الحجز', 'Booking code')}</dt>
                    <dd dir="ltr">{next.code || '—'}</dd>
                  </div>
                </dl>
                <div className="acc-next-actions">
                  <a className="main-button" href={`/track?code=${encodeURIComponent(next.code || '')}`}>
                    {L('متابعة الطلب', 'Track booking')}
                  </a>
                  {next.status === 'received' && (
                    <button
                      type="button"
                      className="account-ghost"
                      onClick={() => cancel(next)}
                      disabled={busyCode === next.code}
                    >
                      {busyCode === next.code ? L('بيلغي…', 'Cancelling…') : L('إلغاء الحجز', 'Cancel booking')}
                    </button>
                  )}
                </div>
              </div>
            )}
          </section>

          <section className="account-card">
            <div className="acc-card-head">
              <h2>{L('ملفك الطبي', 'Your medical file')}</h2>
              <a className="acc-link" href="/account/medical">
                {L('فتح الملف', 'Open the file')}
              </a>
            </div>
            <div className="acc-progress" role="img" aria-label={L(`مكتمل ${completeness}%`, `${completeness}% complete`)}>
              <span style={{ width: `${Math.min(100, Math.max(0, completeness))}%` }} />
            </div>
            <p className="account-note">
              {completeness >= 80
                ? L('ملفك شبه كامل. الممرض بيعرف تاريخك المرضي والحساسية قبل الزيارة.',
                    'Your file is nearly complete. The nurse sees your history and allergies before the visit.')
                : L('كمّل ملفك عشان الممرض يبقى عارف التاريخ المرضي والحساسية والأدوية قبل ما يجي.',
                    'Complete your file so the nurse knows your history, allergies and medicines before the visit.')}
            </p>
            {completeness < 100 && (
              <a className="account-ghost" href="/account/medical">
                {L('استكمال الملف', 'Complete the file')}
              </a>
            )}
          </section>
        </div>

        <div className="acc-col">
          <section className="account-card">
            <div className="acc-card-head">
              <h2>{L('آخر الإشعارات', 'Latest notifications')}</h2>
              <a className="acc-link" href="/account/notifications">
                {unreadCount > 0 ? L(`${unreadCount} جديد`, `${unreadCount} new`) : L('الكل', 'All')}
              </a>
            </div>
            <ul className="acc-notes">
              {live.slice(0, 3).map((b) => (
                <li key={`${b.id || b.code}-${b.status}`}>
                  <span className={`dash-dot s-${b.status}`} />
                  <div>
                    <strong>{L(STATUS_LABEL[b.status] || b.status, STATUS_LABEL_EN[b.status] || b.status)}</strong>
                    <p className="account-note">
                      {serviceName(b.service, ar)} · <span dir="ltr">{b.code}</span>
                    </p>
                  </div>
                  <time dir="ltr">{fmtDate(b.status_at || b.created_at, ar)}</time>
                </li>
              ))}
              {live.length === 0 && (
                <li className="acc-note-empty">
                  <p className="account-note">
                    {L('مفيش إشعارات لسه.', 'No notifications yet.')}
                  </p>
                </li>
              )}
            </ul>
          </section>

          <section className="account-card">
            <h2>{L('اختصارات', 'Shortcuts')}</h2>
            <div className="acc-shortcuts">
              <a href="/account/family">
                <SectionIcon name="family" />
                <span>{L('أفراد الأسرة', 'Family')}</span>
                <em>{family.length}</em>
              </a>
              <a href="/account/addresses">
                <SectionIcon name="pin" />
                <span>{L('العناوين', 'Addresses')}</span>
                <em>{addresses.length}</em>
              </a>
              <a href="/account/favorites">
                <SectionIcon name="star" />
                <span>{L('المفضلة', 'Favorites')}</span>
                <em>{favorites.length}</em>
              </a>
              <a href="/account/invoices">
                <SectionIcon name="wallet" />
                <span>{L('الفواتير', 'Invoices')}</span>
                <em>{invoices.length}</em>
              </a>
            </div>
          </section>
        </div>
      </div>
    </>
  )
}

export default OverviewSection
