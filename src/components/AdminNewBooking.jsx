import { useEffect, useMemo, useState } from 'react'
import { useLang } from '../i18n'
import { useServices, getServices } from '../data/catalog'
import { useSiteConfig } from '../lib/siteSettings'
import { createAdminBooking, setBookingAge, setBookingGender } from '../lib/bookings'
import { confirmLink } from '../lib/whatsapp'
import { toast } from '../lib/toast'
import { useScrollLock } from '../lib/scrollLock'
import Select from './Select'

/* حجز جديد من اللوحة: العميل بيتصل، فالأدمن بيسجّل الحجز في ثواني.
   الحجز بيمشي على قواعد الموقع (أيام العمل، الساعات، العدد، أقل مدة قبل
   الموعد). لو الميعاد بره القواعد، اللوحة بتقول السبب بوضوح ومبتسمحش
   بالإرسال غير لما الأدمن يعلّم «تجاوز» بنفسه. */

const SHIFTS_SERVICE_ID = 7

const DURATIONS = ['زيارة', 'إقامة']
const SHIFTS = ['8 ساعات', '12 ساعة', '24 ساعة', 'شهر كامل']

function nowTime() {
  const now = new Date()
  const pad = (n) => String(n).padStart(2, '0')
  return `${pad(now.getHours())}:${pad(now.getMinutes())}`
}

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
    age: '',
    gender: '',
    service: '',
    duration: '',
    requestType: '',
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
  const [missingKey, setMissingKey] = useState('')
  const [created, setCreated] = useState(null)

  const set = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }))
    setError('')
    setMissingKey('')
    document.querySelectorAll('.nb-card .is-missing').forEach((el) => {
      el.classList.remove('is-missing')
      el.removeAttribute('data-error')
    })
  }

  /* نوع الطلب بيبدأ فاضي. الطارئ بيتسجل بوقت الحفظ نفسه، والميعاد المسبق
     بيسأل عن التاريخ والوقت ويبقوا إجباريين. */
  const isScheduled = form.requestType === 'scheduled'
  const isUrgent = form.requestType === 'urgent'

  const setRequestType = (next) => {
    setForm((prev) => ({ ...prev, requestType: next }))
    setError('')
    setMissingKey('')
    document.querySelectorAll('.nb-card .is-missing').forEach((el) => {
      el.classList.remove('is-missing')
      el.removeAttribute('data-error')
    })
  }

  const pickedService = services.find((s) => s.title === form.service) || null
  const isShifts = Number(pickedService?.id) === SHIFTS_SERVICE_ID

  /* مدد الخدمة بتيجي من جدول الأسعار: كل خدمة بتعرض المدد المسعّرة بتاعتها بس.
     لو الخدمة لسه مالهاش أسعار، بنرجع للمدد العامة عشان الحجز مايتقفلش. */
  const pricedDurations = (pickedService?.prices || [])
    .map((row) => String(row.duration || '').trim())
    .filter(Boolean)
  const durationOptions = !pickedService
    ? []
    : pricedDurations.length
      ? pricedDurations
      : isShifts
        ? SHIFTS
        : DURATIONS

  const pricedNow = (pickedService?.prices || []).find(
    (row) => String(row.duration || '').trim() === form.duration,
  )
  const priceFromTable = pricedNow ? Number(pricedNow.price) || 0 : 0

  /* لما الخدمة تتغير والمدة القديمة مش من مددها، المدة بتتفضى والمستخدم يختار */
  useEffect(() => {
    if (!form.service) return
    if (!form.duration) return
    if (durationOptions.includes(form.duration)) return
    setForm((prev) => ({ ...prev, duration: '' }))
  }, [form.service, durationOptions.join('|')])

  /* الأسباب اللي بتخلي الحجز بره قواعد الموقع */
  const warnings = useMemo(() => {
    const out = []
    /* الطارئ (أو لسه ماختارش) مالوش قواعد مواعيد */
    if (form.requestType !== 'scheduled') return out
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
  }, [form.date, form.time, form.requestType, rules, bookings, t])

  /* الإجباري: الاسم، التليفون، السن، الخدمة، المدة، نوع الطلب، العنوان،
     ولو موعد مسبق يزيد التاريخ والساعة. الاختياري: الملاحظات والخصم والسعر. */
  const phoneDigits = form.phone.replace(/\D/g, '')
  const phoneOk = /^01\d{9}$/.test(phoneDigits)

  /* أول حاجة ناقصة بس اللي بتظهر، باسمها */
  const missing = []
  if (!form.name.trim()) missing.push({ key: 'name', msg: t('اكتب اسم العميل') })
  if (!phoneDigits) missing.push({ key: 'phone', msg: t('اكتب رقم التليفون') })
  else if (!phoneOk) missing.push({ key: 'phone', msg: t('رقم التليفون لازم 11 رقم ويبدأ بـ 01') })
  if (!form.age) missing.push({ key: 'age', msg: t('اكتب سن المريض') })
  if (!form.service) missing.push({ key: 'service', msg: t('اختار الخدمة') })
  if (!form.duration) missing.push({ key: 'duration', msg: t('اختار المدة') })
  if (!form.requestType) missing.push({ key: 'requestType', msg: t('اختار نوع الطلب') })
  if (!form.address.trim()) missing.push({ key: 'address', msg: t('اكتب العنوان') })
  if (isScheduled && !form.date) missing.push({ key: 'date', msg: t('اختار التاريخ') })
  if (isScheduled && !form.time) missing.push({ key: 'time', msg: t('اختار الساعة') })

  const ready = missing.length === 0 && (!warnings.length || override)

  async function submit() {
    if (busy) return

    /* الزرار مفتوح دايمًا: لو ناقص حاجة بنقول اسمها وبنوديه عليها */
    if (missing.length > 0) {
      const first = missing[0]
      setError(first.msg)
      setMissingKey(first.key)
      const row = document.querySelector(`.nb-card [data-field="${first.key}"]`)
      if (row) {
        row.scrollIntoView({ block: 'center', behavior: 'smooth' })
        row.classList.add('is-missing')
        row.setAttribute('data-error', first.msg)
      }
      return
    }

    if (warnings.length > 0 && !override) {
      setError(t('الحجز بره قواعد الموقع — علّم «تجاوز» الأول'))
      return
    }

    setBusy(true)
    setError('')
    setMissingKey('')

    /* الطارئ بيتاخد وقت الحفظ نفسه */
    const stampDate = isUrgent ? todayISO() : form.date
    const stampTime = isUrgent ? nowTime() : form.time

    try {
      const result = await createAdminBooking({
        ...form,
        date: stampDate,
        time: stampTime,
        requestType: form.requestType,
        override: warnings.length > 0 && override,
        overrideNote: warnings.length ? warnings.join(' · ') : null,
      })
      /* السن بيتخزن في نفس حقل عمر المريض اللي الفورم العام بيستخدمه */
      if (form.age) {
        try {
          await setBookingAge(result.code, Number(form.age))
        } catch (e) {
          /* الحجز اتسجل بالفعل — السن لوحده اللي ماسجّلش */
        }
      }

      if (form.gender) {
        try {
          await setBookingGender(result.code, form.gender)
        } catch (e) {
          /* الحجز اتسجل بالفعل — النوع لوحده اللي ماسجّلش */
        }
      }

      const row = {
        code: result.code,
        name: form.name,
        phone: form.phone,
        patient_age: form.age ? Number(form.age) : null,
        patient_gender: form.gender || null,
        request_type: form.requestType,
        service: form.service,
        duration: form.duration,
        scheduled_date: stampDate,
        scheduled_time: stampTime,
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

        <div className="nb-rows">
          <label className="nb-row" data-field="name">
            <span className="nb-row-label">{t('اسم العميل')}</span>
            <input
              type="text"
              value={form.name}
              onChange={(e) => set('name', e.target.value)}
              placeholder={t('اسم العميل')}
            />
          </label>

          <label className="nb-row" data-field="phone">
            <span className="nb-row-label">{t('رقم التليفون')}</span>
            <input
              type="tel"
              dir="ltr"
              value={form.phone}
              onChange={(e) => set('phone', e.target.value)}
              placeholder="01xxxxxxxxx"
            />
          </label>

          <label className="nb-row" data-field="age">
            <span className="nb-row-label">{t('سن المريض')}</span>
            <input
              type="number"
              inputMode="numeric"
              min="0"
              value={form.age}
              onChange={(e) => set('age', e.target.value)}
              placeholder={t('السن بالسنين')}
              required
              max="120"
            />
          </label>

          <div className="nb-row" data-field="gender">
            <span className="nb-row-label">{t('النوع')}</span>
            <Select
              value={form.gender}
              onChange={(next) => set('gender', next)}
              placeholder={t('اختار النوع')}
              ariaLabel={t('النوع')}
              options={[
                { value: 'male', label: t('ذكر') },
                { value: 'female', label: t('أنثى') },
              ]}
            />
          </div>

          <div className="nb-row" data-field="service">
            <span className="nb-row-label">{t('الخدمة')}</span>
            <Select
              value={form.service}
              onChange={(next) => set('service', next)}
              placeholder={t('اختار الخدمة')}
              ariaLabel={t('الخدمة')}
              options={services.map((s) => {
                /* الخدمات اللي عليها «قريبًا» أو مالهاش سعر في جدول الأسعار
                   بتفضل ظاهرة في القايمة بس مقفولة ومبهتة */
                const off = Boolean(s.soon) || !(s.prices && s.prices.length)
                return {
                  value: t(s.title),
                  label: off ? `${t(s.title)} — ${t('مش متاح')}` : t(s.title),
                  disabled: off,
                }
              })}
            />
          </div>

          <div className="nb-row" data-field="duration">
            <span className="nb-row-label">{t('المدة')}</span>
            <Select
              value={form.duration}
              onChange={(next) => set('duration', next)}
              placeholder={t('اختار المدة')}
              ariaLabel={t('المدة')}
              options={durationOptions.map((d) => ({ value: t(d), label: t(d) }))}
            />
          </div>

          <div className="nb-row" data-field="requestType">
            <span className="nb-row-label">{t('نوع الطلب')}</span>
            <Select
              value={form.requestType}
              onChange={(next) => setRequestType(next)}
              placeholder={t('اختار نوع الطلب')}
              ariaLabel={t('نوع الطلب')}
              options={[
                { value: 'urgent', label: t('طارئ الآن') },
                { value: 'scheduled', label: t('موعد مسبق') },
              ]}
            />
          </div>

          {isScheduled ? (
            <>
              <label className="nb-row">
                <span className="nb-row-label">{t('التاريخ')}</span>
                <input
                  type="date"
                  value={form.date}
                  onChange={(e) => set('date', e.target.value)}
                  required
                />
              </label>

              <label className="nb-row">
                <span className="nb-row-label">{t('الساعة')}</span>
                <input
                  type="time"
                  value={form.time}
                  onChange={(e) => set('time', e.target.value)}
                  required
                />
              </label>
            </>
          ) : isUrgent ? (
            <>
              <div className="nb-row">
                <span className="nb-row-label">{t('التاريخ')}</span>
                <span className="nb-now-value" dir="ltr">{todayISO()}</span>
                <small className="nb-now-tag">{t('الآن')}</small>
              </div>

              <div className="nb-row">
                <span className="nb-row-label">{t('الساعة')}</span>
                <span className="nb-now-value" dir="ltr">{nowTime()}</span>
                <small className="nb-now-tag">{t('الآن')}</small>
              </div>
            </>
          ) : null}

          <label className="nb-row nb-row--wide" data-field="address">
            <span className="nb-row-label">{t('العنوان')}</span>
            <input
              type="text"
              value={form.address}
              onChange={(e) => set('address', e.target.value)}
              placeholder={t('العنوان بالتفصيل')}
            />
          </label>

          <label className="nb-row nb-row--wide nb-row--stack">
            <span className="nb-row-label">{t('ملاحظات')}</span>
            <textarea
              rows={2}
              value={form.notes}
              onChange={(e) => set('notes', e.target.value)}
              placeholder={t('أي حاجة الممرض لازم يعرفها')}
            />
          </label>

          <label className="nb-row">
            <span className="nb-row-label">{t('كود خصم (اختياري)')}</span>
            <input
              type="text"
              value={form.discountCode}
              onChange={(e) => set('discountCode', e.target.value)}
              placeholder={t('كود الخصم')}
            />
          </label>

          <label className="nb-row">
            <span className="nb-row-label">{t('السعر (اختياري)')}</span>
            <input
              type="number"
              inputMode="numeric"
              value={form.price}
              onChange={(e) => set('price', e.target.value)}
              placeholder={t('سيبه فاضي والسعر ييجي من الأسعار')}
            />
          </label>
        </div>

        {priceFromTable > 0 && (
          <p className="nb-hint">
            {t('سعر المدة دي في جدول الأسعار')}: {priceFromTable} {t('ج.م')}
          </p>
        )}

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
          <button type="button" className="nb-save" onClick={submit} disabled={busy}>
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
