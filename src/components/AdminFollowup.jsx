import { useCallback, useEffect, useMemo, useState } from 'react'
import { useLang } from '../i18n'
import { toast } from '../lib/toast'
import { adminFollowupsGet, adminFollowupMark, setFollowupAuto } from '../lib/followup'
import { confirmLink, remindLink, reviewAskLink, waNumber } from '../lib/whatsapp'
import { listBookings, setBookingStatus } from '../lib/bookings'

/* متابعة قبل وبعد الزيارة: قبل الزيارة تأكيد الحجز وتذكير بالموعد، وبعد ما
   تخلص العميل بيتبعت له سؤال «الزيارة كانت إزاي؟» وطلب تقييم. الإرسال اليدوي بضغطة، والإرسال التلقائي بيتقفل افتراضيًا
   لحد ما صاحب الموقع يفتحه بنفسه. النص عام ومفيهوش أي وعود أو أسعار. */

function when(iso, ar) {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '—'
  const pad = (n) => String(n).padStart(2, '0')
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export default function AdminFollowup() {
  const { t, lang } = useLang()
  const ar = lang !== 'en'
  const [data, setData] = useState({ auto: false, rows: [], sent: [] })
  const [bookings, setBookings] = useState([])
  const [loading, setLoading] = useState(true)
  const [failed, setFailed] = useState('')
  const [busy, setBusy] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setFailed('')
    try {
      /* أزرار واتساب / تأكيد الحجز / تذكير الموعد بقت هنا بدل صفحة الحجوزات */
      try {
        const list = await listBookings()
        setBookings(Array.isArray(list) ? list : [])
      } catch (e) {
        setBookings([])
      }

      const next = await adminFollowupsGet()
      setData({
        auto: Boolean(next.auto),
        rows: Array.isArray(next.rows) ? next.rows : [],
        sent: Array.isArray(next.sent) ? next.sent : [],
      })
    } catch (e) {
      setFailed(String(e.message || ''))
    }
    setLoading(false)
  }, [])

  useEffect(() => {
    load()
  }, [load])

  async function toggleAuto() {
    const next = !data.auto
    setData((prev) => ({ ...prev, auto: next }))
    try {
      await setFollowupAuto(next)
      toast.success(next ? t('الإرسال التلقائي اتفتح') : t('الإرسال التلقائي اتقفل'))
    } catch (e) {
      setData((prev) => ({ ...prev, auto: !next }))
      toast.error(t('مش قادر أغيّر الإعداد'))
    }
  }

  async function markSent(row) {
    setBusy(row.id)
    try {
      await adminFollowupMark(row.id)
      setData((prev) => ({
        ...prev,
        rows: prev.rows.filter((r) => r.id !== row.id),
        sent: [{ id: row.id, code: row.code, name: row.name, followup_sent_at: new Date().toISOString() }, ...prev.sent],
      }))
      toast.success(t('اتعلم إن المتابعة اتبعتت'))
    } catch (e) {
      toast.error(t('مش قادر أسجّل المتابعة'))
    }
    setBusy('')
  }

  const pending = useMemo(() => data.rows.length, [data.rows])

  /* الحجوزات اللي محتاجة فعل: تأكيد/تذكير للشغالين، وطلب تقييم للي خلصوا */
  const openBookings = bookings
    .filter((b) => b.status !== 'cancelled')
    .sort((a, b) => {
      const doneA = a.status === 'done' ? 1 : 0
      const doneB = b.status === 'done' ? 1 : 0
      if (doneA !== doneB) return doneA - doneB
      return new Date(b.created_at) - new Date(a.created_at)
    })

  async function confirmBooking(b) {
    try {
      await setBookingStatus(b.id, 'confirmed')
      setBookings((prev) => prev.map((row) => (row.id === b.id ? { ...row, status: 'confirmed' } : row)))
      toast(t('الحجز اتأكد'))
    } catch (e) {
      toast(String(e.message || e))
    }
  }

  return (
    <div className="mon-page">
      <section className="settings-card">
        <div className="mon-head">
          <div>
            <h2>{t('تأكيد وتذكير الحجوزات')}</h2>
            <p className="mon-sub">{t('واتساب، تأكيد الحجز، وتذكير قبل الموعد — وطلب التقييم بعد ما الخدمة تخلص.')}</p>
          </div>
        </div>

        {openBookings.length === 0 ? (
          <p className="mon-empty">{t('مفيش حجوزات مستنية تأكيد.')}</p>
        ) : (
          <ul className="mon-list">
            {openBookings.map((b) => (
              <li key={b.id} className="mon-row">
                <div className="mon-row-head fu-row">
                  <span className="mon-status reviewed" dir="ltr">{b.code}</span>
                  <span className="mon-message" dir="auto">
                    {b.name}
                    {b.service ? ` · ${b.service}` : ''}
                  </span>
                  <span className="mon-meta">
                    <span>{b.scheduled_date || '—'}</span>
                    <span>{b.scheduled_time || ''}</span>
                  </span>
                  <span className="fu-actions fu-btn-row">
                    {b.status === 'done' ? (
                      <a className="fu-btn" href={reviewAskLink(b)} target="_blank" rel="noreferrer">
                        {t('ابعت طلب تقييم')}
                      </a>
                    ) : (
                      <>
                        <a
                          className="fu-btn"
                          href={confirmLink(b)}
                          target="_blank"
                          rel="noreferrer"
                          onClick={() => confirmBooking(b)}
                        >
                          {t('تأكيد الحجز')}
                        </a>
                        <a className="fu-btn" href={remindLink(b)} target="_blank" rel="noreferrer">{t('تذكير')}</a>
                        <a className="fu-btn" href={`https://wa.me/${waNumber(b.phone)}`} target="_blank" rel="noreferrer">{t('واتساب')}</a>
                      </>
                    )}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="settings-card">
        <div className="mon-head">
          <div>
            <h2>{t('متابعة قبل وبعد الزيارة')}</h2>
            <p className="mon-sub">
              {t('بعد ما الزيارة تخلص، ابعت للعميل رسالة تطمن عليه وتطلب منه تقييم. النص عام ومفيهوش أي وعود أو أسعار.')}
            </p>
          </div>
          <span className="mon-badge">
            {pending} {t('مستنية متابعة')}
          </span>
        </div>

        <label className="settings-toggle">
          <span className="settings-toggle-text">
            <strong>{t('إرسال تلقائي للمتابعة')}</strong>
            <small>
              {t('مقفول افتراضيًا: مفيش رسالة بتوصل لعميل من غير ما تدوس. لما يتفتح، المتابعة بتتبعت لوحدها بعد الزيارة.')}
            </small>
          </span>
          <input type="checkbox" checked={data.auto} onChange={toggleAuto} />
          <span className="settings-switch" aria-hidden="true" />
        </label>

        {failed ? (
          <p className="mon-note bad">
            {failed === 'not-admin' ? t('الحساب ده مش إداري') : `${t('مقدرناش نجيب القايمة')}: ${failed}`}
          </p>
        ) : null}

        {loading ? <p className="mon-empty">{t('بيحمّل...')}</p> : null}

        {!loading && !failed && pending === 0 ? (
          <p className="mon-empty">{t('مفيش زيارات مستنية متابعة.')}</p>
        ) : null}

        <ul className="mon-list">
          {data.rows.map((row) => (
            <li key={row.id} className="mon-row">
              <div className="mon-row-head fu-row">
                <span className="mon-status reviewed" dir="ltr">{row.code}</span>
                <span className="mon-message" dir="auto">
                  {row.name}
                  {row.service ? ` · ${row.service}` : ''}
                </span>
                <span className="mon-meta">
                  <span>{row.scheduled_date || '—'}</span>
                  <span className="mon-hits">{t('خلصت')}</span>
                </span>
                <span className="fu-actions">
                  <a
                    className="fu-send"
                    href={reviewAskLink(row)}
                    target="_blank"
                    rel="noreferrer"
                    onClick={() => markSent(row)}
                  >
                    {t('ابعت المتابعة على واتساب')}
                  </a>
                  <button
                    type="button"
                    className="fu-skip"
                    onClick={() => markSent(row)}
                    disabled={busy === row.id}
                  >
                    {t('مش محتاجة')}
                  </button>
                </span>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section className="settings-card">
        <div className="mon-head">
          <div>
            <h2>{t('اتبعتت قبل كده')}</h2>
            <p className="mon-sub">{t('آخر ٣٠ متابعة.')}</p>
          </div>
        </div>

        {data.sent.length === 0 ? (
          <p className="mon-empty">{t('لسه مفيش متابعات اتبعتت.')}</p>
        ) : (
          <ul className="mon-list">
            {data.sent.map((row) => (
              <li key={`${row.id}-sent`} className="mon-row">
                <div className="mon-row-head fu-row">
                  <span className="mon-status reviewed" dir="ltr">{row.code}</span>
                  <span className="mon-message" dir="auto">{row.name}</span>
                  <span className="mon-meta">
                    <span>{when(row.followup_sent_at, ar)}</span>
                  </span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
