import { useEffect, useState } from 'react'
import { toast } from '../../lib/toast'
import { createTicket, myTickets } from '../../lib/support'

import { getSiteConfig, prettyPhone, telHref, waHref } from '../../lib/siteSettings'

function SupportSection({ user, ar, phone }) {
  const L = (a, e) => (ar ? a : e)
  const [subject, setSubject] = useState('')
  const [body, setBody] = useState('')
  const [busy, setBusy] = useState(false)
  const [tickets, setTickets] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let alive = true
    myTickets(user.id)
      .then((rows) => alive && setTickets(rows))
      .catch(() => {})
      .finally(() => alive && setLoading(false))
    return () => {
      alive = false
    }
  }, [user.id])

  const submit = async (event) => {
    event.preventDefault()
    if (body.trim().length < 5) {
      toast.error(L('اكتب رسالتك الأول', 'Write your message first'))
      return
    }
    setBusy(true)
    try {
      await createTicket({
        userId: user.id,
        name: user.user_metadata && user.user_metadata.full_name,
        phone: phone || null,
        subject: subject.trim() || L('استفسار', 'Question'),
        body: body.trim(),
      })
      const rows = await myTickets(user.id)
      setTickets(rows)
      setSubject('')
      setBody('')
      toast.success(L('وصلتنا رسالتك', 'Message received'), L('هنتواصل معاك في أقرب وقت.', 'We will get back to you soon.'))
    } catch (err) {
      toast.error(L('الرسالة مابعتتش', 'Could not send'), L('جرّب تاني بعد شوية.', 'Try again in a moment.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <section className="account-card">
        <h2>{L('الدعم الفني', 'Support')}</h2>
        <p className="account-note">
          {L('ابعتلنا مشكلتك أو استفسارك وهنرد عليك. للطوارئ اتصل بينا على طول.',
             'Send us your question or complaint and we will reply. For emergencies, call us.')}
        </p>
        <div className="dash-contact">
          <a href={telHref(getSiteConfig())} className="account-ghost" dir="ltr">
            {prettyPhone(getSiteConfig().contact.phone)}
          </a>
          <a href={waHref(getSiteConfig())} className="account-ghost" target="_blank" rel="noreferrer">
            {L('واتساب', 'WhatsApp')}
          </a>
        </div>

        <form className="profile-form" onSubmit={submit} noValidate>
          <label className="auth-field profile-wide">
            <span>{L('الموضوع', 'Subject')}</span>
            <input type="text" value={subject} onChange={(e) => setSubject(e.target.value)} />
          </label>
          <label className="auth-field profile-wide">
            <span>{L('رسالتك', 'Your message')}</span>
            <textarea rows={4} value={body} onChange={(e) => setBody(e.target.value)} />
          </label>
          <div className="profile-actions">
            <button type="submit" className="main-button" disabled={busy}>
              {busy ? L('بيبعت…', 'Sending…') : L('إرسال', 'Send')}
            </button>
          </div>
        </form>
      </section>

      <section className="account-card">
        <h2>{L('تذاكرك', 'Your tickets')}</h2>
        {loading && <p className="account-note">{L('لحظة…', 'One moment…')}</p>}
        {!loading && tickets.length === 0 && (
          <p className="account-note">{L('مفيش تذاكر لسه.', 'No tickets yet.')}</p>
        )}
        {!loading && tickets.length > 0 && (
          <ul className="dash-notes">
            {tickets.map((t) => (
              <li key={t.id}>
                <span className="dash-dot s-received" />
                <div>
                  <strong>{t.subject || L('استفسار', 'Question')}</strong>
                  <p className="account-note">{t.body}</p>
                </div>
                <time dir="ltr">{(t.created_at || '').slice(0, 10)}</time>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  )
}

export default SupportSection
