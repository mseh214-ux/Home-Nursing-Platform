import { useEffect, useState } from 'react'
import { useLang } from '../i18n'
import { listLiveBanners } from '../lib/banners'

/* البانرات اللي المسؤول بيكتبها من لوحة الإدارة. تظهر تحت النافبار على
   الصفحة الرئيسية، ولو فيه أكتر من واحد بيتنقلوا لوحدهم. الإغلاق بيخفي
   الإعلان للزيارة دي بس، مش للأبد. */

const HIDE_KEY = 'mc_banners_hidden'
const ROTATE_MS = 8000

function readHidden() {
  try {
    const raw = JSON.parse(sessionStorage.getItem(HIDE_KEY) || '[]')
    return Array.isArray(raw) ? raw : []
  } catch {
    return []
  }
}

function saveHidden(ids) {
  try {
    sessionStorage.setItem(HIDE_KEY, JSON.stringify(ids))
  } catch {
    /* private mode: the banner just comes back on the next page */
  }
}

function isExternal(url) {
  return /^https?:\/\//i.test(String(url || ''))
}

export default function BannerStrip() {
  const { t } = useLang()
  const [banners, setBanners] = useState([])
  const [hidden, setHidden] = useState(readHidden)
  const [index, setIndex] = useState(0)

  useEffect(() => {
    let alive = true

    listLiveBanners()
      .then((rows) => {
        if (alive) setBanners(rows)
      })
      .catch(() => {
        /* the page never breaks because an ad failed to load */
      })

    return () => {
      alive = false
    }
  }, [])

  const shown = banners.filter((row) => !hidden.includes(row.id))

  useEffect(() => {
    if (shown.length < 2) return undefined

    const timer = setInterval(() => {
      if (document.hidden) return
      setIndex((value) => (value + 1) % shown.length)
    }, ROTATE_MS)

    return () => clearInterval(timer)
  }, [shown.length])

  if (shown.length === 0) return null

  const banner = shown[index % shown.length]
  const link = banner.link_url || ''
  const external = isExternal(link)

  function dismiss() {
    const next = [...hidden, banner.id]
    setHidden(next)
    saveHidden(next)
    setIndex(0)
  }

  return (
    <section
      className={banner.image_url ? 'banner-strip with-image' : 'banner-strip'}
      aria-label={t('إعلان')}
    >
      {banner.image_url && (
        <span className="banner-strip-media" aria-hidden="true">
          <img src={banner.image_url} alt="" loading="lazy" />
        </span>
      )}

      <div className="banner-strip-body">
        {banner.title && <strong>{banner.title}</strong>}
        {banner.message && <p>{banner.message}</p>}
      </div>

      {link && (
        <a
          className="banner-strip-cta"
          href={link}
          target={external ? '_blank' : undefined}
          rel={external ? 'noreferrer' : undefined}
        >
          {banner.link_label || t('اعرف أكتر')}
        </a>
      )}

      {shown.length > 1 && (
        <div className="banner-strip-dots" role="tablist" aria-label={t('إعلانات تانية')}>
          {shown.map((row, i) => (
            <button
              key={row.id}
              type="button"
              role="tab"
              aria-selected={i === index % shown.length}
              className={i === index % shown.length ? 'on' : ''}
              onClick={() => setIndex(i)}
              aria-label={t('إعلان') + ' ' + (i + 1)}
            />
          ))}
        </div>
      )}

      <button
        type="button"
        className="banner-strip-close"
        onClick={dismiss}
        aria-label={t('إغلاق الإعلان')}
      >
        ×
      </button>
    </section>
  )
}
