import { useEffect, useState } from 'react'
import { toast } from '../../lib/toast'
import { createTicket, myTickets } from '../../lib/support'
import {
  COMPLAINT_KINDS,
  COMPLAINT_STATUS_LABEL,
  createComplaint,
  getComplaint,
  kindLabel,
} from '../../lib/complaints'
import { getSiteConfig, prettyPhone, telHref, waHref } from '../../lib/siteSettings'
import { SectionIcon } from './sections'

function fmt(value) {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return String(value).slice(0, 10)
  return date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
}

function SupportSection({ user, ar, phone }) {
  const L = (a, e) => (ar ? a : e)
  const config = getSiteConfig()
  const [tab, setTab] = useState('tickets')

  /* ---- تذاكر الدعم ---- */
  const [tickets, setTickets] = useState([])
  const [ticketsLoading, setTicketsLoading] = useState(true)
  const [subject, setSubject] = useState('')
  const [body, setBody] = useState('')
  const [sending, setSending] = useState(false)

  /* ---- الشكاوى ---- */
  const [kind, setKind] = useState('complaint')
  const [bookingCode, setBookingCode] = useState('')
  const [message, setMessage] = useState('')
  const [complaintBusy, setComplaintBusy] = useState(false)
  const [sentCode, setSentCode] = useState('')
  const [lookup, setLookup] = useState('')
  const [found, setFound] = useState(null)
  const [lookState, setLookState] = useState('idle')

  useEffect(() => {
    if (!user || !user.id) return
    let alive = true
    myTickets(user.id)
      .then((rows) => alive && setTickets(rows))
      .catch(() => {})
      .finally(() => alive && setTicketsLoading(false))
    return () => {
      alive = false
    }
  }, [user && user.id])

  const submitTicket = async (event) => {
    event.preventDefault()
    if (body.trim().length < 5) {
      toast.error(L('اكتب رسالتك الأول', 'Write your message first'))
      return
    }
    setSending(true)
    try {
      await createTicket({
        userId: user.id,
        name: (user.user_metadata && user.user_metadata.full_name) || null,
        phone: phone || null,
        subject: subject.trim() || L('استفسار', 'Question'),
        body: body.trim(),
      })
      const rows = await myTickets(user.id)
      setTickets(rows)
      setSubject('')
      setBody('')
      toast.success(L('وصلتنا رسالتك', 'Message received'), L('هنرد عليك في أقرب وقت.', 'We will reply soon.'))
    } catch (err) {
      toast.error(L('الرسالة مابعتتش', 'Could not send'), L('جرّب تاني بعد شوية.', 'Try again in a moment.'))
    } finally {
      setSending(false)
    }
  }

  const submitComplaint = async (event) => {
    event.preventDefault()
    if (message.trim().length < 10) {
      toast.error(L('اكتب الشكوى بالتفصيل', 'Describe the complaint'))
      return
    }
    setComplaintBusy(true)
    try {
      const code = await createComplaint({
        name: (user.user_metadata && user.user_metadata.full_name) || '',
        phone: phone || '',
        kind,
        bookingCode: bookingCode.trim(),
        message: message.trim(),
      })
      setSentCode(code || '')
      setMessage('')
      setBookingCode('')
      toast.success(L('تم استلام الشكوى', 'Complaint received'), L('احتفظ بكود المتابعة.', 'Keep the follow-up code.'))
    } catch (err) {
      toast.error(L('مقدرناش نبعت الشكوى', 'Could not send the complaint'), L('كلمنا على واتساب.', 'Message us on WhatsApp.'))
    } finally {
      setComplaintBusy(false)
    }
  }

  const look = async (event) => {
    event.preventDefault()
    const value = lookup.trim()
    if (!value) return
    setLookState('loading')
    setFound(null)
    try {
      const row = await getComplaint(value)
      setFound(row)
      setLookState(row ? 'found' : 'missing')
    } catch (err) {
      setLookState('error')
    }
  }

  return (
    <>
      <section className="account-card">
        <div className="acc-card-head">
          <div>
            <p className="account-note">
              {L('ابعتلنا استفسارك أو شكوتك من هنا، وهنرد عليك. للطوارئ اتصل بينا على طول.',
                 'Send a question or a complaint here and we will reply. For emergencies, call us.')}
            </p>
          </div>
        </div>

        <div className="acc-contact">
          <a className="acc-contact-btn" href={telHref(config)}>
            <span className="acc-contact-icon"><SectionIcon name="help" /></span>
            <span>
              <small>{L('اتصال', 'Call')}</small>
              <strong dir="ltr">{prettyPhone(config.contact.phone)}</strong>
            </span>
          </a>
          <a className="acc-contact-btn wa" href={waHref(config)} target="_blank" rel="noreferrer">
            <span className="acc-contact-icon"><SectionIcon name="help" /></span>
            <span>
              <small>{L('أسرع رد', 'Fastest')}</small>
              <strong>{L('واتساب', 'WhatsApp')}</strong>
            </span>
          </a>
        </div>

        <div className="dash-tabs">
          <button
            type="button"
            className={`dash-tab${tab === 'tickets' ? ' active' : ''}`}
            onClick={() => setTab('tickets')}
          >
            {L('تذاكر الدعم', 'Support tickets')}
          </button>
          <button
            type="button"
            className={`dash-tab${tab === 'complaints' ? ' active' : ''}`}
            onClick={() => setTab('complaints')}
          >
            {L('الشكاوى', 'Complaints')}
          </button>
        </div>

        {tab === 'tickets' && (
          <form className="profile-form acc-form" onSubmit={submitTicket} noValidate>
            <label className="auth-field profile-wide">
              <span>{L('الموضوع', 'Subject')}</span>
              <input type="text" value={subject} onChange={(event) => setSubject(event.target.value)} />
            </label>
            <label className="auth-field profile-wide">
              <span>{L('رسالتك', 'Your message')}</span>
              <textarea rows={4} value={body} onChange={(event) => setBody(event.target.value)} />
            </label>
            <div className="profile-actions">
              <button type="submit" className="main-button" disabled={sending}>
                {sending ? L('بيبعت…', 'Sending…') : L('إرسال التذكرة', 'Send ticket')}
              </button>
            </div>
          </form>
        )}

        {tab === 'complaints' && (
          <>
            <form className="profile-form acc-form" onSubmit={submitComplaint} noValidate>
              <label className="auth-field">
                <span>{L('نوع الرسالة', 'Type')}</span>
                <select value={kind} onChange={(event) => setKind(event.target.value)}>
                  {COMPLAINT_KINDS.map((item) => (
                    <option key={item.value} value={item.value}>{item.label}</option>
                  ))}
                </select>
              </label>
              <label className="auth-field">
                <span>{L('كود الحجز (اختياري)', 'Booking code (optional)')}</span>
                <input type="text" value={bookingCode} onChange={(event) => setBookingCode(event.target.value)} dir="ltr" />
              </label>
              <label className="auth-field profile-wide">
                <span>{L('اكتب شكوتك أو استفسارك', 'Write your complaint or question')}</span>
                <textarea rows={4} value={message} onChange={(event) => setMessage(event.target.value)} />
              </label>
              <div className="profile-actions">
                <button type="submit" className="main-button" disabled={complaintBusy}>
                  {complaintBusy ? L('بيبعت…', 'Sending…') : L('إرسال الشكوى', 'Send complaint')}
                </button>
              </div>
            </form>

            {sentCode && (
              <div className="acc-code-box">
                <p>{L('كود المتابعة بتاعك', 'Your follow-up code')}</p>
                <strong dir="ltr">{sentCode}</strong>
                <p className="account-note">
                  {L('احتفظ بالكود ده، بيه تشوف رد الإدارة في أي وقت.',
                     'Keep this code. You use it to see the reply at any time.')}
                </p>
              </div>
            )}

            <form className="acc-lookup" onSubmit={look}>
              <label className="auth-field">
                <span>{L('عندك كود متابعة؟', 'Already have a follow-up code?')}</span>
                <input
                  type="text"
                  value={lookup}
                  onChange={(event) => setLookup(event.target.value)}
                  placeholder="SP-XXXXX"
                  dir="ltr"
                />
              </label>
              <button type="submit" className="account-ghost" disabled={lookState === 'loading'}>
                {lookState === 'loading' ? L('بندور…', 'Looking…') : L('اعرض الشكوى', 'Show my complaint')}
              </button>
            </form>

            {lookState === 'missing' && (
              <p className="account-note">{L('مفيش شكوى بالكود ده.', 'No complaint with that code.')}</p>
            )}
            {lookState === 'error' && (
              <p className="account-note">{L('مقدرناش نجيب الشكوى دلوقتي.', 'Could not load the complaint right now.')}</p>
            )}

            {found && (
              <div className="acc-complaint">
                <div className="acc-person-top">
                  <strong dir="ltr">{found.code}</strong>
                  <span className={`acc-chip${found.status === 'closed' ? '' : ' ok'}`}>
                    {COMPLAINT_STATUS_LABEL[found.status] || COMPLAINT_STATUS_LABEL.new}
                  </span>
                  <span className="acc-chip">{kindLabel(found.kind)}</span>
                </div>
                <p className="account-note" dir="ltr">{fmt(found.created_at)}</p>
                <p>{found.message}</p>
                {found.reply ? (
                  <div className="acc-reply">
                    <strong>{L('رد الإدارة', 'Team reply')}</strong>
                    <p>{found.reply}</p>
                    {found.replied_at && <small dir="ltr">{fmt(found.replied_at)}</small>}
                  </div>
                ) : (
                  <p className="account-note">{L('شكوتك وصلت، والرد جاي في أقرب وقت.', 'We have it. The reply is on its way.')}</p>
                )}
              </div>
            )}
          </>
        )}
      </section>

      <section className="account-card">
        <h2>{L('تذاكرك', 'Your tickets')}</h2>
        {ticketsLoading && <p className="account-note">{L('لحظة…', 'One moment…')}</p>}
        {!ticketsLoading && tickets.length === 0 && (
          <div className="acc-empty">
            <span className="acc-empty-icon"><SectionIcon name="help" /></span>
            <p>{L('مفيش تذاكر لسه. أي رسالة تبعتها هتلاقيها هنا.', 'No tickets yet. Any message you send shows up here.')}</p>
          </div>
        )}
        {!ticketsLoading && tickets.length > 0 && (
          <ul className="acc-notes">
            {tickets.map((ticket) => (
              <li key={ticket.id}>
                <span className="dash-dot s-received" />
                <div>
                  <strong>{ticket.subject || L('استفسار', 'Question')}</strong>
                  <p className="account-note">{ticket.body}</p>
                </div>
                <time dir="ltr">{fmt(ticket.created_at)}</time>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  )
}

export default SupportSection
