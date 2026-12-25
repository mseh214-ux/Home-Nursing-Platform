import { useCallback, useEffect, useMemo, useState } from 'react'
import { useLang } from '../i18n'
import { toast } from '../lib/toast'
import { adminErrorsClear, adminErrorsGet, adminErrorSetStatus, adminHealth } from '../lib/monitoring'
import { APP_VERSION, BUILD_TIME } from '../lib/version'
import Select from './Select'

/* مراقبة النظام: الأخطاء اللي بتحصل للناس على الموقع متجمعة في مكان واحد،
   ومعاها قراءة سريعة لصحة الموقع: هل الصفحة شغالة، هل قاعدة البيانات بترد،
   وآخر حجز وتقييم وشكوى وصلوا إمتى. */

const KIND_LABELS = {
  error: 'خطأ في الصفحة',
  promise: 'وعد فاشل',
  api: 'طلب سيرفر فاشل',
  network: 'الشبكة وقعت',
}

const STATUS_LABELS = {
  new: 'جديد',
  reviewed: 'تمت المراجعة',
  ignored: 'متجاهل',
}

const PERIODS = [
  { value: 0, label: 'كل الوقت' },
  { value: 24, label: 'آخر ٢٤ ساعة' },
  { value: 168, label: 'آخر ٧ أيام' },
]

