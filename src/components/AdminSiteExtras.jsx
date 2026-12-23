import { useCallback, useEffect, useState } from 'react'
import { useLang } from '../i18n'
import { toast } from '../lib/toast'
import { services } from '../data/services'
import {
  DAY_NAMES_AR,
  DAY_NAMES_EN,
  adminBookingHoursGet,
  adminBookingHoursSave,
  adminDiscountDelete,
  adminDiscountSave,
  adminDiscountsGet,
  adminPricesGet,
  adminPricesSave,
  adminServicesStatusGet,
  adminServicesStatusSave,
} from '../lib/siteSettings'

/* كروت إعدادات الموقع الإضافية: الأسعار، حالة الخدمات، مواعيد كل يوم، وأكواد
   الخصم. كل كارت بيقرا ويكتب بنفسه عشان يفضل مستقل عن فورم الإعدادات العام. */

function useAr() {
  const { lang } = useLang()
  return lang !== 'en'
}

/* ------------------------------------------------------------ الأسعار */
export function PricesCard() {
  const { t } = useLang()
  const ar = useAr()
  const [rows, setRows] = useState([])
  const [fee, setFee] = useState(50)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const data = await adminPricesGet()
      setRows(Array.isArray(data?.rows) ? data.rows : [])
      setFee(Number(data?.urgent_fee_pct ?? 50))
    } catch (e) {
      toast.error(t('مقدرناش نجيب الأسعار'), t('جرب تحدّث الصفحة'))
    }
    setLoading(false)
  }, [t])

  useEffect(() => {
    load()
  }, [load])

  const change = (service, duration, value) => {
    setRows((prev) =>
      prev.map((row) =>
        row.service === service && row.duration === duration
          ? { ...row, price: value === '' ? '' : Number(value) }
          : row,
      ),
    )
  }

  async function save() {
    if (saving) return
    setSaving(true)
    try {
      const data = await adminPricesSave({
        urgent_fee_pct: Number(fee) || 0,
        rows: rows.map((row) => ({
          service: row.service,
          duration: row.duration,
          price: Number(row.price) || 0,
        })),
      })
      setRows(Array.isArray(data?.rows) ? data.rows : rows)
      setFee(Number(data?.urgent_fee_pct ?? fee))
      toast.success(t('تم حفظ الأسعار'), t('الحجوزات الجديدة هتتحسب بالسعر الجديد'))
    } catch (e) {
      toast.error(t('مقدرناش نحفظ الأسعار'), t('اتأكد إن كل الأسعار أرقام صحيحة'))
    }
    setSaving(false)
  }

  const grouped = rows.reduce((acc, row) => {
    acc[row.service] = acc[row.service] || []
    acc[row.service].push(row)
    return acc
  }, {})

  return (
    <section className="settings-card">
      <header>
        <h3>{t('الأسعار')}</h3>
        <p>{t('سعر كل خدمة حسب المدة، ونسبة رسوم الطلب الطارئ. الأرقام دي هي اللي بتتحسب على الحجز وبتظهر في تصدير الإكسل.')}</p>
      </header>

      {loading ? (
        <p className="settings-note">{t('بنجيب الأسعار...')}</p>
      ) : (
        <>
          <div className="settings-grid">
            <label className="settings-field">
              <span>{t('رسوم الطلب الطارئ')}</span>
              <div className="settings-number">
                <input
                  type="number"
                  min="0"
                  max="200"
                  value={fee}
                  onChange={(e) => setFee(e.target.value)}
                />
                <b>%</b>
              </div>
              <small>{t('بتتضاف على سعر الخدمة لما العميل يختار «طارئ الآن».')}</small>
            </label>
          </div>

          <div className="settings-prices">
            {Object.keys(grouped).map((service) => (
              <div className="settings-price-group" key={service}>
                <strong>{t(service)}</strong>
                <div className="settings-price-rows">
                  {grouped[service].map((row) => (
                    <label key={`${row.service}-${row.duration}`}>
                      <span>{t(row.duration)}</span>
                      <div className="settings-number">
                        <input
                          type="number"
                          min="0"
                          value={row.price}
                          onChange={(e) => change(row.service, row.duration, e.target.value)}
                        />
                        <b>{t('ج.م')}</b>
                      </div>
                    </label>
                  ))}
                </div>
              </div>
            ))}
          </div>

          <div className="settings-inline">
            <button type="button" className="settings-secondary" onClick={save} disabled={saving}>
              {saving ? t('بنحفظ...') : t('حفظ الأسعار')}
            </button>
            <small className="settings-note">
              {ar
                ? 'الحجز الجديد بياخد السعر من هنا، والتصدير بيقرا نفس الأرقام.'
                : 'New bookings take their price from here, and the export reads the same numbers.'}
            </small>
          </div>
        </>
      )}
    </section>
  )
}

