import { useMemo, useState } from 'react'
import { useLang } from '../i18n'
import { useServices, getServices } from '../data/catalog'
import { useSiteConfig } from '../lib/siteSettings'
import { createAdminBooking } from '../lib/bookings'
import { confirmLink } from '../lib/whatsapp'
import { toast } from '../lib/toast'
import { useScrollLock } from '../lib/scrollLock'

/* حجز جديد من اللوحة: العميل بيتصل، فالأدمن بيسجّل الحجز في ثواني.
   الحجز بيمشي على قواعد الموقع (أيام العمل، الساعات، العدد، أقل مدة قبل
   الموعد). لو الميعاد بره القواعد، اللوحة بتقول السبب بوضوح ومبتسمحش
   بالإرسال غير لما الأدمن يعلّم «تجاوز» بنفسه. */

const SHIFTS_SERVICE_ID = 7

const DURATIONS = ['زيارة', 'إقامة']
const SHIFTS = ['8 ساعات', '12 ساعة', '24 ساعة', 'شهر كامل']

function todayISO() {
  const now = new Date()
  const pad = (n) => String(n).padStart(2, '0')
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

function dayOfWeek(dateISO) {
  const d = new Date(`${dateISO}T12:00:00`)
  return Number.isNaN(d.getTime()) ? null : d.getDay()
}

export default function AdminNewBooking({ bookings, onClose, onCreated }) {
  const services = useServices()
  const { t } = useLang()
  useScrollLock(true)
  const config = useSiteConfig()
  const rules = config.booking || {}

  const [form, setForm] = useState({
    name: '',
    phone: '',
    service: '',
    duration: 'زيارة',
    date: '',
    time: '',
    address: '',
    notes: '',
    discountCode: '',
    price: '',
  })
  const [override, setOverride] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [created, setCreated] = useState(null)

  const set = (key, value) => setForm((prev) => ({ ...prev, [key]: value }))

  const isShifts = Number(services.find((s) => s.title === form.service)?.id) === SHIFTS_SERVICE_ID
  const durationOptions = isShifts ? SHIFTS : DURATIONS

  /* الأسباب اللي بتخلي الحجز بره قواعد الموقع */
  const warnings = useMemo(() => {
    const out = []
    const date = form.date
    if (!date) return out

    const workDays = String(rules.work_days || '')
      .split(',')
      .map((d) => d.trim())
      .filter(Boolean)
    const dow = dayOfWeek(date)
    if (workDays.length && dow !== null && !workDays.includes(String(dow))) {
      out.push(t('اليوم ده مش من أيام العمل'))
    }

    const open = String(rules.open || '00:00')
    const close = String(rules.close || '23:59')
    if (form.time && (form.time < open || form.time > close)) {
      out.push(`${t('بره ساعات العمل')} (${open} - ${close})`)
    }

    const notice = Number(rules.min_notice_hours) || 0
    if (notice > 0) {
      const when = new Date(`${date}T${form.time || '00:00'}:00`)
      if (!Number.isNaN(when.getTime()) && when.getTime() - Date.now() < notice * 3600000) {
        out.push(`${t('أقل من أقل مدة قبل الموعد')} (${notice} ${t('ساعة')})`)
      }
    }

    const horizon = Number(rules.horizon_days) || 0
    if (horizon > 0) {
      const max = new Date()
      max.setDate(max.getDate() + horizon)
      if (new Date(`${date}T12:00:00`) > max) {
        out.push(`${t('أبعد من أقصى مدة للحجز')} (${horizon} ${t('يوم')})`)
      }
    }

    const capacity = Number(rules.capacity) || 0
    if (capacity > 0) {
      const taken = (bookings || []).filter(
        (b) => b.scheduled_date === date && b.status !== 'cancelled',
      ).length
      if (taken >= capacity) {
        out.push(`${t('العدد في اليوم ده كامل')} (${taken}/${capacity})`)
      }
    }

    if (date < todayISO()) {
      out.push(t('التاريخ في الماضي'))
    }

    return out
  }, [form.date, form.time, rules, bookings, t])

  const ready =
    form.name.trim() &&
    form.phone.replace(/\D/g, '').length >= 8 &&
    form.service &&
    (!warnings.length || override)

  async function submit() {
    if (!ready || busy) return
    setBusy(true)
    setError('')

    try {
      const result = await createAdminBooking({
        ...form,
        override: warnings.length > 0 && override,
        overrideNote: warnings.length ? warnings.join(' · ') : null,
      })
      const row = {
        code: result.code,
        name: form.name,
        phone: form.phone,
        service: form.service,
        duration: form.duration,
        scheduled_date: form.date,
        scheduled_time: form.time,
        status: result.status,
        price: result.price,
      }
      setCreated(row)
      toast.success(t('اتسجل الحجز'), `${result.code} ${t('في قايمة الحجوزات')}`.trim())
      if (onCreated) onCreated(row)
    } catch (e) {
      const code = String(e.message || '')
      const messages = {
        'booking-past': t('التاريخ في الماضي'),
        'booking-too-far': t('أبعد من أقصى مدة للحجز'),
        'booking-closed-day': t('اليوم ده مش من أيام العمل'),
        'booking-closed-hours': t('بره ساعات العمل'),
        'booking-too-soon': t('أقل من أقل مدة قبل الموعد'),
        'booking-full': t('العدد في اليوم ده كامل'),
        'discount-invalid': t('كود الخصم مش موجود'),
        'discount-inactive': t('كود الخصم موقوف'),
        'discount-expired': t('كود الخصم منتهي'),
        'discount-used-up': t('كود الخصم خلص عدده'),
        'name-required': t('الاسم مطلوب'),
        'phone-required': t('رقم التليفون مطلوب'),
      }
      setError(messages[code] || code || t('مش قادر أسجّل الحجز'))
    }

    setBusy(false)
  }

  if (created) {
    return (
      <div className="nb-backdrop" role="dialog" aria-modal="true">
        <div className="nb-card">
          <h3>{t('اتسجل الحجز')}</h3>
          <p className="nb-done">
            <strong dir="ltr">{created.code}</strong> · {created.name} · {created.service}
          </p>
          <p className="nb-note">{t('الكود ده العميل يقدر يتابع بيه حجزه من صفحة «تتبع الحجز».')}</p>

          <div className="nb-actions">
            <a
              className="nb-wa"
              href={confirmLink(created)}
              target="_blank"
              rel="noreferrer"
            >
              {t('ابعت التأكيد على واتساب')}
            </a>
            <button type="button" className="nb-ghost" onClick={onClose}>
              {t('تمام')}
            </button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="nb-backdrop" role="dialog" aria-modal="true">
      <div className="nb-card">
        <div className="nb-head">
          <h3><span className="nb-head-mark" aria-hidden="true">+</span>{t('حجز جديد')}</h3>
          <button type="button" className="nb-close" onClick={onClose} aria-label={t('إغلاق')}>
            ×
          </button>
        </div>

        <div className="nb-grid">
          <label className="settings-field">
            <span>{t('اسم العميل')}</span>
            <input
              type="text"
              value={form.name}
              onChange={(e) => set('name', e.target.value)}
              placeholder={t('اسم العميل')}
            />
          </label>

          <label className="settings-field">
            <span>{t('رقم التليفون')}</span>
            <input
              type="tel"
              dir="ltr"
              value={form.phone}
              onChange={(e) => set('phone', e.target.value)}
              placeholder="01xxxxxxxxx"
            />
          </label>

          <label className="settings-field">
            <span>{t('الخدمة')}</span>
            <select value={form.service} onChange={(e) => set('service', e.target.value)}>
              <option value="">{t('اختار الخدمة')}</option>
              {services.map((s) => (
                <option key={s.id} value={t(s.title)}>
                  {t(s.title)}
                </option>
              ))}
            </select>
          </label>

          <label className="settings-field">
            <span>{t('المدة')}</span>
            <select value={form.duration} onChange={(e) => set('duration', e.target.value)}>
              {durationOptions.map((d) => (
                <option key={d} value={t(d)}>
                  {t(d)}
                </option>
              ))}
            </select>
          </label>

          <label className="settings-field">
            <span>{t('التاريخ')}</span>
            <input type="date" value={form.date} onChange={(e) => set('date', e.target.value)} />
          </label>

          <label className="settings-field">
            <span>{t('الساعة')}</span>
            <input type="time" value={form.time} onChange={(e) => set('time', e.target.value)} />
          </label>

          <label className="settings-field nb-wide">
            <span>{t('العنوان')}</span>
            <input
              type="text"
              value={form.address}
              onChange={(e) => set('address', e.target.value)}
              placeholder={t('العنوان بالتفصيل')}
            />
          </label>

          <label className="settings-field nb-wide">
            <span>{t('ملاحظات')}</span>
            <textarea
              rows={2}
              value={form.notes}
              onChange={(e) => set('notes', e.target.value)}
              placeholder={t('أي حاجة الممرض لازم يعرفها')}
            />
          </label>

          <label className="settings-field">
            <span>{t('كود خصم (اختياري)')}</span>
            <input
              type="text"
              value={form.discountCode}
              onChange={(e) => set('discountCode', e.target.value)}
              placeholder={t('كود الخصم')}
            />
          </label>

          <label className="settings-field">
            <span>{t('السعر (اختياري)')}</span>
            <input
              type="number"
              inputMode="numeric"
              value={form.price}
              onChange={(e) => set('price', e.target.value)}
              placeholder={t('سيبه فاضي والسعر ييجي من الأسعار')}
            />
          </label>
        </div>

        {warnings.length > 0 && (
          <div className="nb-warn">
            <strong>{t('الحجز ده بره قواعد الموقع')}</strong>
            <ul>
              {warnings.map((w) => (
                <li key={w}>{w}</li>
              ))}
            </ul>
            <label className="nb-override">
              <input
                type="checkbox"
                checked={override}
                onChange={(e) => setOverride(e.target.checked)}
              />
              <span>{t('تجاوز القواعد دي وسجّل الحجز')}</span>
            </label>
          </div>
        )}

        {error ? <p className="nb-error">{error}</p> : null}

        <div className="nb-actions">
          <button type="button" className="nb-save" onClick={submit} disabled={!ready || busy}>
            {busy ? t('بيسجّل...') : t('سجّل الحجز')}
          </button>
          <button type="button" className="nb-ghost" onClick={onClose}>
            {t('إلغاء')}
          </button>
        </div>
      </div>
    </div>
  )
}
