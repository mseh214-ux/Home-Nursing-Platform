import { useCallback, useEffect, useState } from 'react'
import { useLang } from '../i18n'
import { toast } from '../lib/toast'
import { useServices, getServices } from '../data/catalog'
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
  adminServiceReorder,
  adminServiceSave,
  adminServicesList,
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
  /* الخانات اللي ملهاش سعر بتتخفي، وزرار صغير بيفتحها لو حب يحط لها سعر */
  const [showEmpty, setShowEmpty] = useState(false)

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

  const hasPrice = (row) => Number(row.price) > 0
  /* خدمة لسه من غير أي سعر: بنوري خاناتها كلها عشان يحط أسعارها.
     خدمة ليها سعر: بنخفي الخانات الفاضية ونوري المسعّرة بس. */
  const servicesWithoutPrice = new Set(
    [...new Set(rows.map((row) => row.service))].filter(
      (service) => !rows.some((row) => row.service === service && hasPrice(row)),
    ),
  )
  const grouped = rows.reduce((acc, row) => {
    if (!showEmpty && !hasPrice(row) && !servicesWithoutPrice.has(row.service)) return acc
    acc[row.service] = acc[row.service] || []
    acc[row.service].push(row)
    return acc
  }, {})
  const hiddenCount = rows.filter((row) => !hasPrice(row) && !servicesWithoutPrice.has(row.service)).length

  return (
    <section className="settings-card admin-prices-card">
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

          {hiddenCount > 0 && (
            <div className="settings-inline">
              <button type="button" className="settings-link-btn" onClick={() => setShowEmpty((v) => !v)}>
                {showEmpty ? t('إخفاء الخانات الفاضية') : `${t('إظهار الخانات الفاضية')} (${hiddenCount})`}
              </button>
              <small className="settings-note">
                {t('الخانات اللي ملهاش سعر مش بتظهر، ومش بتتعرض كخيار في فورم الحجز.')}
              </small>
            </div>
          )}

          <div className="settings-prices">
            {Object.keys(grouped).length === 0 && (
              <p className="settings-note">{t('مفيش أسعار متسجلة لسه. اضغط «إظهار الخانات الفاضية» وتحط أول سعر.')}</p>
            )}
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
const EMPTY_SERVICE = { id: null, title: '', title_en: '', desc: '', desc_en: '', price: '', icon: '🩺', duration: '', soon: false, includes: [], faq: [] }

/* أيقونات شائعة ومدعومة على كل الأجهزة، وأي واحدة بتتختار بتتحفظ كنص */
const SERVICE_ICONS = ['🩺', '💉', '💊', '🩹', '🧪', '🏥', '🫀', '🩸', '🌡️', '👶', '🧓', '👨‍⚕️', '👩‍⚕️', '🕒', '🚑', '🛏️', '♥️', '💧']

export function ServicesCard() {
  const { t } = useLang()
  const ar = useAr()
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [form, setForm] = useState(null)
  const [error, setError] = useState('')

  const load = useCallback(() => {
    setLoading(true)
    return adminServicesList()
      .then((data) => setRows(Array.isArray(data) ? data : []))
      .catch(() => setRows([]))
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => { load() }, [load])

  const setField = (key) => (e) => setForm((prev) => ({ ...prev, [key]: e.target.value }))

  /* قوائم الخدمة: اللي بتشمله + أسئلة شائعة */
  const setInclude = (index, key, value) => setForm((prev) => ({
    ...prev,
    includes: prev.includes.map((row, i) => (i === index ? { ...row, [key]: value } : row)),
  }))
  const addInclude = () => setForm((prev) => ({ ...prev, includes: [...prev.includes, { ar: '', en: '' }] }))
  const removeInclude = (index) => setForm((prev) => ({ ...prev, includes: prev.includes.filter((_, i) => i !== index) }))

  const setFaq = (index, key, value) => setForm((prev) => ({
    ...prev,
    faq: prev.faq.map((row, i) => (i === index ? { ...row, [key]: value } : row)),
  }))
  const addFaq = () => setForm((prev) => ({ ...prev, faq: [...prev.faq, { q_ar: '', q_en: '', a_ar: '', a_en: '' }] }))
  const removeFaq = (index) => setForm((prev) => ({ ...prev, faq: prev.faq.filter((_, i) => i !== index) }))

  async function saveForm() {
    if (!form || busy) return
    const title = (form.title || '').trim()
    if (!title) { setError(ar ? 'اسم الخدمة مطلوب' : 'Service name is required'); return }
    if (form.price !== '' && (Number.isNaN(Number(form.price)) || Number(form.price) < 0)) {
      setError(ar ? 'السعر لازم يكون رقم صفر أو أكبر' : 'Price must be zero or more')
      return
    }
    setError('')
    setBusy(true)
    try {
      await adminServiceSave({
        id: form.id || null,
        title,
        title_en: form.title_en || '',
        desc: form.desc || '',
        desc_en: form.desc_en || '',
        icon: (form.icon || '').trim() || '🩺',
        price: form.price === '' ? null : Number(form.price),
        duration: form.duration || '',
        soon: Boolean(form.soon),
        hidden: Boolean(form.hidden),
        includes: (form.includes || []).filter((row) => (row.ar || '').trim() || (row.en || '').trim()),
        faq: (form.faq || []).filter((row) => (row.q_ar || '').trim() || (row.q_en || '').trim()),
      })
      toast.success(form.id ? t('الخدمة اتعدّلت') : t('الخدمة اتضافت'), t('ظهرت على الموقع وفورم الحجز'))
      setForm(null)
      load()
    } catch (e) {
      setError(ar ? 'مقدرناش نحفظ الخدمة' : 'Could not save the service')
    }
    setBusy(false)
  }

  async function toggleSoon(row) {
    setBusy(true)
    try {
      await adminServiceSave({
        id: row.id, title: row.title, title_en: row.title_en || '', desc: row.desc || '',
        icon: row.icon || '', price: row.price, duration: row.duration || '',
        soon: !row.soon, hidden: row.hidden,
      })
      load()
    } catch (e) {
      toast.error(t('مقدرناش نحفظ'), t('جرب تاني'))
    }
    setBusy(false)
  }

  async function toggleHidden(row) {
    setBusy(true)
    try {
      await adminServiceSave({
        id: row.id, title: row.title, title_en: row.title_en || '', desc: row.desc || '',
        icon: row.icon || '', price: row.price, duration: row.duration || '',
        soon: row.soon, hidden: !row.hidden,
      })
      toast.success(row.hidden ? t('الخدمة رجعت تظهر') : t('الخدمة اتخفت'), '')
      load()
    } catch (e) {
      toast.error(t('مقدرناش نحفظ'), t('جرب تاني'))
    }
    setBusy(false)
  }

  async function move(index, direction) {
    const next = [...rows]
    const target = index + direction
    if (target < 0 || target >= next.length) return
    const tmp = next[index]
    next[index] = next[target]
    next[target] = tmp
    setRows(next)
    try {
      await adminServiceReorder(next.map((r) => r.id))
    } catch (e) {
      toast.error(t('مقدرناش نرتب'), t('جرب تاني'))
      load()
    }
  }

  return (
    <section className="settings-card">
      <header>
        <h3>{t('حالة الخدمات')}</h3>
        <p>{t('ضيف خدمة جديدة، عدّل أي خدمة، رتّبها، أو خبّيها. اللي بتعمله هنا بيظهر على الموقع وفورم الحجز على طول.')}</p>
      </header>

      {loading ? (
        <p className="settings-note">{t('بنجيب الخدمات...')}</p>
      ) : rows.length === 0 ? (
        <div className="settings-empty">
          <p>{t('لسه مفيش خدمات. ابدأ بإضافة أول خدمة.')}</p>
          <button type="button" className="settings-secondary" onClick={() => setForm({ ...EMPTY_SERVICE })}>
            {t('خدمة جديدة')}
          </button>
        </div>
      ) : (
        <>
          <ul className="settings-services">
            {rows.map((row, index) => (
              <li key={row.id} className={row.hidden ? 'is-hidden' : ''}>
                <div>
                  <strong>{row.icon} {t(row.title)}</strong>
                  <small>
                    {row.hidden
                      ? t('مخفية — مش ظاهرة على الموقع')
                      : row.soon
                        ? t('قريبًا — مش متاحة للحجز')
                        : t('متاحة للحجز')}
                    {row.price !== null && row.price !== undefined ? ` · ${row.price} ${t('ج.م')}` : ''}
                  </small>
                </div>
                <div className="settings-service-actions">
                  <button type="button" className="settings-icon-btn" onClick={() => move(index, -1)} disabled={index === 0 || busy} aria-label={t('لأعلى')}>↑</button>
                  <button type="button" className="settings-icon-btn" onClick={() => move(index, 1)} disabled={index === rows.length - 1 || busy} aria-label={t('لأسفل')}>↓</button>
                  <button type="button" className="settings-service-toggle" onClick={() => setForm({
                    id: row.id, title: row.title, title_en: row.title_en || '', desc: row.desc || '',
                    desc_en: row.desc_en || '',
                    icon: row.icon || '', price: row.price === null || row.price === undefined ? '' : String(row.price),
                    duration: row.duration || '', soon: row.soon, hidden: row.hidden,
                    includes: Array.isArray(row.includes) ? row.includes.map((x) => ({ ar: x.ar || '', en: x.en || '' })) : [],
                    faq: Array.isArray(row.faq)
                      ? row.faq.map((x) => ({ q_ar: x.q_ar || '', q_en: x.q_en || '', a_ar: x.a_ar || '', a_en: x.a_en || '' }))
                      : [],
                  })}>
                    {t('تعديل')}
                  </button>
                  <button
                    type="button"
                    className={row.soon ? 'settings-service-toggle is-soon' : 'settings-service-toggle'}
                    onClick={() => toggleSoon(row)}
                    disabled={busy || row.hidden}
                  >
                    {row.soon ? t('خلّيها متاحة') : t('خلّيها قريبًا')}
                  </button>
                  <button type="button" className="settings-service-toggle" onClick={() => toggleHidden(row)} disabled={busy}>
                    {row.hidden ? t('إظهار') : t('إخفاء')}
                  </button>
                </div>
              </li>
            ))}
          </ul>

          <div className="settings-inline">
            <button type="button" className="settings-secondary" onClick={() => setForm({ ...EMPTY_SERVICE })}>
              {t('خدمة جديدة')}
            </button>
            <small className="settings-note">
              {ar
                ? 'أي خدمة بتضيفها بتنزل على الموقع وصفحة الخدمات وفورم الحجز، و«قريبًا» بيمنع الحجز زي الخدمات القديمة.'
                : 'Any service you add shows on the site, the services page and the booking form. “Soon” blocks booking exactly like the existing ones.'}
            </small>
          </div>
        </>
      )}

      {form && (
        <div className="settings-service-form">
          <h4>{form.id ? t('تعديل خدمة') : t('خدمة جديدة')}</h4>
          <label>
            <span>{t('اسم الخدمة')} *</span>
            <input type="text" value={form.title} onChange={setField('title')} placeholder={t('مثال: تركيب أنبوبة تغذية')} />
          </label>
          <label>
            <span>{t('الاسم بالإنجليزي')}</span>
            <input type="text" dir="ltr" value={form.title_en} onChange={setField('title_en')} />
          </label>
          <label>
            <span>{t('وصف قصير')}</span>
            <textarea rows="2" value={form.desc} onChange={setField('desc')} />
          </label>
          <label>
            <span>{t('الوصف بالإنجليزي')}</span>
            <textarea rows="2" dir="ltr" value={form.desc_en} onChange={setField('desc_en')} />
          </label>

          <div className="settings-list-block">
            <span className="settings-list-title">{t('اللي بتشمله الخدمة')}</span>
            {(form.includes || []).map((row, index) => (
              <div className="settings-list-row" key={`inc-${index}`}>
                <input type="text" value={row.ar} placeholder={t('بالعربي')} onChange={(e) => setInclude(index, 'ar', e.target.value)} />
                <input type="text" dir="ltr" value={row.en} placeholder={t('بالإنجليزي')} onChange={(e) => setInclude(index, 'en', e.target.value)} />
                <button type="button" className="settings-icon-btn" onClick={() => removeInclude(index)} aria-label={t('مسح')}>✕</button>
              </div>
            ))}
            <button type="button" className="settings-link-btn" onClick={addInclude}>+ {t('إضافة بند')}</button>
          </div>

          <div className="settings-list-block">
            <span className="settings-list-title">{t('أسئلة شائعة')}</span>
            {(form.faq || []).map((row, index) => (
              <div className="settings-list-row settings-list-row--faq" key={`faq-${index}`}>
                <input type="text" value={row.q_ar} placeholder={t('السؤال بالعربي')} onChange={(e) => setFaq(index, 'q_ar', e.target.value)} />
                <input type="text" dir="ltr" value={row.q_en} placeholder={t('السؤال بالإنجليزي')} onChange={(e) => setFaq(index, 'q_en', e.target.value)} />
                <input type="text" value={row.a_ar} placeholder={t('الإجابة بالعربي')} onChange={(e) => setFaq(index, 'a_ar', e.target.value)} />
                <input type="text" dir="ltr" value={row.a_en} placeholder={t('الإجابة بالإنجليزي')} onChange={(e) => setFaq(index, 'a_en', e.target.value)} />
                <button type="button" className="settings-icon-btn" onClick={() => removeFaq(index)} aria-label={t('مسح')}>✕</button>
              </div>
            ))}
            <button type="button" className="settings-link-btn" onClick={addFaq}>+ {t('إضافة سؤال')}</button>
          </div>
          <div className="settings-icon-picker">
            {SERVICE_ICONS.map((emoji) => (
              <button
                type="button"
                key={emoji}
                className={form.icon === emoji ? 'active' : ''}
                onClick={() => setForm((prev) => ({ ...prev, icon: emoji }))}
                aria-label={emoji}
              >
                {emoji}
              </button>
            ))}
          </div>
          <div className="settings-service-form-row">
            <label>
              <span>{t('الأيقونة')}</span>
              <input type="text" value={form.icon} onChange={setField('icon')} maxLength="4" placeholder="🩺" />
            </label>
            <label>
              <span>{t('المدة')}</span>
              <input type="text" value={form.duration} onChange={setField('duration')} placeholder={t('زيارة ساعة')} />
            </label>
          </div>
          <p className="settings-note">
            {t('السعر مش من هنا: بيتحدد في قسم «الأسعار» فوق، وبيظهر على الموقع وعلى فورم الحجز فورًا.')}
          </p>
          <label className="settings-check">
            <input type="checkbox" checked={form.soon} onChange={(e) => setForm((prev) => ({ ...prev, soon: e.target.checked }))} />
            <span>{t('قريبًا (مش متاحة للحجز)')}</span>
          </label>
          {error && <p className="settings-error">{error}</p>}
          <div className="settings-inline">
            <button type="button" className="settings-secondary" onClick={saveForm} disabled={busy}>
              {busy ? t('بنحفظ...') : t('حفظ الخدمة')}
            </button>
            <button type="button" className="settings-link-btn" onClick={() => { setForm(null); setError('') }}>
              {t('إلغاء')}
            </button>
          </div>
        </div>
      )}
    </section>
  )
}

/* ------------------------------------------------------------ مواعيد لكل يوم */
export function HoursCard() {
  const { t } = useLang()
  const ar = useAr()
  const [open, setOpen] = useState('00:00')
  const [close, setClose] = useState('23:59')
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
        setOpen(data?.open || '00:00')
        setClose(data?.close || '23:59')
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