/* ------------------------------------------------------------ حالة الخدمات */
export function ServicesCard() {
  const { t } = useLang()
  const [soon, setSoon] = useState([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    let alive = true
    adminServicesStatusGet()
      .then((data) => {
        if (alive) setSoon(Array.isArray(data?.soon) ? data.soon : [])
      })
      .catch(() => {})
      .finally(() => alive && setLoading(false))
    return () => {
      alive = false
    }
  }, [])

  const toggle = (slug) => {
    setSoon((prev) => (prev.includes(slug) ? prev.filter((s) => s !== slug) : [...prev, slug]))
  }

  async function save() {
    if (saving) return
    setSaving(true)
    try {
      const data = await adminServicesStatusSave(soon)
      setSoon(Array.isArray(data?.soon) ? data.soon : soon)
      toast.success(t('تم حفظ حالة الخدمات'), t('الموقع اتحدّث على طول'))
    } catch (e) {
      toast.error(t('مقدرناش نحفظ'), t('جرب تاني'))
    }
    setSaving(false)
  }

  return (
    <section className="settings-card">
      <header>
        <h3>{t('حالة الخدمات')}</h3>
        <p>{t('كل خدمة متاحة للحجز ولا «قريبًا». اللي بيحدد ده هنا، مش الكود، وبيتطبق على صفحة الخدمات وفورم الحجز وردود الدعم.')}</p>
      </header>

      {loading ? (
        <p className="settings-note">{t('بنجيب الخدمات...')}</p>
      ) : (
        <>
          <ul className="settings-services">
            {services.map((service) => {
              const isSoon = soon.includes(service.slug)
              return (
                <li key={service.slug}>
                  <div>
                    <strong>{service.icon} {t(service.title)}</strong>
                    <small>{isSoon ? t('قريبًا — مش متاحة للحجز') : t('متاحة للحجز')}</small>
                  </div>
                  <button
                    type="button"
                    className={isSoon ? 'settings-service-toggle is-soon' : 'settings-service-toggle'}
                    onClick={() => toggle(service.slug)}
                  >
                    {isSoon ? t('خلّيها متاحة') : t('خلّيها قريبًا')}
                  </button>
                </li>
              )
            })}
          </ul>

          <div className="settings-inline">
            <button type="button" className="settings-secondary" onClick={save} disabled={saving}>
              {saving ? t('بنحفظ...') : t('حفظ حالة الخدمات')}
            </button>
          </div>
        </>
      )}
    </section>
  )
}

