import { useEffect, useState } from 'react'
import { useLang } from '../i18n'
import { usePageMeta } from '../lib/pageMeta'
import Navbar from './Navbar'
import Footer from './Footer'
import BottomBar from './BottomBar'
import ChatBot from './ChatBot'
import { listReviews, reviewDate } from '../lib/reviews'
import logoMark from '../assets/logo-mark.webp'

/* every review on one page; the home page shows only the newest two */
function AllReviewsPage() {
  const { t, lang } = useLang()
  usePageMeta(lang)
  const [reviews, setReviews] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let alive = true

    listReviews()
      .then((rows) => {
        if (alive) setReviews(rows)
      })
      .catch(() => {
        /* the page still renders with the empty state */
      })
      .finally(() => {
        if (alive) setLoading(false)
      })

    return () => {
      alive = false
    }
  }, [])

  const average = reviews.length
    ? (reviews.reduce((total, review) => total + Number(review.rating), 0) / reviews.length).toFixed(1)
    : '0.0'

  return (
    <div className="page-shell" dir={lang === 'ar' ? 'rtl' : 'ltr'}>
      <Navbar />

      <main className="reviews-page">
        <div className="reviews-page-head">
          <span>{t('آراء عملائنا')}</span>
          <h1>{t('كل التقييمات')}</h1>

          <p>
            {reviews.length
              ? `${t('متوسط التقييم')} ${average} / 5 — ${countLabel(reviews.length, t)}`
              : t('لا توجد تقييمات حتى الآن.')}
          </p>

          <a className="reviews-back" href="/">← {t('رجوع للرئيسية')}</a>
        </div>

        {loading ? (
          <p className="no-reviews">{t('بنجيب التقييمات...')}</p>
        ) : reviews.length === 0 ? (
          <p className="no-reviews">{t('لا توجد تقييمات حتى الآن. كن أول من يشارك تجربته معنا!')}</p>
        ) : (
          <div className="reviews-page-list">
            {reviews.map((review) => (
              <article className="review-card" key={review.id} id={`review-${review.id}`}>
                <h4>{(review.name || '').trim().split(/\s+/).slice(0, 2).join(' ')}</h4>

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
              </article>
            ))}
          </div>
        )}

        <a className="reviews-back reviews-back-bottom" href="/review">
          {t('عايز تقيّم خدمتك؟')}
        </a>
      </main>

      <Footer />
      <BottomBar />
      <ChatBot />
    </div>
  )
}

/* 1 تقييم، 2 تقييمين، 3–10 تقييمات، وأكتر من كده تقييم */
function countLabel(n, t) {
  if (n === 1) return t('تقييم واحد')
  if (n === 2) return t('تقييمين')
  if (n >= 3 && n <= 10) return `${n} ${t('تقييمات')}`
  return `${n} ${t('تقييم')}`
}

export default AllReviewsPage
