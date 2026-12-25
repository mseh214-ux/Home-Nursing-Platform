import { useCallback, useEffect, useMemo, useState } from 'react'
import { useLang } from '../i18n'
import { toast } from '../lib/toast'
import { accountDetail, listAccounts, setAccountStatus } from '../lib/accounts'
import { serviceLabel } from '../lib/serviceLabel'

/* حسابات العملاء: كل اللي عملوا حساب على الموقع، بعدد حجوزاتهم وآخر دخول.
   تقدر تفتح أي حساب وتشوف حجوزاته، وتوقف الحساب بسبب — والحساب الموقوف
   بيتقفل على صاحبه من غير ما يتمسح أي حاجة. */

function dateText(iso, lang) {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '—'
  const day = String(d.getDate()).padStart(2, '0')
  const month = String(d.getMonth() + 1).padStart(2, '0')
  return `${day}/${month}/${d.getFullYear()}`
}

function agoText(iso, t, lang) {
  if (!iso) return t('ولا مرة')
  const time = new Date(iso).getTime()
  if (!Number.isFinite(time)) return t('ولا مرة')
  const mins = Math.round((Date.now() - time) / 60000)
  if (mins < 1) return t('دلوقتي')
  if (mins < 60) return lang === 'ar' ? `من ${mins} دقيقة` : `${mins} min ago`
  const hours = Math.round(mins / 60)
  if (hours < 24) return lang === 'ar' ? `من ${hours} ساعة` : `${hours} h ago`
  const days = Math.round(hours / 24)
  return lang === 'ar' ? `من ${days} يوم` : `${days} d ago`
}

const STATUS_LABEL = { active: 'شغال', stopped: 'موقوف' }

