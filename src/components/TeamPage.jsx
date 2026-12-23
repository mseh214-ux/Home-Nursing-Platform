import { useEffect, useState } from 'react'
import { useLang } from '../i18n'
import { publicTeam, teamFileUrl } from '../lib/team'

/* صفحة الفريق على الموقع: كل ممرض/ممرضة نشطة وليها صورة ومؤهلات وسنوات خبرة.
   المحتوى كله بييجي من اللوحة، ولو مفيش حد منشور بتظهر رسالة واضحة بدل
   ما الصفحة تبان فاضية أو تعرض بيانات مش حقيقية. */

function initials(name) {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean)
  return (parts[0]?.[0] || '') + (parts[1]?.[0] || '')
}

export default function TeamPage() {
  const { t, lang } = useLang()
  const ar = lang !== 'en'
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)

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
        <ul className="team-grid">
          {rows.map((n) => (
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

              {n.credentials ? <p className="team-cred">{n.credentials}</p> : null}

              {n.experience_years ? (
                <span className="team-years">
                  {ar ? `${n.experience_years} سنة خبرة` : `${n.experience_years} years of experience`}
                </span>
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
                              {cert.title || (cert.type === 'pdf' ? (ar ? 'ملف PDF' : 'PDF') : ar ? 'صورة' : 'Image')}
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

      {rows.length > 0 && (
        <div className="team-foot">
          <a className="team-cta" href="/booking">
            {ar ? 'احجز زيارة' : 'Book a visit'}
          </a>
        </div>
      )}
    </div>
  )
}