/* ------------------------------------------------------------ مواعيد لكل يوم */
export function HoursCard() {
  const { t } = useLang()
  const ar = useAr()
  const [open, setOpen] = useState('09:00')
  const [close, setClose] = useState('22:00')
  const [byDay, setByDay] = useState(null)
  const [same, setSame] = useState(true)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const dayNames = ar ? DAY_NAMES_AR : DAY_NAMES_EN

  useEffect(() => {
    let alive = true
    adminBookingHoursGet()
      .then((data) => {
        if (!alive) return
        setOpen(data?.open || '09:00')
        setClose(data?.close || '22:00')
        setByDay(data?.by_day || null)
        setSame(!data?.by_day)
      })
      .catch(() => {})
      .finally(() => alive && setLoading(false))
    return () => {
      alive = false
    }
  }, [])

  const windowFor = (day) => {
    const row = byDay && byDay[String(day)]
    return Array.isArray(row) ? [row[0] || open, row[1] || close] : [open, close]
  }

  const setWindow = (day, index, value) => {
    setByDay((prev) => {
      const next = { ...(prev || {}) }
      const current = Array.isArray(next[String(day)]) ? [...next[String(day)]] : [open, close]
      current[index] = value
      next[String(day)] = current
      return next
    })
  }

  async function save() {
    if (saving) return
    setSaving(true)
    try {
      const payload = { same_for_all: same }
      if (!same) {
        const map = {}
        for (let day = 0; day <= 6; day += 1) {
          const [o, c] = windowFor(day)
          map[String(day)] = [o, c]
        }
        payload.by_day = map
      }
      const data = await adminBookingHoursSave(payload)
      setByDay(data?.by_day || null)
      setSame(!data?.by_day)
      setOpen(data?.open || open)
      setClose(data?.close || close)
      toast.success(t('تم حفظ المواعيد'), t('فورم الحجز هيستخدم المواعيد دي'))
    } catch (e) {
      toast.error(t('مقدرناش نحفظ المواعيد'), t('اتأكد إن وقت الفتح قبل وقت القفل في كل يوم'))
    }
    setSaving(false)
  }

  return (
    <section className="settings-card">
      <header>
        <h3>{t('مواعيد مختلفة لكل يوم')}</h3>
        <p>{t('لو كل الأيام بنفس المواعيد سيبها زي ما هي. لو يوم مختلف (مثلًا الجمعة نص يوم)، اقفل الخيار وحدد لكل يوم.')}</p>
      </header>

      {loading ? (
        <p className="settings-note">{t('بنجيب المواعيد...')}</p>
      ) : (
        <>
          <label className="settings-toggle">
            <span className="settings-toggle-text">
              <strong>{t('نفس المواعيد لكل الأيام')}</strong>
              <small>
                {same
                  ? `${t('من')} ${open} ${t('لـ')} ${close}`
                  : t('كل يوم بمواعيده')}
              </small>
            </span>
            <input type="checkbox" checked={same} onChange={(e) => setSame(e.target.checked)} />
            <span className="settings-switch" aria-hidden="true" />
          </label>

          {!same && (
            <div className="settings-hours">
              {dayNames.map((name, day) => {
                const [o, c] = windowFor(day)
                return (
                  <div className="settings-hours-row" key={name}>
                    <span>{name}</span>
                    <input type="time" value={o} onChange={(e) => setWindow(day, 0, e.target.value)} />
                    <b>←</b>
                    <input type="time" value={c} onChange={(e) => setWindow(day, 1, e.target.value)} />
                  </div>
                )
              })}
            </div>
          )}

          <div className="settings-inline">
            <button type="button" className="settings-secondary" onClick={save} disabled={saving}>
              {saving ? t('بنحفظ...') : t('حفظ المواعيد')}
            </button>
          </div>
        </>
      )}
    </section>
  )
}

/* ------------------------------------------------------------ أكواد الخصم */
const EMPTY_CODE = { code: '', kind: 'percent', value: '', expires_at: '', max_uses: '' }