export default function AdminAccounts() {
  const { t, lang } = useLang()
  const [rows, setRows] = useState([])
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [failed, setFailed] = useState('')
  const [openId, setOpenId] = useState(null)
  const [detail, setDetail] = useState(null)
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)

  const load = useCallback(async (term) => {
    setLoading(true)
    setFailed('')
    try {
      const data = await listAccounts(term)
      setRows(data)
    } catch (e) {
      setFailed(String(e.message || ''))
    }
    setLoading(false)
  }, [])

  useEffect(() => {
    const id = setTimeout(() => load(search), search ? 300 : 0)
    return () => clearTimeout(id)
  }, [search, load])

  async function open(account) {
    setOpenId(account.id)
    setReason('')
    setDetail(null)
    try {
      const data = await accountDetail(account.id)
      setDetail(data)
    } catch (e) {
      toast.error(t('مش قادر أفتح الحساب'))
      setOpenId(null)
    }
  }

  async function changeStatus(account, next) {
    if (next === 'stopped' && !reason.trim()) {
      toast.error(t('اكتب سبب الإيقاف الأول'))
      return
    }
    setBusy(true)
    try {
      await setAccountStatus(account.id, next, next === 'stopped' ? reason.trim() : null)
      setRows((prev) =>
        prev.map((row) =>
          row.id === account.id
            ? { ...row, status: next, status_reason: next === 'stopped' ? reason.trim() : null }
            : row,
        ),
      )
      setDetail((prev) =>
        prev && prev.id === account.id
          ? { ...prev, status: next, status_reason: next === 'stopped' ? reason.trim() : null }
          : prev,
      )
      setReason('')
      toast.success(next === 'stopped' ? t('الحساب اتوقف') : t('الحساب رجع شغال'))
    } catch (e) {
      toast.error(t('مش قادر أغيّر حالة الحساب'))
    }
    setBusy(false)
  }

  const stoppedCount = useMemo(() => rows.filter((r) => r.status === 'stopped').length, [rows])

  return (
    <div className="mon-page">
      <section className="settings-card">
        <div className="mon-head">
          <div>
            <h2>{t('حسابات العملاء')}</h2>
            <p className="mon-sub">
              {t('كل اللي عملوا حساب على الموقع، بعدد حجوزاتهم وآخر دخول. الإيقاف بيقفل الحساب على صاحبه من غير ما يتمسح.')}
            </p>
          </div>
          <span className="mon-badge">
            {rows.length} {t('حساب')}
            {stoppedCount > 0 ? ` · ${stoppedCount} ${t('موقوف')}` : ''}
          </span>
        </div>

        <div className="admin-search acc-search">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('ابحث بالاسم أو الموبايل أو الإيميل')}
            aria-label={t('بحث في الحسابات')}
          />
          {search && (
            <button type="button" onClick={() => setSearch('')}>
              {t('مسح')}
            </button>
          )}
        </div>

        {failed ? (
          <p className="mon-note bad">
            {failed === 'not-admin' ? t('الحساب ده مش إداري') : `${t('مقدرناش نجيب الحسابات')}: ${failed}`}
          </p>
        ) : null}

        {loading ? <p className="mon-empty">{t('بيحمّل...')}</p> : null}

        {!loading && !failed && rows.length === 0 ? (
          <p className="mon-empty">
            {search ? t('مفيش حساب بالاسم ده.') : t('لسه مفيش حد عمل حساب على الموقع.')}
          </p>
        ) : null}

        {rows.length > 0 && (
          <div className="admin-table-wrap">
            <table className="admin-table acc-table">
              <thead>
                <tr>
                  <th>{t('الاسم')}</th>
                  <th>{t('الموبايل')}</th>
                  <th>{t('الإيميل')}</th>
                  <th>{t('اتسجل')}</th>
                  <th>{t('آخر دخول')}</th>
                  <th>{t('حجوزات')}</th>
                  <th>{t('الحالة')}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr
                    key={row.id}
                    className={`acc-row ${row.status === 'stopped' ? 'acc-stopped' : ''}`}
                    onClick={() => open(row)}
                  >
                    <td data-label={t('الاسم')}>
                      <button type="button" className="acc-open">
                        {row.name || t('من غير اسم')}
                      </button>
                    </td>
                    <td dir="ltr" data-label={t('الموبايل')}>{row.phone || '—'}</td>
                    <td dir="ltr" data-label={t('الإيميل')}>{row.email || '—'}</td>
                    <td data-label={t('اتسجل')}>{dateText(row.created_at, lang)}</td>
                    <td data-label={t('آخر دخول')}>{agoText(row.last_sign_in_at, t, lang)}</td>
                    <td data-label={t('حجوزات')}>{row.bookings || 0}</td>
                    <td data-label={t('الحالة')}>
                      <span className={`acc-chip ${row.status === 'stopped' ? 'stopped' : 'active'}`}>
                        {t(STATUS_LABEL[row.status] || row.status)}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {openId && (
        <section className="settings-card acc-detail">
          {!detail ? (
            <p className="mon-empty">{t('بيحمّل...')}</p>
          ) : (
            <>
              <div className="mon-head">
                <div>
                  <h2>{detail.name || t('من غير اسم')}</h2>
                  <p className="mon-sub" dir="auto">
                    {[detail.phone, detail.email].filter(Boolean).join(' · ')}
                  </p>
                </div>
                <button type="button" className="acc-close" onClick={() => setOpenId(null)}>
                  {t('إغلاق')}
                </button>
              </div>

              <dl className="acc-facts">
                <div>
                  <dt>{t('اتسجل')}</dt>
                  <dd>{dateText(detail.created_at, lang)}</dd>
                </div>
                <div>
                  <dt>{t('آخر دخول')}</dt>
                  <dd>{agoText(detail.last_sign_in_at, t, lang)}</dd>
                </div>
                <div>
                  <dt>{t('المحافظة')}</dt>
                  <dd>{detail.governorate || '—'}</dd>
                </div>
                <div>
                  <dt>{t('المنطقة')}</dt>
                  <dd>{detail.area || '—'}</dd>
                </div>
                <div>
                  <dt>{t('العنوان')}</dt>
                  <dd dir="auto">{detail.address || '—'}</dd>
                </div>
                <div>
                  <dt>{t('تليفون الطوارئ')}</dt>
                  <dd dir="ltr">{detail.emergency_phone || '—'}</dd>
                </div>
              </dl>

              {detail.status === 'stopped' ? (
                <p className="mon-note bad">
                  {t('الحساب موقوف')}
                  {detail.status_reason ? ` — ${detail.status_reason}` : ''}
                </p>
              ) : null}

              <div className="acc-status-box">
                {detail.status === 'stopped' ? (
                  <button
                    type="button"
                    className="acc-activate"
                    onClick={() => changeStatus(detail, 'active')}
                    disabled={busy}
                  >
                    {t('تفعيل الحساب')}
                  </button>
                ) : (
                  <>
                    <input
                      type="text"
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                      placeholder={t('سبب الإيقاف (مطلوب)')}
                    />
                    <button
                      type="button"
                      className="acc-stop"
                      onClick={() => changeStatus(detail, 'stopped')}
                      disabled={busy}
                    >
                      {t('إيقاف الحساب')}
                    </button>
                  </>
                )}
              </div>

              <h3 className="acc-subtitle">{t('حجوزات الحساب')}</h3>
              {detail.bookings && detail.bookings.length ? (
                <ul className="mon-list">
                  {detail.bookings.map((b) => (
                    <li key={b.id} className="mon-row">
                      <div className="mon-row-head acc-brow">
                        <span className="mon-status reviewed" dir="ltr">
                          {b.code}
                        </span>
                        <span className="mon-message" dir="auto">
                          {serviceLabel(b.service, t)}
                          {b.duration ? ` · ${b.duration}` : ''}
                        </span>
                        <span className="mon-meta">
                          <span>{b.scheduled_date || '—'}</span>
                          <span className="mon-hits">{b.status}</span>
                        </span>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mon-empty">{t('الحساب ده لسه معملش حجوزات.')}</p>
              )}
            </>
          )}
        </section>
      )}
    </div>
  )
}
