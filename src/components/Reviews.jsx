import { useState, useEffect } from 'react'
import { useLang } from '../i18n'
import logoMark from '../assets/logo-mark.webp'
import { toast } from '../lib/toast'
import {
  createReview,
  deleteReview,
  reviewDate,
  listReviews,
  updateReview,
} from '../lib/reviews'
import { accountName, currentSession } from '../lib/auth'
import { queueAutoReply } from '../lib/autoReply'
import { rememberReview, forgetReview } from '../lib/myReviews'
import { enableReviewPush, pushSupported } from '../lib/push'
import { fetchProfile } from '../lib/profile'

function Reviews() {
  const { t, lang } = useLang()
  const [reviews, setReviews] = useState([])
  const [loading, setLoading] = useState(true)
  const [sending, setSending] = useState(false)
  const [submission, setSubmission] = useState(null)
  const [name, setName] = useState('')
  const [signedIn, setSignedIn] = useState(false)
  const [me, setMe] = useState('')
  const [menuFor, setMenuFor] = useState('')
  const [editing, setEditing] = useState(null)
  const [busyId, setBusyId] = useState('')
  const [rating, setRating] = useState(0)
  const [comment, setComment] = useState('')

  const averageRating = reviews.length
    ? (
        reviews.reduce((total, review) => total + Number(review.rating), 0) /
        reviews.length
      ).toFixed(1)
    : '0.0'

  const totalReviews = reviews.length

  /* a signed-in visitor already has a name, so the form shows it instead of
     asking for it again */
  useEffect(() => {
    let alive = true

    currentSession()
      .then(async (session) => {
        if (!alive || !session || !session.user) return
        setSignedIn(true)
        setMe(session.user.id)
        /* the profile carries the real name; the auth metadata is the fallback */
        let fromAccount = accountName(session.user)
        if (!fromAccount) {
          try {
            const profile = await fetchProfile(session.user.id)
            fromAccount = (profile && profile.full_name) || ''
          } catch (e) {
            /* fall through to the email */
          }
        }
        if (!fromAccount) fromAccount = (session.user.email || '').split('@')[0]
        if (alive && fromAccount) setName(fromAccount)
      })
      .catch(() => {})

    return () => {
      alive = false
    }
  }, [])

  useEffect(() => {
    let alive = true

    listReviews()
      .then((rows) => {
        if (alive) setReviews(rows)
      })
      .catch(() => {
        /* the form still works, the list just stays empty */
      })
      .finally(() => {
        if (alive) setLoading(false)
      })

    return () => {
      alive = false
    }
  }, [])

  async function handleSubmit(e) {
    e.preventDefault()

    if (sending) return

    /* التقييم مبقاش متحدد مسبقًا: الزائر لازم يدوس على نجمة بنفسه، ولو بعت من
       غير ما يختار بنقوله إيه الناقص بدل ما نسجّل خمس نجوم مكانه */
    if (!rating) {
      toast.error(t('اختار تقييم الأول'), t('دوس على النجوم اللي فوق عشان تحدد تقييمك.'))
      return
    }

    if (!name.trim() || !comment.trim()) return

    setSending(true)

    setSubmission(null)

    try {
      const id = await createReview({
        name: name.trim(),
        rating,
        comment: comment.trim(),
      })

      const canPush = id && pushSupported() && Notification.permission !== 'denied'
      const alreadyAllowed = canPush && Notification.permission === 'granted'
      setSubmission({ id, push: alreadyAllowed ? 'pending' : canPush ? 'offer' : 'off' })

      if (id) {
        rememberReview(id)
        queueAutoReply(id)
      }
      if (alreadyAllowed) subscribeToReply(id)

      setReviews((rows) => [
        {
          id: id || `local-${Date.now()}`,
          name: name.trim(),
          rating,
          comment: comment.trim(),
          created_at: new Date().toISOString(),
          user_id: me || null,
        },
        ...rows,
      ])

      if (!signedIn) setName('')
      setRating(5)
      setComment('')

    } catch (err) {
      toast.error(t('مش قادر أبعت التقييم'), t('جرب تاني بعد شوية'))
    }

    setSending(false)
  }

  async function subscribeToReply(id) {
    const setPush = (push) => setSubmission((current) => (
      current?.id === id ? { ...current, push } : current
    ))

    setPush('pending')
    try {
      await enableReviewPush(id)
      setPush('ready')
    } catch {
      setPush(Notification.permission === 'denied' ? 'off' : 'retry')
    }
  }

  /* only the visitor who wrote the review can change it here; the management
     deletes and hides reviews from the admin page, not from the public list */
  const canManage = (review) => Boolean(review.user_id && review.user_id === me)

  const startEdit = (review) => {
    setMenuFor('')
    setEditing({ id: review.id, rating: review.rating, comment: review.comment })
  }

  const saveEdit = async (event) => {
    event.preventDefault()
    if (!editing || busyId) return

    const text = editing.comment.trim()
    if (!text) return

    setBusyId(editing.id)
    try {
      await updateReview(editing.id, { rating: editing.rating, comment: text })
      setReviews((rows) =>
        rows.map((row) =>
          row.id === editing.id ? { ...row, rating: editing.rating, comment: text } : row
        )
      )
      setEditing(null)
      toast.success(t('اتحفظ التعديل'))
    } catch (e) {
      toast.error(t('مش قادر أعدّل التقييم'))
    }
    setBusyId('')
  }

  const removeReview = async (review) => {
    if (!window.confirm(t('تحذف التقييم ده نهائي؟'))) return

    setMenuFor('')
    setBusyId(review.id)
    try {
      await deleteReview(review.id)
      forgetReview(review.id)
      setReviews((rows) => rows.filter((row) => row.id !== review.id))
      toast.success(t('التقييم اتحذف'))
    } catch (e) {
      toast.error(t('مش قادر أحذف التقييم'))
    }
    setBusyId('')
  }

  return (
    <section className="reviews" id="reviews" dir={lang === 'ar' ? 'rtl' : 'ltr'}>
      <div className="reviews-container">

        <div className="reviews-heading">
          <span>{t('آراء عملائنا')}</span>
          <h2>{t('شاركنا تجربتك معنا')}</h2>
          <p>{t('رأيك بيهمنا، وبيساعدنا نقدّم رعاية أحسن.')}</p>
        </div>

        <div className="reviews-content">

          <form className="review-form" onSubmit={handleSubmit}>

            {!signedIn && (
              <p className="review-login-note">
                {t('سجّل دخولك الأول عشان تقدر تعدّل تقييمك أو تحذفه بعد ما تكتبه.')}{' '}
                <a href="/login">{t('تسجيل الدخول')}</a>
              </p>
            )}

            {!signedIn && (
              <>
                <label>{t('اسم المريض')}</label>
                <input
                  type="text"
                  placeholder={t('اكتب اسمك')}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </>
            )}

            <label>{t('تقييمك للخدمة')}</label>
            <div className="rating-stars">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  className={star <= rating ? 'active' : ''}
                  onClick={() => setRating(star)}
                  aria-label={lang === 'ar' ? `تقييم ${star} نجوم` : `${star} out of 5 stars`}
                >
                  ★
                </button>
              ))}
            </div>

            <label>{t('اكتب تعليقك')}</label>
            <textarea
              placeholder={t('احكيلنا عن تجربتك...')}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              required
            />

            <button type="submit" className="submit-review" disabled={sending}>
              {sending ? t('بنجرب نبعت...') : t('إرسال التقييم')}
            </button>

            {submission && (
              <div className="review-submit-result">
                <p role="status">{t('تم حفظ التقييم.')}</p>
                {submission.push === 'ready' ? (
                  <p>{t('هنبلغك على الجهاز ده أول ما يردوا على تقييمك.')}</p>
                ) : (
                  <>
                    <p>{t('لو جالك رد هتلاقيه في جرس الإشعارات على الموقع.')}</p>
                    {submission.push === 'retry' && (
                      <p>{t('مقدرناش نفعّل الإشعارات')}</p>
                    )}
                    {['offer', 'pending', 'retry'].includes(submission.push) && (
                      <button
                        type="button"
                        className="reviews-more"
                        onClick={() => subscribeToReply(submission.id)}
                        disabled={submission.push === 'pending'}
                      >
                        {t('بلّغني لما يردوا على تقييمي')}
                      </button>
                    )}
                  </>
                )}
              </div>
            )}
          </form>

          <div className="reviews-list">
            <div className="reviews-stats">
  <div className="stat-box">
    <h3>⭐ {averageRating} {t('من 5')}</h3>
    <p>{t('متوسط التقييم')}</p>
  </div>

  <div className="stat-box">
    <h3>{totalReviews}</h3>
    <p>{t('إجمالي التقييمات')}</p>
  </div>
