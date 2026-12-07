import { useCallback, useEffect, useState } from 'react'
import { currentPushSubscription, enablePush, pushSupported, saveSubscription } from '../lib/push'
import { supabase } from '../lib/supabase.js'
import { useLang } from '../i18n'
import { toast } from '../lib/toast'
import { listBookings, setBookingStatus, STATUSES, STATUS_LABEL, deleteBooking } from '../lib/bookings'
import { deleteReview, listAllReviews, setReviewApproved } from '../lib/reviews'

function formatWhen(value) {
  if (!value) return ''
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return ''
  const pad = (n) => String(n).padStart(2, '0')
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)} · ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

/* a local number becomes an international one: 01001234567 -> 201001234567 */
export function waNumber(phone) {
  const digits = String(phone || '').replace(/\D/g, '')
  if (!digits) return ''
  if (digits.startsWith('20')) return digits
  if (digits.startsWith('0')) return `20${digits.slice(1)}`
  return `20${digits}`
}

/* the review request the admin sends on WhatsApp once the service is done */
function reviewAskLink(booking) {
  const link = `${window.location.origin}/#reviews`
  const text = `شكرًا لتعاملك مع Medcare.\nرأيك يهمنا ويساعدنا نحسّن الخدمة.\nقيّم الخدمة من هنا:\n${link}`
  return `https://wa.me/${waNumber(booking.phone)}?text=${encodeURIComponent(text)}`
}