function when(iso, t, lang) {
  if (!iso) return t('مفيش')
  const time = new Date(iso).getTime()
  if (!Number.isFinite(time)) return t('مفيش')
  const ago = (n, ar, en) => (lang === 'ar' ? `من ${n} ${ar}` : `${n} ${en} ago`)
  const mins = Math.round((Date.now() - time) / 60000)
  if (mins < 1) return t('دلوقتي')
  if (mins < 60) return ago(mins, 'دقيقة', 'min')
  const hours = Math.round(mins / 60)
  if (hours < 24) return ago(hours, 'ساعة', 'h')
  const days = Math.round(hours / 24)
  if (days < 30) return ago(days, 'يوم', 'd')
  return new Date(iso).toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

export default function AdminMonitoring() {
  const { t, lang } = useLang()
  const [rows, setRows] = useState([])
  const [counts, setCounts] = useState({})
  const [routes, setRoutes] = useState([])
  const [kinds, setKinds] = useState([])
  const [health, setHealth] = useState(null)
  const [healthError, setHealthError] = useState('')
  const [loading, setLoading] = useState(true)
  const [failed, setFailed] = useState('')
  const [openId, setOpenId] = useState(null)
  const [busy, setBusy] = useState(false)
  const [confirmClear, setConfirmClear] = useState(false)

  const [filters, setFilters] = useState({ route: '', kind: '', status: '', hours: 0 })

  const load = useCallback(async () => {
    setLoading(true)
    setFailed('')
    try {
      const data = await adminErrorsGet(filters)
      setRows(Array.isArray(data.rows) ? data.rows : [])
      setCounts(data.counts || {})
      setRoutes(Array.isArray(data.routes) ? data.routes : [])
      setKinds(Array.isArray(data.kinds) ? data.kinds : [])
    } catch (e) {
      setFailed(String(e.message || ''))
    }
    setLoading(false)
  }, [filters])

  const loadHealth = useCallback(async () => {
    try {
      setHealth(await adminHealth())
      setHealthError('')
    } catch (e) {
      setHealth(null)
      setHealthError(String(e.message || ''))
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  useEffect(() => {
    loadHealth()
  }, [loadHealth])

  useEffect(() => {
    if (!confirmClear) return
    const timer = window.setTimeout(() => setConfirmClear(false), 5000)
    return () => window.clearTimeout(timer)
  }, [confirmClear])

  const patch = (key, value) => setFilters((prev) => ({ ...prev, [key]: value }))

  async function setStatus(id, status) {
    if (busy) return
    setBusy(true)
    try {
      await adminErrorSetStatus(id, status)
      setRows((prev) => prev.map((row) => (row.id === id ? { ...row, status } : row)))
      setCounts((prev) => {
        const next = { ...prev }
        const row = rows.find((item) => item.id === id)
        if (row && row.status !== status) {
          next[row.status] = Math.max(0, (next[row.status] || 0) - 1)
          next[status] = (next[status] || 0) + 1
        }
        return next
      })
      toast.success(
        status === 'ignored' ? t('اتشال من القايمة') : t('اتعلّم إنه اتراجع'),
        t('الخطأ'),
      )
    } catch (e) {
      toast.error(t('مقدرناش نحدّث الخطأ'), t('جرب تاني'))
    }
    setBusy(false)
  }

  async function clearAll() {
    if (!confirmClear) {
      setConfirmClear(true)
      return
    }
    setBusy(true)
    try {
      const result = await adminErrorsClear()
      toast.success(`${t('اتمسح')} ${result?.deleted ?? 0} ${t('خطأ')}`, t('مراقبة النظام'))
      setConfirmClear(false)
      setOpenId(null)
      await load()
      await loadHealth()
    } catch (e) {
      toast.error(t('مقدرناش نمسح الأخطاء'), t('جرب تاني'))
    }
    setBusy(false)
  }

  const openRows = useMemo(() => rows.filter((row) => row.status !== 'ignored'), [rows])
  const online = typeof navigator === 'undefined' ? true : navigator.onLine !== false

  const bookingWhen = health?.bookings?.last_at
  const reviewWhen = health?.reviews?.last_at
  const complaintWhen = health?.complaints?.last_at

  return (
    <div className="mon-page">
      {/* ------------------------------------------------------- صحة الموقع */}
      <section className="settings-card">
        <header>
          <h3>{t('صحة الموقع')}</h3>
          <p>{t('الحالة دي بتتقري من المتصفح ومن قاعدة البيانات نفسها كل ما تفتح الصفحة.')}</p>
        </header>

        <div className="mon-health">
          <div className="mon-stat">
            <span className={`mon-dot ${online ? 'ok' : 'bad'}`} aria-hidden="true" />
            <strong>{online ? t('شغال') : t('الشبكة وقعت')}</strong>
            <small>{t('الموقع من المتصفح')}</small>
          </div>

          <div className="mon-stat">
            <span className={`mon-dot ${health ? 'ok' : 'bad'}`} aria-hidden="true" />
            <strong>{health ? t('بتستجيب') : t('مش بترد')}</strong>
            <small>
              {t('قاعدة البيانات')}
              {health?.latency_ms ? ` · ${health.latency_ms}ms` : ''}
            </small>
          </div>

          <div className="mon-stat">
            <span className="mon-dot info" aria-hidden="true" />
            <strong>{APP_VERSION}</strong>
            <small>
              {t('النسخة الشغالة')}
              {BUILD_TIME ? ` · ${new Date(BUILD_TIME).toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-GB', { day: 'numeric', month: 'short' })}` : ''}
            </small>
          </div>

          <div className="mon-stat">
            <span className={`mon-dot ${(counts.new || 0) > 0 ? 'warn' : 'ok'}`} aria-hidden="true" />
            <strong>{counts.new || 0}</strong>
            <small>{t('محتاجة مراجعة')}</small>
          </div>
        </div>

        {healthError ? (
          <p className="mon-note bad">{t('مقدرناش نقرا صحة الموقع')}: {healthError}</p>
        ) : null}

        <div className="mon-last">
          <div>
            <span>{t('آخر حجز')}</span>
            <strong>{when(bookingWhen, t, lang)}</strong>
          </div>
          <div>
            <span>{t('آخر تقييم')}</span>
            <strong>{when(reviewWhen, t, lang)}</strong>
          </div>
          <div>
            <span>{t('آخر شكوى')}</span>
            <strong>{when(complaintWhen, t, lang)}</strong>
          </div>
          <div>
            <span>{t('آخر خطأ')}</span>
            <strong>{when(health?.errors?.last_at, t, lang)}</strong>
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------- الفلاتر */}
      <section className="settings-card">
        <header>
          <h3>{t('الأخطاء')}</h3>
          <p>
            {t('نفس الخطأ بيتجمع في صف واحد بعدّاد، والأحدث فوق.')}
            {counts.total ? ` · ${counts.total} ${t('صف')}` : ''}
          </p>
        </header>

        <div className="mon-filters">
          <label>
            <span>{t('الصفحة')}</span>
            <Select
              value={filters.route}
              onChange={(next) => patch('route', next)}
              ariaLabel={t('الصفحة')}
              options={[
                { value: '', label: t('كل الصفحات') },
                ...routes.map((route) => ({ value: route, label: route })),
              ]}
            />
          </label>

          <label>
            <span>{t('النوع')}</span>
            <Select
              value={filters.kind}
              onChange={(next) => patch('kind', next)}
              ariaLabel={t('النوع')}
              options={[
                { value: '', label: t('كل الأنواع') },
                ...kinds.map((kind) => ({ value: kind, label: t(KIND_LABELS[kind] || kind) })),
              ]}
            />
          </label>

          <label>
            <span>{t('الحالة')}</span>
            <Select
              value={filters.status}
              onChange={(next) => patch('status', next)}
              ariaLabel={t('الحالة')}
              options={[
                { value: '', label: t('كل الحالات') },
                ...Object.keys(STATUS_LABELS).map((status) => ({
                  value: status,
                  label: t(STATUS_LABELS[status]),
                })),
              ]}
            />
          </label>

          <label>
            <span>{t('المدة')}</span>
            <Select
              value={filters.hours}
              onChange={(next) => patch('hours', Number(next))}
              ariaLabel={t('المدة')}
              options={PERIODS.map((period) => ({ value: period.value, label: t(period.label) }))}
            />
          </label>
        </div>

        <div className="mon-actions">
          <button type="button" className="settings-secondary" onClick={load} disabled={loading}>
            {loading ? t('بنجيب...') : t('تحديث')}
          </button>
          <button
            type="button"
            className={`mon-clear ${confirmClear ? 'armed' : ''}`}
            onClick={clearAll}
            disabled={busy || !counts.total}
          >
            {confirmClear ? t('متأكد؟ امسح الكل') : t('مسح كل الأخطاء')}
          </button>
        </div>

        {failed ? (
          <p className="mon-note bad">
            {failed === 'not-admin' ? t('الحساب ده مش إداري') : `${t('مقدرناش نجيب الأخطاء')}: ${failed}`}
          </p>
        ) : null}

        {!failed && !loading && rows.length === 0 ? (
          <p className="mon-empty">{t('مفيش أخطاء مسجلة. ده خبر حلو.')}</p>
        ) : null}

        <ul className="mon-list">
          {rows.map((row) => {
            const open = openId === row.id
            return (
              <li key={row.id} className={`mon-row ${row.status}`}>
                <button
                  type="button"
                  className="mon-row-head"
                  onClick={() => setOpenId(open ? null : row.id)}
                  aria-expanded={open}
                >
                  <span className={`mon-kind ${row.kind}`}>{t(KIND_LABELS[row.kind] || row.kind)}</span>
                  <span className="mon-message" dir="auto">{row.message}</span>
                  <span className="mon-meta">
                    <b className="mon-hits">×{row.hits}</b>
                    <span>{when(row.last_seen, t, lang)}</span>
                  </span>
                  <span className={`mon-status ${row.status}`}>{t(STATUS_LABELS[row.status] || row.status)}</span>
                </button>

                {open ? (
                  <div className="mon-detail">
                    <dl>
                      <div>
                        <dt>{t('الصفحة')}</dt>
                        <dd dir="ltr">{row.route || '/'}</dd>
                      </div>
                      <div>
                        <dt>{t('أول مرة')}</dt>
                        <dd>{when(row.first_seen, t, lang)}</dd>
                      </div>
                      <div>
                        <dt>{t('آخر مرة')}</dt>
                        <dd>{when(row.last_seen, t, lang)}</dd>
                      </div>
                      <div>
                        <dt>{t('عدد المرات')}</dt>
                        <dd>{row.hits}</dd>
                      </div>
                    </dl>

                    {row.stack ? (
                      <pre className="mon-stack" dir="ltr">{row.stack}</pre>
                    ) : null}

                    {row.browser ? (
                      <p className="mon-browser" dir="ltr">{row.browser}</p>
                    ) : null}

                    <div className="mon-row-actions">
                      {row.status !== 'reviewed' ? (
                        <button type="button" onClick={() => setStatus(row.id, 'reviewed')} disabled={busy}>
                          {t('تمت المراجعة')}
                        </button>
                      ) : null}
                      {row.status !== 'ignored' ? (
                        <button type="button" onClick={() => setStatus(row.id, 'ignored')} disabled={busy}>
                          {t('تجاهل')}
                        </button>
                      ) : (
                        <button type="button" onClick={() => setStatus(row.id, 'new')} disabled={busy}>
                          {t('رجّعه للقايمة')}
                        </button>
                      )}
                    </div>
                  </div>
                ) : null}
              </li>
            )
          })}
        </ul>

        {rows.length > 0 && openRows.length === 0 ? (
          <p className="mon-note">{t('كل الأخطاء متجاهلة حاليًا.')}</p>
        ) : null}
      </section>
    </div>
  )
}