</div>
            <h3>{t('تقييمات العملاء')}</h3>

            {loading ? (
              <p className="no-reviews">{t('بنجيب التقييمات...')}</p>
            ) : reviews.length === 0 ? (
              <p className="no-reviews">{t('لا توجد تقييمات حتى الآن. كن أول من يشارك تجربته معنا!')}</p>
            ) : (
              <div className="reviews-scroll">
              {reviews.slice(0, 2).map((review) => (
  <div className="review-card" key={review.id}>
    {canManage(review) && !(editing && editing.id === review.id) && (
      <div className="review-menu-wrap">
        <button
          type="button"
          className="review-menu-btn"
          aria-label={t('خيارات التقييم')}
          aria-expanded={menuFor === review.id}
          onClick={() => setMenuFor(menuFor === review.id ? '' : review.id)}
        >
          ⋯
        </button>

        {menuFor === review.id && (
          <div className="review-menu">
            <button type="button" onClick={() => startEdit(review)}>
              {t('تعديل')}
            </button>
            <button type="button" className="danger" onClick={() => removeReview(review)}>
              {t('حذف')}
            </button>
          </div>
        )}
      </div>
    )}

    {editing && editing.id === review.id ? (
      <form className="review-edit" onSubmit={saveEdit}>
        <div className="rating-stars">
          {[1, 2, 3, 4, 5].map((star) => (
            <button
              key={star}
              type="button"
              className={star <= editing.rating ? 'active' : ''}
              onClick={() => setEditing({ ...editing, rating: star })}
              aria-label={lang === 'ar' ? `تقييم ${star} نجوم` : `${star} out of 5 stars`}
            >
              ★
            </button>
          ))}
        </div>

        <textarea
          value={editing.comment}
          onChange={(e) => setEditing({ ...editing, comment: e.target.value })}
        />

        <div className="review-edit-actions">
          <button type="submit" disabled={busyId === review.id}>
            {t('حفظ')}
          </button>
          <button type="button" onClick={() => setEditing(null)}>
            {t('إلغاء')}
          </button>
        </div>
      </form>
    ) : (
      <>
        <h4>{shortName(review.name)}</h4>

        <div className="review-rating">
          {'★'.repeat(review.rating)}
          {'☆'.repeat(5 - review.rating)}
          {review.created_at && (
            <span className="review-date">{reviewDate(review.created_at, lang === 'ar')}</span>
          )}
        </div>

        <p>{review.comment}</p>

        {review.admin_reply && (
          <div className="review-reply">
            <div className="review-reply-head">
              <span className="review-reply-avatar">
                <img src={logoMark} alt={t('ميدكير')} />
              </span>

              <span className="review-reply-who">
                <strong>{t('ميدكير')}</strong>
                <span className="review-reply-badge">{t('مسؤول')}</span>
              </span>
            </div>

            <p>{review.admin_reply}</p>
          </div>
        )}

      </>
    )}
  </div>
))}
              </div>
            )}

            {reviews.length > 2 && (
              <a className="reviews-more" href="/reviews">
                {t('عرض المزيد')}
                <span>{reviews.length - 2}</span>
              </a>
            )}
          </div>

        </div>
      </div>
    </section>
  )
}

/* only the first two words of a reviewer's name are shown */
function shortName(name) {
  return (name || '').trim().split(/\s+/).slice(0, 2).join(' ')
}

export default Reviews