export function DiscountsCard() {
  const { t } = useLang()
  const ar = useAr()
  const [rows, setRows] = useState([])
  const [form, setForm] = useState(EMPTY_CODE)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const data = await adminDiscountsGet()
      setRows(Array.isArray(data) ? data : [])
    } catch (e) {
      toast.error(t('مقدرناش نجيب الأكواد'), t('جرب تاني'))
    }
    setLoading(false)
  }, [t])

  useEffect(() => {
    load()
  }, [load])

  async function create(e) {
    e.preventDefault()
    if (busy) return
    setBusy(true)
    try {
      const data = await adminDiscountSave({
        code: form.code,
        kind: form.kind,
        value: Number(form.value) || 0,
        expires_at: form.expires_at ? `${form.expires_at}T23:59:00` : '',
        max_uses: form.max_uses === '' ? '' : Number(form.max_uses),
        active: true,
      })
      setRows(Array.isArray(data) ? data : rows)
      setForm(EMPTY_CODE)
      toast.success(t('تم إنشاء الكود'), t('العميل يقدر يستخدمه في الحجز'))
    } catch (err) {
      const message = String(err.message || '')
      if (message.includes('code-exists')) {
        toast.error(t('الكود موجود بالفعل'), t('اختار كود تاني'))
      } else if (message.includes('bad-code')) {
        toast.error(t('الكود مش صحيح'), t('حروف إنجليزي وأرقام، من ٢ لـ ٢٤ حرف'))
      } else if (message.includes('bad-value')) {
        toast.error(t('القيمة مش صحيحة'), t('النسبة من ١ لـ ١٠٠، والمبلغ أكبر من صفر'))
      } else {
        toast.error(t('مقدرناش ننشئ الكود'), t('جرب تاني'))
      }
    }
    setBusy(false)
  }

  async function toggleActive(row) {
    setBusy(true)
    try {
      const data = await adminDiscountSave({
        id: row.id,
        code: row.code,
        kind: row.kind,
        value: row.value,
        expires_at: row.expires_at ? String(row.expires_at).slice(0, 10) : '',
        max_uses: row.max_uses === null || row.max_uses === undefined ? '' : row.max_uses,
        active: !row.active,
      })
      setRows(Array.isArray(data) ? data : rows)
    } catch (e) {
      toast.error(t('مقدرناش نغيّر الكود'), t('جرب تاني'))
    }
    setBusy(false)
  }

  async function remove(row) {
    if (!window.confirm(ar ? `تحذف الكود ${row.code}؟` : `Delete the code ${row.code}?`)) return
    setBusy(true)
    try {
      const data = await adminDiscountDelete(row.id)
      setRows(Array.isArray(data) ? data : [])
    } catch (e) {
      toast.error(t('مقدرناش نحذف الكود'), t('جرب تاني'))
    }
    setBusy(false)
  }

  return (
    <section className="settings-card">
      <header>
        <h3>{t('أكواد الخصم')}</h3>
        <p>{t('كود بنسبة أو بمبلغ ثابت، بمدة صلاحية وعدد استخدامات. الخصم بيتحسب على سعر الحجز وبيظهر في الإكسل.')}</p>
      </header>

      <form className="settings-discount-form" onSubmit={create}>
        <label className="settings-field">
          <span>{t('الكود')}</span>
          <input
            dir="ltr"
            value={form.code}
            placeholder="EID25"
            onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
          />
        </label>

        <label className="settings-field">
          <span>{t('النوع')}</span>
          <select
            value={form.kind}
            onChange={(e) => setForm({ ...form, kind: e.target.value })}
          >
            <option value="percent">{t('نسبة %')}</option>
            <option value="amount">{t('مبلغ ثابت')}</option>
          </select>
        </label>

        <label className="settings-field">
          <span>{form.kind === 'percent' ? t('النسبة') : t('المبلغ')}</span>
          <input
            type="number"
            min="1"
            value={form.value}
            onChange={(e) => setForm({ ...form, value: e.target.value })}
          />
        </label>

        <label className="settings-field">
          <span>{t('ينتهي في')}</span>
          <input
            type="date"
            value={form.expires_at}
            onChange={(e) => setForm({ ...form, expires_at: e.target.value })}
          />
        </label>

        <label className="settings-field">
          <span>{t('أقصى استخدامات')}</span>
          <input
            type="number"
            min="1"
            value={form.max_uses}
            placeholder={t('بدون حد')}
            onChange={(e) => setForm({ ...form, max_uses: e.target.value })}
          />
        </label>

        <button type="submit" className="settings-secondary" disabled={busy || !form.code || !form.value}>
          {t('إنشاء الكود')}
        </button>
      </form>

      {loading ? (
        <p className="settings-note">{t('بنجيب الأكواد...')}</p>
      ) : rows.length === 0 ? (
        <p className="settings-note">{t('مفيش أكواد لسه.')}</p>
      ) : (
        <ul className="settings-codes">
          {rows.map((row) => (
            <li key={row.id} className={row.active ? '' : 'is-off'}>
              <div>
                <strong dir="ltr">{row.code}</strong>
                <small>
                  {row.kind === 'percent'
                    ? `${row.value}%`
                    : `${row.value} ${t('ج.م')}`}
                  {' · '}
                  {t('استُخدم')} {row.uses}
                  {row.max_uses ? `/${row.max_uses}` : ''}
                  {row.expires_at ? ` · ${t('ينتهي')} ${String(row.expires_at).slice(0, 10)}` : ''}
                </small>
              </div>
              <div className="settings-code-actions">
                <button type="button" onClick={() => toggleActive(row)} disabled={busy}>
                  {row.active ? t('إيقاف') : t('تشغيل')}
                </button>
                <button type="button" className="is-danger" onClick={() => remove(row)} disabled={busy}>
                  {t('حذف')}
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
