import { useEffect, useMemo, useState } from 'react'
import { toast } from '../../lib/toast'
import { addFavorite, listFavorites, logActivity, removeFavorite } from '../../lib/accountData'
import { getServices } from '../../data/catalog'
import { supabase } from '../../lib/supabase'
import { SectionIcon } from './sections'

function stars(count) {
  const n = Math.max(0, Math.min(5, Number(count) || 0))
  return '★★★★★'.slice(0, n) + '☆☆☆☆☆'.slice(0, 5 - n)
}

function FavoritesSection({ user, ar }) {
  const L = (a, e) => (ar ? a : e)
  const userId = user && user.id
  const [keys, setKeys] = useState([])
  const [loading, setLoading] = useState(true)
  const [picking, setPicking] = useState(false)
  const [reviews, setReviews] = useState([])
  const [reviewsLoading, setReviewsLoading] = useState(true)
  const [reviewsError, setReviewsError] = useState(false)

  const services = getServices()

  useEffect(() => {
    if (!userId) return
    let alive = true
    listFavorites(userId)
      .then((rows) => {
        if (alive) setKeys(rows.map((row) => row.service_key))
      })
      .catch(() => {})
      .finally(() => alive && setLoading(false))

    if (!supabase) {
      setReviewsLoading(false)
      return
    }
    supabase
      .from('reviews')
      .select('id, rating, comment, created_at, approved, admin_reply, admin_reply_at')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(30)
      .then(({ data, error }) => {
        if (!alive) return
        if (error) setReviewsError(true)
        else setReviews(data || [])
        setReviewsLoading(false)
      })

    return () => {
      alive = false
    }
  }, [userId])

  const saved = useMemo(
    () => services.filter((service) => keys.includes(service.slug)),
    [services, keys],
  )
  const rest = useMemo(
    () => services.filter((service) => !keys.includes(service.slug)),
    [services, keys],
  )

  const toggle = async (service) => {
    const on = keys.includes(service.slug)
    try {
      if (on) await removeFavorite(userId, service.slug)
      else await addFavorite(userId, service.slug)
      const next = on ? keys.filter((k) => k !== service.slug) : [...keys, service.slug]
      setKeys(next)
      await logActivity(userId, on ? 'favorite.remove' : 'favorite.add', service.title)
      toast.success(on ? L('اتشالت من المفضلة', 'Removed from favorites') : L('اتضافت للمفضلة', 'Added to favorites'))
    } catch (err) {
      toast.error(L('مقدرناش نحفظ التغيير', 'Could not save that'))
    }
  }

  return (
    <>
      <section className="account-card">
        <div className="acc-card-head">
          <div>
            <h2>{L('الخدمات المفضلة', 'Favourite services')}</h2>
            <p className="account-note">
              {L('الخدمات اللي بتحجزها كتير بتفضل هنا، تحجزها من غير ما تدور عليها تاني.',
                 'The services you book most stay here, so you can book them without searching again.')}
            </p>
          </div>
          {!picking && (
            <button type="button" className="main-button acc-btn-inline" onClick={() => setPicking(true)}>
              <SectionIcon name="plus" />
              {L('إضافة خدمة', 'Add a service')}
            </button>
          )}
        </div>

        {loading && <p className="account-note">{L('لحظة…', 'One moment…')}</p>}

        {!loading && saved.length === 0 && (
          <div className="acc-empty">
            <span className="acc-empty-icon"><SectionIcon name="star" /></span>
            <p>
              {L('مفيش خدمات في المفضلة. ضيف الخدمة اللي بتستخدمها أكتر وهتلاقيها هنا.',
                 'No favourite services yet. Add the one you use most and it stays here.')}
            </p>
          </div>
        )}

        {saved.length > 0 && (
          <ul className="acc-favs">
            {saved.map((service) => (
              <li key={service.slug} className="acc-fav">
                <span className="acc-fav-icon" aria-hidden="true">{service.icon || '•'}</span>
                <div className="acc-fav-body">
                  <strong>{ar ? service.title : service.titleEn || service.title}</strong>
                  <p className="account-note">
                    {ar ? service.desc : service.descEn || service.desc}
                  </p>
                  <div className="acc-person-actions">
                    <a className="acc-link" href={`/services/${service.slug}`}>
                      {L('تفاصيل الخدمة', 'Service details')}
                    </a>
                    <a className="acc-link" href="/booking">{L('احجز', 'Book')}</a>
                    <button type="button" className="acc-link danger" onClick={() => toggle(service)}>
                      {L('إزالة', 'Remove')}
                    </button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}

        {picking && (
          <div className="acc-picker">
            <div className="acc-picker-head">
              <strong>{L('اختار خدمة تضيفها', 'Pick a service to add')}</strong>
              <button type="button" className="acc-link" onClick={() => setPicking(false)}>
                {L('قفل', 'Close')}
              </button>
            </div>
            <ul>
              {rest.map((service) => (
                <li key={service.slug}>
                  <button type="button" className="acc-pick" onClick={() => toggle(service)}>
                    <span aria-hidden="true">{service.icon || '•'}</span>
                    <span>{ar ? service.title : service.titleEn || service.title}</span>
                    <SectionIcon name="plus" />
                  </button>
                </li>
              ))}
              {rest.length === 0 && (
                <li className="account-note">{L('كل الخدمات في المفضلة.', 'Every service is already saved.')}</li>
              )}
            </ul>
          </div>
        )}
      </section>

      <section className="account-card">
        <div className="acc-card-head">
          <div>
            <h2>{L('تقييماتي', 'My reviews')}</h2>
            <p className="account-note">
              {L('التقييمات اللي كتبتها بعد الزيارات، وردود الإدارة عليها.',
                 'The reviews you wrote after visits, and the team replies.')}
            </p>
          </div>
          <a className="acc-link" href="/review">{L('اكتب تقييم', 'Write a review')}</a>
        </div>

        {reviewsLoading && <p className="account-note">{L('لحظة…', 'One moment…')}</p>}

        {!reviewsLoading && reviewsError && (
          <p className="account-note">
            {L('مش قادرين نجيب تقييماتك دلوقتي.', 'Could not load your reviews right now.')}
          </p>
        )}

        {!reviewsLoading && !reviewsError && reviews.length === 0 && (
          <div className="acc-empty">
            <span className="acc-empty-icon"><SectionIcon name="star" /></span>
            <p>
              {L('مفيش تقييمات لسه. بعد الزيارة، قولنا رأيك وساعد غيرك يختار.',
                 'No reviews yet. After a visit, tell us how it went and help others choose.')}
            </p>
            <a className="account-ghost" href="/review">{L('قيّم زيارة', 'Review a visit')}</a>
          </div>
        )}

        {reviews.length > 0 && (
          <ul className="acc-reviews">
            {reviews.map((review) => (
              <li key={review.id} className="acc-review">
                <div className="acc-review-top">
                  <span className="acc-stars" aria-label={`${review.rating} / 5`}>{stars(review.rating)}</span>
                  <time dir="ltr">{String(review.created_at || '').slice(0, 10)}</time>
                </div>
                {review.comment && <p>{review.comment}</p>}
                {!review.approved && (
                  <span className="acc-chip">{L('بانتظار المراجعة', 'Waiting for review')}</span>
                )}
                {review.admin_reply && (
                  <div className="acc-reply">
                    <strong>{L('رد الإدارة', 'Team reply')}</strong>
                    <p>{review.admin_reply}</p>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  )
}

export default FavoritesSection
