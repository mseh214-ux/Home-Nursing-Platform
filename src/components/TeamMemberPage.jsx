import { useEffect, useState } from 'react'
import { useLang } from '../i18n'
import Navbar from './Navbar'
import Footer from './Footer'
import BottomBar from './BottomBar'
import ChatBot from './ChatBot'
import NotFoundPage from './NotFoundPage'
import { publicTeamMember, teamFileUrl, availabilityLabel } from '../lib/team'

/* صفحة عضو الفريق: كل ممرض/ممرضة ليها لينك ثابت /team/<slug>، والزائر
   بيوصلها من الكارت في صفحة الفريق. المحتوى كله من اللوحة، ولو اللينك
   مش لعضو منشور بنعرض صفحة 404 بدل ما نعرض صفحة فاضية. */

function initials(name) {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean)
  return (parts[0]?.[0] || '') + (parts[1]?.[0] || '')
}

function setMetaDescription(text) {
  let tag = document.querySelector('meta[name="description"]')
  if (!tag) {
    tag = document.createElement('meta')
    tag.setAttribute('name', 'description')
    document.head.appendChild(tag)
  }
  tag.setAttribute('content', text)
}

export default function TeamMemberPage({ slug }) {
  const { t, lang } = useLang()
  const ar = lang !== 'en'
  const [member, setMember] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let alive = true
    setLoading(true)
    publicTeamMember(slug)
      .then((row) => {
        if (alive) setMember(row)
      })
      .finally(() => {
        if (alive) setLoading(false)
      })
    return () => {
      alive = false
    }
  }, [slug])

  useEffect(() => {
    if (!member) return
    const role = member.job_title || member.credentials
    const title = ar
      ? `${member.name}${role ? ` - ${role}` : ''} | فريق ميدكير`
      : `${member.name}${role ? ` - ${role}` : ''} | Medcare team`
    document.title = title

    const bits = [member.name, member.job_title, member.credentials]
    if (member.experience_years) {
      bits.push(ar ? `${member.experience_years} سنة خبرة` : `${member.experience_years} years of experience`)
    }
    if (member.bio) bits.push(String(member.bio).replace(/\s+/g, ' ').trim())
    const desc = bits.filter(Boolean).join(' - ')
    setMetaDescription(desc.length > 158 ? `${desc.slice(0, 155)}...` : desc)
  }, [member, ar])

  if (loading) {
    return (
      <div className="app" dir={ar ? 'rtl' : 'ltr'} lang={lang}>
        <Navbar />
        <main className="team-member-page">
          <p className="team-empty">{ar ? 'بيحمّل...' : 'Loading...'}</p>
        </main>
        <Footer />
        <BottomBar />
      </div>
    )
  }

  if (!member) return <NotFoundPage />

  const certs = Array.isArray(member.certificates) ? member.certificates : []

  return (
    <div className="app" dir={ar ? 'rtl' : 'ltr'} lang={lang}>
      <Navbar />

      <main className="team-member-page">
        <div className="team-member-wrap">
          <a className="dash-back" href="/team">
            <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
              <path d="M9.3 6.3 8 7.6l4.4 4.4L8 16.4l1.3 1.3L15 12z" fill="currentColor" />
            </svg>
            {ar ? 'رجوع للفريق' : 'Back to the team'}
          </a>

          <article className="team-member-card">
            {member.photo_url ? (
              <img className="team-member-photo" src={member.photo_url} alt={member.name || ''} />
            ) : (
              <span className="team-member-photo team-photo-empty" aria-hidden="true">
                {initials(member.name)}
              </span>
            )}

            <h1>{member.name}</h1>

            {member.job_title ? <p className="team-member-job">{member.job_title}</p> : null}

            <p className="team-member-state">
              <span className={`team-avail is-${member.availability || 'available'}`}>
                {availabilityLabel(member.availability, ar)}
              </span>
              {member.rating_count > 0 ? (
                <span className="team-rating">
                  <span aria-hidden="true">★</span> {Number(member.rating_avg).toFixed(1)}
                  <small>
                    {ar
                      ? `(${member.rating_count} تقييم)`
                      : `(${member.rating_count} ${member.rating_count === 1 ? 'rating' : 'ratings'})`}
                  </small>
                </span>
              ) : null}
            </p>

            {member.credentials ? <p className="team-member-cred">{member.credentials}</p> : null}

            {member.experience_years ? (
              <span className="team-years">
                {ar ? `${member.experience_years} سنة خبرة` : `${member.experience_years} years of experience`}
              </span>
            ) : null}

            {member.bio ? <p className="team-member-bio">{member.bio}</p> : null}

            {(() => {
              const facts = []
              if (member.specialty) facts.push({ label: ar ? 'التخصص التمريضي' : 'Nursing specialty', value: member.specialty })
              if (Array.isArray(member.categories) && member.categories.length)
                facts.push({ label: ar ? 'التصنيفات' : 'Categories', list: member.categories.map((c) => t(c)) })
              if (Array.isArray(member.languages) && member.languages.length)
                facts.push({ label: ar ? 'اللغات' : 'Languages', list: member.languages })
              if (Array.isArray(member.areas) && member.areas.length)
                facts.push({ label: ar ? 'مناطق العمل' : 'Areas covered', list: member.areas })
              if (Array.isArray(member.services) && member.services.length)
                facts.push({ label: ar ? 'الخدمات' : 'Services', list: member.services })

              if (facts.length === 0) return null

              return (
                <dl className="team-member-facts">
                  {facts.map((fact) => (
                    <div key={fact.label} className="team-member-fact">
                      <dt>{fact.label}</dt>
                      <dd>
                        {fact.list ? (
                          <span className="team-member-chips">
                            {fact.list.map((item) => (
                              <span key={item} className="team-tag" dir="auto">
                                {item}
                              </span>
                            ))}
                          </span>
                        ) : (
                          <span dir="auto">{fact.value}</span>
                        )}
                      </dd>
                    </div>
                  ))}
                </dl>
              )
            })()}

            {certs.length > 0 ? (
              <section className="team-member-certs">
                <h2>{ar ? 'الشهادات والدورات المعتمدة' : 'Certificates and courses'}</h2>
                <ul>
                  {certs.map((cert, index) => {
                    const href = teamFileUrl(cert.path)
                    const label =
                      cert.title || (cert.type === 'pdf' ? (ar ? 'ملف PDF' : 'PDF') : ar ? 'صورة' : 'Image')
                    return (
                      <li key={`${cert.path || cert.title}-${index}`}>
                        <span className="team-member-cert-title" dir="auto">
                          {label}
                        </span>
                        {cert.issuer ? (
                          <span className="team-member-cert-issuer" dir="auto">
                            {cert.issuer}
                          </span>
                        ) : null}
                        {href ? (
                          <a href={href} target="_blank" rel="noreferrer">
                            {ar ? 'عرض' : 'View'}
                          </a>
                        ) : null}
                      </li>
                    )
                  })}
                </ul>
              </section>
            ) : null}

            <a
              className="main-button team-member-cta"
              href={`/booking?member=${encodeURIComponent(member.slug)}`}
            >
              {ar ? 'اطلب الخدمة' : 'Request this nurse'}
            </a>
          </article>
        </div>
      </main>

      <Footer />
      <BottomBar />
      <ChatBot />
    </div>
  )
}
