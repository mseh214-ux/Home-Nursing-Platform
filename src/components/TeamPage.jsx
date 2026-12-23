import { useEffect, useMemo, useState } from 'react'
import { useLang } from '../i18n'
import { publicTeam, teamFileUrl, TEAM_CATEGORIES, TEAM_AVAILABILITY, availabilityLabel } from '../lib/team'

/* صفحة الفريق على الموقع: كل ممرض/ممرضة نشطة وليها صورة ومؤهلات وسنوات خبرة.
   فيها بحث بالاسم وفلترة بالتخصص والمنطقة، والاتنين بيتكتبوا في اللينك عشان
   القايمة المفلترة تتنقل وتتفتح تاني زي ما هي. */

function initials(name) {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean)
  return (parts[0]?.[0] || '') + (parts[1]?.[0] || '')
}

/* بحث عربي مرن: تشكيل وألف/همزة وة/ه مايفرقوش */
function norm(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/[\u064B-\u0652\u0670]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/\s+/g, ' ')
    .trim()
}

export default function TeamPage() {
  const { t, lang } = useLang()
  const ar = lang !== 'en'
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)

  const params = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null
  const [query, setQuery] = useState(params?.get('q') || '')
  const [category, setCategory] = useState(params?.get('cat') || '')
  const [area, setArea] = useState(params?.get('area') || '')
  const [availability, setAvailability] = useState(params?.get('avail') || '')

  useEffect(() => {
    document.title = `${ar ? 'الفريق' : 'Our team'} | ميدكير`
  }, [ar])

  useEffect(() => {
    let alive = true
    publicTeam()
      .then((data) => {
        if (alive) setRows(Array.isArray(data) ? data : [])
      })
      .finally(() => {
        if (alive) setLoading(false)
      })
    return () => {
      alive = false
    }
  }, [])

  /* الفلاتر بتتكتب في اللينك */
  useEffect(() => {
    const next = new URLSearchParams()
    if (query.trim()) next.set('q', query.trim())
    if (category) next.set('cat', category)
    if (area) next.set('area', area)
    if (availability) next.set('avail', availability)
    const search = next.toString()
    window.history.replaceState(null, '', search ? `/team?${search}` : '/team')
  }, [query, category, area, availability])

  const areas = useMemo(() => {
    const all = rows.flatMap((row) => (Array.isArray(row.areas) ? row.areas : []))
    return [...new Set(all.filter(Boolean))].sort((a, b) => a.localeCompare(b, 'ar'))
  }, [rows])

  const shown = useMemo(() => {
    const needle = norm(query)
    return rows.filter((row) => {
      if (needle && !norm(row.name).includes(needle)) return false
      if (category && !(Array.isArray(row.categories) ? row.categories : []).includes(category)) return false
      if (area && !(Array.isArray(row.areas) ? row.areas : []).includes(area)) return false
      if (availability && (row.availability || 'available') !== availability) return false
      return true
    })
  }, [rows, query, category, area, availability])

  const filtering = Boolean(query.trim() || category || area || availability)

  function clearFilters() {
    setQuery('')
    setCategory('')
    setArea('')
    setAvailability('')
  }

  return (
    <div className="team-page" dir={ar ? 'rtl' : 'ltr'}>
      <header className="team-head">
        <a className="dash-back" href="/">
          <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
            <path d="M9.3 6.3 8 7.6l4.4 4.4L8 16.4l1.3 1.3L15 12z" fill="currentColor" />
          </svg>
          {ar ? 'رجوع للرئيسية' : 'Back to home'}
        </a>
        <h1>{ar ? 'الفريق' : 'Our team'}</h1>
        <p>
          {ar
            ? 'الممرضين والممرضات اللي بيجوا لك البيت، بمؤهلاتهم وسنوات خبرتهم.'
            : 'The nurses who come to your home, with their credentials and experience.'}
        </p>
      </header>

      {loading ? (
        <p className="team-empty">{ar ? 'بيحمّل...' : 'Loading...'}</p>
      ) : rows.length === 0 ? (
        <div className="team-empty">
          <h2>{ar ? 'لسه مفيش فريق منشور' : 'No team published yet'}</h2>
          <p>
            {ar
              ? 'الفريق بيتضاف من لوحة الإدارة، وأول ما ينشر هنا هتشوفه في الصفحة دي.'
              : 'The team is added from the admin panel, and appears here once it is published.'}
          </p>
          <a className="team-cta" href="/booking">
            {ar ? 'احجز زيارة' : 'Book a visit'}
          </a>
        </div>
      ) : (
        <>
          <div className="team-filters">
            <label className="team-search">
              <span className="sr-only">{ar ? 'البحث بالاسم' : 'Search by name'}</span>
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={ar ? 'ابحث باسم الممرض/ة' : 'Search by name'}
              />
            </label>

            <label className="team-filter-select">
              <span>{ar ? 'التخصص' : 'Specialty'}</span>
              <select value={category} onChange={(e) => setCategory(e.target.value)}>
                <option value="">{ar ? 'كل التخصصات' : 'All specialties'}</option>
                {TEAM_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {t(cat)}
                  </option>
                ))}
              </select>
            </label>

            <label className="team-filter-select">
              <span>{ar ? 'المنطقة' : 'Area'}</span>
              <select value={area} onChange={(e) => setArea(e.target.value)}>
                <option value="">{ar ? 'كل المناطق' : 'All areas'}</option>
                {areas.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </label>

            <label className="team-filter-select">
              <span>{ar ? 'التوفر' : 'Availability'}</span>
              <select value={availability} onChange={(e) => setAvailability(e.target.value)}>
                <option value="">{ar ? 'كل الأوقات' : 'Any availability'}</option>
                {TEAM_AVAILABILITY.map((item) => (
                  <option key={item.value} value={item.value}>
                    {ar ? item.ar : item.en}
                  </option>
                ))}
              </select>
            </label>

            {filtering ? (
              <button type="button" className="team-filter-clear" onClick={clearFilters}>
                {ar ? 'مسح الفلاتر' : 'Clear filters'}
              </button>
            ) : null}
          </div>

          <p className="team-count">
            {ar
              ? `${shown.length} من ${rows.length} في الفريق`
              : `${shown.length} of ${rows.length} team members`}
          </p>

          {shown.length === 0 ? (
            <div className="team-empty">
              <h2>{ar ? 'مفيش نتائج' : 'No results'}</h2>
              <p>
                {ar
                  ? 'جرّب تشيل الفلتر أو تدوّر باسم تاني.'
                  : 'Try clearing the filters or searching another name.'}
              </p>
              <button type="button" className="team-cta team-cta-btn" onClick={clearFilters}>
                {ar ? 'مسح الفلاتر' : 'Clear filters'}
              </button>
            </div>
          ) : (
            <ul className="team-grid">
              {shown.map((n) => (
                <li key={n.id} className="team-card">
                  <a className="team-card-link" href={`/team/${encodeURIComponent(n.slug || n.id)}`}>
                    {n.photo_url ? (
                      <img className="team-photo" src={n.photo_url} alt={n.name || ''} loading="lazy" />
                    ) : (
                      <span className="team-photo team-photo-empty" aria-hidden="true">
                        {initials(n.name)}
                      </span>
                    )}

                    <h2>{n.name}</h2>

                    {n.job_title ? <p className="team-job">{n.job_title}</p> : null}

                    {n.credentials ? <p className="team-cred">{n.credentials}</p> : null}

                    <span className={`team-avail is-${n.availability || 'available'}`}>
                      {availabilityLabel(n.availability, ar)}
                    </span>

                    {n.rating_count > 0 ? (
                      <p className="team-rating">
                        <span aria-hidden="true">★</span> {Number(n.rating_avg).toFixed(1)}
                        <small>
                          {ar
                            ? `(${n.rating_count} تقييم)`
                            : `(${n.rating_count} ${n.rating_count === 1 ? 'rating' : 'ratings'})`}
                        </small>
                      </p>
                    ) : null}

                    {n.experience_years ? (
                      <span className="team-years">
                        {ar ? `${n.experience_years} سنة خبرة` : `${n.experience_years} years of experience`}
                      </span>
                    ) : null}

                    {Array.isArray(n.categories) && n.categories.length > 0 ? (
                      <div className="team-tags">
                        {n.categories.slice(0, 3).map((cat) => (
                          <span key={cat} className="team-tag">
                            {t(cat)}
                          </span>
                        ))}
                      </div>
                    ) : null}

                    {Array.isArray(n.areas) && n.areas.length > 0 ? (
                      <p className="team-areas">
                        {ar ? 'بيغطي: ' : 'Covers: '}
                        {n.areas.slice(0, 3).join(' · ')}
                        {n.areas.length > 3 ? (ar ? ` +${n.areas.length - 3}` : ` +${n.areas.length - 3}`) : ''}
                      </p>
                    ) : null}

                    {n.bio ? <p className="team-bio">{n.bio}</p> : null}

                    {Array.isArray(n.certificates) && n.certificates.length > 0 ? (
                      <div className="team-certs-block">
                        <span className="team-certs-title">{ar ? 'الشهادات' : 'Certificates'}</span>
                        <ul className="team-certs-public">
                          {n.certificates.slice(0, 3).map((cert, index) => {
                            const href = teamFileUrl(cert.path)
                            return (
                              <li key={`${cert.path || cert.title}-${index}`}>
                                {href ? (
                                  <a href={href} target="_blank" rel="noreferrer" dir="auto">
                                    {cert.title ||
                                      (cert.type === 'pdf' ? (ar ? 'ملف PDF' : 'PDF') : ar ? 'صورة' : 'Image')}
                                  </a>
                                ) : (
                                  <span dir="auto">{cert.title}</span>
                                )}
                              </li>
                            )
                          })}
                          {n.certificates.length > 3 ? (
                            <li className="team-certs-more">
                              {ar ? `+${n.certificates.length - 3} شهادة` : `+${n.certificates.length - 3} more`}
                            </li>
                          ) : null}
                        </ul>
                      </div>
                    ) : null}
                  </a>
                </li>
              ))}
            </ul>
          )}

          <div className="team-foot">
            <a className="team-cta" href="/booking">
              {ar ? 'احجز زيارة' : 'Book a visit'}
            </a>
          </div>
        </>
      )}
    </div>
  )
}