function Admin() {
  const { t, lang } = useLang()
  const [session, setSession] = useState(null)
  const [checking, setChecking] = useState(true)

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState('')

  const [bookings, setBookings] = useState([])
  const [loadingList, setLoadingList] = useState(false)
  const [filter, setFilter] = useState('all')
  const [savingId, setSavingId] = useState(null)
  const [reviews, setReviews] = useState([])
  const [reviewBusy, setReviewBusy] = useState(null)
  const [pushOk] = useState(() => pushSupported())
  const [pushOn, setPushOn] = useState(false)
  const [pushBusy, setPushBusy] = useState(false)

  const load = useCallback(async () => {
    setLoadingList(true)
    try {
      setBookings(await listBookings())
    } catch (e) {
      toast.error(t('لوحة الإدارة'), t('مش قادر أجيب الحجوزات. جرب تحدّث الصفحة.'))
    }

    try {
      setReviews(await listAllReviews())
    } catch (e) {
      /* the bookings list still shows */
    }

    setLoadingList(false)
  }, [t])

  useEffect(() => {
    if (!supabase) {
      setChecking(false)
      return
    }

    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session || null)
      setChecking(false)
    })

    const { data: sub } = supabase.auth.onAuthStateChange((_event, next) => {
      setSession(next)
    })

    return () => sub.subscription.unsubscribe()
  }, [])

  useEffect(() => {
    if (session) load()
  }, [session, load])

  useEffect(() => {
    let alive = true
    currentPushSubscription()
      .then(async (sub) => {
        if (!alive || !sub) return
        try {
          await saveSubscription(sub)
          if (alive) setPushOn(true)
        } catch (e) {
          if (alive) setPushOn(false)
        }
      })
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [])

  async function handleLogin(e) {
    e.preventDefault()
    setLoading(true)
    setMessage('')

    if (!supabase) {
      setMessage(t('تسجيل الدخول غير مهيأ حاليًا. تواصل مع مسؤول الموقع.'))
      toast.error(t('لوحة الإدارة'), t('تسجيل الدخول غير مهيأ حاليًا. تواصل مع مسؤول الموقع.'))
      setLoading(false)
      return
    }

    const { error } = await supabase.auth.signInWithPassword({ email, password })

    if (error) {
      setMessage(t('البريد الإلكتروني أو كلمة المرور غير صحيحة'))
      toast.error(t('البريد الإلكتروني أو كلمة المرور غير صحيحة'))
    } else {
      toast.success(t('تم تسجيل الدخول بنجاح'))
    }

    setLoading(false)
  }

  async function signOut() {
    await supabase.auth.signOut()
    setBookings([])
  }

  async function changeStatus(booking, status) {
    const before = booking.status
    setSavingId(booking.id)
    setBookings((rows) =>
      rows.map((row) => (row.id === booking.id ? { ...row, status } : row))
    )

    try {
      await setBookingStatus(booking.id, status)
      toast.success(t('تم تحديث حالة الطلب'))
    } catch (e) {
      setBookings((rows) =>
        rows.map((row) => (row.id === booking.id ? { ...row, status: before } : row))
      )
      toast.error(t('مش قادر أحدّث الحالة'))
    }

    setSavingId(null)
  }

  async function removeBooking(booking) {
    const sure = window.confirm(t('متأكد إنك عايز تحذف الطلب؟ مش هينفع ترجعه.'))
    if (!sure) return

    setSavingId(booking.id)
    try {
      await deleteBooking(booking.id)
      setBookings((rows) => rows.filter((row) => row.id !== booking.id))
      toast.success(t('اتحذف الطلب'))
    } catch (e) {
      toast.error(t('مش قادر أحذف الطلب'))
    }
    setSavingId(null)
  }

  async function toggleReview(review) {
    setReviewBusy(review.id)
    const next = !review.approved

    setReviews((rows) =>
      rows.map((row) => (row.id === review.id ? { ...row, approved: next } : row))
    )

    try {
      await setReviewApproved(review.id, next)
      toast.success(next ? t('التقييم بقى ظاهر') : t('التقييم اتخبى'))
    } catch (e) {
      setReviews((rows) =>
        rows.map((row) =>
          row.id === review.id ? { ...row, approved: review.approved } : row
        )
      )
      toast.error(t('مش قادر أعدّل التقييم'))
    }

    setReviewBusy(null)
  }

  async function removeReview(review) {
    if (!window.confirm(t('تحذف التقييم ده نهائي؟'))) return

    setReviewBusy(review.id)

    try {
      await deleteReview(review.id)
      setReviews((rows) => rows.filter((row) => row.id !== review.id))
      toast.success(t('التقييم اتحذف'))
    } catch (e) {
      toast.error(t('مش قادر أحذف التقييم'))
    }

    setReviewBusy(null)
  }

  if (checking) {
    return (
      <section className="admin-login" dir={lang === 'ar' ? 'rtl' : 'ltr'}>
        <div className="admin-login-box">
          <p>{t('بنتحقق من الدخول...')}</p>
        </div>
      </section>
    )
  }

  if (!session) {
    return (
      <section className="admin-login" dir={lang === 'ar' ? 'rtl' : 'ltr'}>
        <div className="admin-login-box">
          <h2>{t('لوحة الإدارة')}</h2>
          <p>{t('تسجيل دخول المسؤول')}</p>

          <form onSubmit={handleLogin}>
            <input
              type="email"
              placeholder={t('البريد الإلكتروني')}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />

            <input
              type="password"
              placeholder={t('كلمة المرور')}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />

            <button type="submit" disabled={loading}>
              {loading ? t('جاري تسجيل الدخول...') : t('تسجيل الدخول')}
            </button>
          </form>

          {message && <p>{message}</p>}
        </div>
      </section>
    )
  }

  async function turnOnPush() {
    setPushBusy(true)
    try {
      await enablePush()
      setPushOn(true)
    } catch (e) {
      /* the browser refused or the save failed; the button stays available */
    } finally {
      setPushBusy(false)
    }
  }

  const rows = bookings.filter((b) => filter === 'all' || b.status === filter)
  const newCount = bookings.filter((b) => b.status === 'received').length

  return (
    <section className="admin-panel" dir={lang === 'ar' ? 'rtl' : 'ltr'}>
      <header className="admin-head">
        <div>
          <h2>{t('الحجوزات')}</h2>
          <p>
            {bookings.length} {t('طلب')}
            {newCount > 0 ? ` · ${newCount} ${t('جديد')}` : ''}
          </p>
        </div>

        <div className="admin-head-actions">
          {pushOk && (
            <button
              type="button"
              className={pushOn ? 'admin-push on' : 'admin-push'}
              onClick={turnOnPush}
              disabled={pushBusy || pushOn}
            >
              {pushBusy
                ? t('بنجرب...')
                : pushOn
                  ? t('الإشعارات مفعّلة')
                  : t('فعّل الإشعارات')}
            </button>
          )}
          <button type="button" onClick={load} disabled={loadingList}>
            {loadingList ? t('بنجيب...') : t('تحديث')}
          </button>
          <button type="button" className="admin-out" onClick={signOut}>
            {t('خروج')}
          </button>
        </div>
      </header>

      <div className="admin-filters">
        <button
          type="button"
          className={filter === 'all' ? 'active' : ''}
          onClick={() => setFilter('all')}
        >
          {t('الكل')}
        </button>
        {STATUSES.map((status) => (
          <button
            key={status}
            type="button"
            className={filter === status ? 'active' : ''}
            onClick={() => setFilter(status)}
          >
            {t(STATUS_LABEL[status])}
          </button>
        ))}
      </div>

      {rows.length === 0 ? (
        <p className="admin-empty">{t('مفيش حجوزات هنا لسه.')}</p>
      ) : (
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>{t('الكود')}</th>
                <th>{t('العميل')}</th>
                <th>{t('الخدمة')}</th>
                <th>{t('الموعد')}</th>
                <th>{t('العنوان')}</th>
                <th>{t('الحالة')}</th>
              </tr>
            </thead>

            <tbody>
              {rows.map((b) => (
                <tr key={b.id}>
                  <td>
                    <a href={`/track?code=${b.code}`} target="_blank" rel="noreferrer" dir="ltr">
                      {b.code}
                    </a>
                    <small dir="ltr">{formatWhen(b.created_at)}</small>
                  </td>
                  <td>
                    <strong>{b.name}</strong>
                    <a href={`tel:${b.phone}`} dir="ltr">{b.phone}</a>
                    <a
                      className="admin-wa"
                      href={`https://wa.me/${waNumber(b.phone)}`}
                      target="_blank"
                      rel="noreferrer"
                    >
                      واتساب
                    </a>

                    {b.status === 'done' && (
                      <a
                        className="admin-wa admin-review-ask"
                        href={reviewAskLink(b)}
                        target="_blank"
                        rel="noreferrer"
                      >
                        {t('ابعت طلب تقييم')}
                      </a>
                    )}
                  </td>
                  <td>
                    {b.service || '-'}
                    <small>
                      {b.duration || '-'} · {b.nurse || '-'}
                    </small>
                    <small>{b.request_type === 'scheduled' ? t('موعد مسبق') : t('طارئ الآن')}</small>
                  </td>
                  <td dir="ltr">
                    {b.scheduled_date ? `${b.scheduled_date} ${b.scheduled_time || ''}` : '—'}
                  </td>
                  <td className="admin-address">{b.address || '-'}</td>
                  <td>
                    <select
                      value={b.status}
                      disabled={savingId === b.id}
                      onChange={(e) => changeStatus(b, e.target.value)}
                    >
                      {STATUSES.map((status) => (
                        <option key={status} value={status}>
                          {t(STATUS_LABEL[status])}
                        </option>
                      ))}
                    </select>

                    <button
                      type="button"
                      className="admin-del"
                      onClick={() => removeBooking(b)}
                      disabled={savingId === b.id}
                    >
                      {t('حذف')}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <section className="admin-reviews">
        <h3>{t('التقييمات')}</h3>

        {reviews.length === 0 ? (
          <p className="admin-empty">{t('مفيش تقييمات لسه.')}</p>
        ) : (
          <div className="admin-review-list">
            {reviews.map((review) => (
              <article
                key={review.id}
                className={review.approved ? 'admin-review' : 'admin-review hidden'}
              >
                <header>
                  <strong>{review.name}</strong>
                  <span className="admin-review-stars">
                    {'★'.repeat(review.rating)}
                    {'☆'.repeat(5 - review.rating)}
                  </span>
                  <small dir="ltr">{formatWhen(review.created_at)}</small>
                </header>

                <p>{review.comment}</p>

                <div className="admin-review-actions">
                  <button
                    type="button"
                    onClick={() => toggleReview(review)}
                    disabled={reviewBusy === review.id}
                  >
                    {review.approved ? t('إخفاء') : t('إظهار')}
                  </button>
                  <button
                    type="button"
                    className="admin-out"
                    onClick={() => removeReview(review)}
                    disabled={reviewBusy === review.id}
                  >
                    {t('حذف')}
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </section>
  )
}

export default Admin
