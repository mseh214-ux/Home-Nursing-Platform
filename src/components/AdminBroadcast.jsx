import { useCallback, useEffect, useState } from 'react'
import { useLang } from '../i18n'
import { toast } from '../lib/toast'
import { adminBroadcastSend, adminBroadcastsGet } from '../lib/broadcast'
import logoMark from '../assets/logo-mark.webp'

/* الإشعارات الجماعية: تكتب الرسالة، تشوف شكلها على الموبايل قبل ما تتبعت،
   وتعرف هيوصل منها لكام جهاز، وبعد الإرسال بيسيب سطر في السجل. */

const STATUS_LABEL = {
  sending: 'بيتبعت...',
  sent: 'اتبعت',
  failed: 'فشل',
  'no-subscribers': 'مفيش أجهزة مشتركة',
}

function when(iso, t, lang) {
  if (!iso) return t('مفيش')
  const time = new Date(iso).getTime()
  if (!Number.isFinite(time)) return t('مفيش')
  const date = new Date(iso)
  const today = new Date()
  const sameDay = date.toDateString() === today.toDateString()
  const timeText = date.toLocaleTimeString(lang === 'ar' ? 'ar-EG' : 'en-GB', { hour: '2-digit', minute: '2-digit' })
  if (sameDay) return `${t('النهاردة')} ${timeText}`
  return `${date.toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-GB', { day: 'numeric', month: 'short' })} · ${timeText}`
}

