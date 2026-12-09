import { useState, useEffect } from 'react'
import { useLang } from '../i18n'
import { toast } from '../lib/toast'
import { createReview, listReviews } from '../lib/reviews'
import { accountName, currentSession } from '../lib/auth'
import { fetchProfile } from '../lib/profile'

function Reviews() {
  const { t, lang } = useLang()
  const [reviews, setReviews] = useState([])
  const [loading, setLoading] = useState(true)
  const [sending, setSending] = useState(false)
  const [name, setName] = useState('')
  const [signedIn, setSignedIn] = useState(false)
  const [rating, setRating] = useState(5)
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

    if (!name.trim() || !comment.trim()) return

    setSending(true)

    try {
      const id = await createReview({
        name: name.trim(),
        rating,
        comment: comment.trim(),
      })

      setReviews((rows) => [
        {
          id: id || `local-${Date.now()}`,
          name: name.trim(),
          rating,
          comment: comment.trim(),
          created_at: new Date().toISOString(),
        },
        ...rows,
      ])

      if (!signedIn) setName('')
      setRating(5)
      setComment('')

      toast.success(
        t('شكراً لك!'),
        t('تقييمك اتحفظ وهيبان لباقي الزوار')
      )
    } catch (err) {
      toast.error(t('مش قادر أبعت التقييم'), t('جرب تاني بعد شوية'))
    }

    setSending(false)
  }

  return (
    <section className="reviews" id="reviews" dir={lang === 'ar' ? 'rtl' : 'ltr'}>
      <div className="reviews-container">

        <div className="reviews-heading">
          <span>{t('آراء عملائنا')}</span>
          <h2>{t('شاركنا تجربتك معنا')}</h2>
          <p>{t('رأيك يهمنا ويساعدنا على تقديم أفضل خدمات الرعاية التمريضية المنزلية.')}</p>
        </div>

        <div className="reviews-content">

          <form className="review-form" onSubmit={handleSubmit}>
            <h3>{t('⭐ قيّم الخدمة')}</h3>

            {!signedIn && (
              <>
                <label>{t('اسم العميل')}</label>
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
          </form>

          <div className="reviews-list">
            <div className="reviews-stats">
  <div className="stat-box">
    <h3>⭐ {averageRating} / 5</h3>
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
             reviews.map((review) => (
  <div className="review-card" key={review.id}>
    <h4>{review.name}</h4>

    <div className="review-rating">
      {'★'.repeat(review.rating)}
      {'☆'.repeat(5 - review.rating)}
    </div>

    <p>{review.comment}</p>

  </div>
))
            )}
          </div>

        </div>
      </div>
    </section>
  )
}

export default Reviews