export default function AdminBroadcast() {
  const { t, lang } = useLang()
  const [rows, setRows] = useState([])
  const [audience, setAudience] = useState({ web: 0, app: 0, total: 0 })
  const [loading, setLoading] = useState(true)
  const [failed, setFailed] = useState('')
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [url, setUrl] = useState('/')
  const [confirmed, setConfirmed] = useState(false)
  const [sending, setSending] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    setFailed('')
    try {
      const data = await adminBroadcastsGet()
      setRows(Array.isArray(data.rows) ? data.rows : [])
      setAudience(data.audience || { web: 0, app: 0, total: 0 })
    } catch (e) {
      setFailed(String(e.message || ''))
    }
    setLoading(false)
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const canSend = title.trim().length > 0 && body.trim().length > 0 && confirmed && !sending

  async function send() {
    if (!canSend) return
    setSending(true)
    try {
      const row = await adminBroadcastSend({ title: title.trim(), body: body.trim(), url: url.trim() || '/' })
      if (row && row.status === 'no-subscribers') {
        toast.error(t('مفيش أجهزة مشتركة في الإشعارات، فمفيش حاجة اتبعتت'), t('الإشعارات الجماعية'))
      } else if (row && row.status === 'failed') {
        toast.error(t('السيرفر رفض الإرسال'), t('الإشعارات الجماعية'))
      } else {
        toast.success(t('اتبعت'), `${row?.recipients ?? 0} ${t('جهاز')}`)
        setTitle('')
        setBody('')
        setUrl('/')
        setConfirmed(false)
      }
      await load()
    } catch (e) {
      const message = String(e.message || '')
      toast.error(
        message === 'bad-broadcast' ? t('العنوان والنص مطلوبين') : t('مقدرناش نبعت'),
        t('الإشعارات الجماعية'),
      )
    }
    setSending(false)
  }

  const previewTitle = title.trim() || t('عنوان الإشعار')
  const previewBody = body.trim() || t('نص الرسالة هيظهر هنا زي ما هي على الموبايل.')

  return (
    <div className="mon-page">
      <section className="settings-card">
        <header>
          <h3>{t('الإشعارات الجماعية')}</h3>
          <p>{t('رسالة واحدة توصل لكل اللي مفعّل الإشعارات على الموقع أو على التطبيق.')}</p>
        </header>

        <div className="mon-last">
          <div>
            <span>{t('أجهزة المتصفح')}</span>
            <strong>{audience.web || 0}</strong>
          </div>
          <div>
            <span>{t('أجهزة التطبيق')}</span>
            <strong>{audience.app || 0}</strong>
          </div>
          <div>
            <span>{t('هيوصل لـ')}</span>
            <strong>{audience.total || 0} {t('جهاز')}</strong>
          </div>
        </div>

        {audience.total === 0 ? (
          <p className="mon-note bad">
            {t('مفيش أجهزة مشتركة في الإشعارات دلوقتي، فأي رسالة مش هتوصل لحد. لازم حد يفتح الموقع ويوافق على الإشعارات الأول.')}
          </p>
        ) : null}

        <div className="bc-grid">
          <div className="bc-form">
            <label className="settings-field">
              <span>{t('العنوان')}</span>
              <input
                type="text"
                maxLength={90}
                value={title}
                placeholder={t('مثال: عرض على حقن الجلوكوز')}
                onChange={(e) => setTitle(e.target.value)}
              />
              <small>{title.length}/90</small>
            </label>

            <label className="settings-field">
              <span>{t('النص')}</span>
              <textarea
                rows={4}
                maxLength={400}
                value={body}
                placeholder={t('اكتب الرسالة اللي هتوصل للناس')}
                onChange={(e) => setBody(e.target.value)}
              />
              <small>{body.length}/400</small>
            </label>

            <label className="settings-field">
              <span>{t('اللينك اللي يفتح لما يدوس')}</span>
              <input
                type="text"
                dir="ltr"
                maxLength={200}
                value={url}
                placeholder="/"
                onChange={(e) => setUrl(e.target.value)}
              />
            </label>

            <label className="bc-confirm">
              <input type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} />
              <span>
                {t('متأكد إنك عايز تبعت الرسالة دي لـ')} {audience.total || 0} {t('جهاز')}
              </span>
            </label>

            <div className="mon-actions">
              <button type="button" className="bc-send" onClick={send} disabled={!canSend}>
                {sending ? t('بيتبعت...') : t('ابعت الإشعار')}
              </button>
            </div>
          </div>

          <div className="bc-preview">
            <span className="bc-preview-label">{t('شكلها على الموبايل')}</span>
            <div className="bc-phone">
              <div className="bc-phone-time">
                <span>9:41</span>
                <span className="bc-phone-dots" aria-hidden="true" />
              </div>
              <div className="bc-notif">
                <img src={logoMark} alt="" aria-hidden="true" />
                <div className="bc-notif-text">
                  <div className="bc-notif-top">
                    <strong>{t('ميدكير')}</strong>
                    <span>{t('الآن')}</span>
                  </div>
                  <b>{previewTitle}</b>
                  <p>{previewBody}</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="settings-card">
        <header>
          <h3>{t('سجل الإشعارات')}</h3>
          <p>{t('كل رسالة اتبعتت، وعدد الأجهزة اللي وصلها.')}</p>
        </header>

        {failed ? (
          <p className="mon-note bad">
            {failed === 'not-admin' ? t('الحساب ده مش إداري') : `${t('مقدرناش نجيب السجل')}: ${failed}`}
          </p>
        ) : null}

        {!failed && !loading && rows.length === 0 ? (
          <p className="mon-empty">{t('مفيش رسائل اتبعتت لسه.')}</p>
        ) : null}

        <ul className="mon-list">
          {rows.map((row) => (
            <li key={row.id} className="mon-row">
              <div className="mon-row-head bc-row">
                <span className={`mon-status ${row.status === 'sent' ? 'reviewed' : row.status === 'failed' ? 'new' : ''}`}>
                  {t(STATUS_LABEL[row.status] || row.status)}
                </span>
                <span className="mon-message" dir="auto">{row.title}</span>
                <span className="mon-meta">
                  <span>{when(row.created_at, t, lang)}</span>
                  <span className="mon-hits">{row.recipients} {t('جهاز')}</span>
                  {row.status === 'sent' ? (
                    <span className="mon-hits">{row.sent} {t('وصل')}</span>
                  ) : null}
                </span>
              </div>
              <p className="bc-history-body" dir="auto">{row.body}</p>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
