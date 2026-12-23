import { useCallback, useEffect, useState } from 'react'
import { useLang } from '../i18n'
import { toast } from '../lib/toast'
import { adminSetNotifyError } from '../lib/monitoring'
import { adminFollowupsGet, setFollowupAuto } from '../lib/followup'
import { DiscountsCard, HoursCard, PricesCard, ServicesCard } from './AdminSiteExtras'
import {
  DAY_NAMES_AR,
  DAY_NAMES_EN,
  adminAddAdmin,
  adminGetAudit,
  adminGetSettings,
  adminRemoveAdmin,
  adminSaveSettings,
  adminTestAlert,
} from '../lib/siteSettings'

/* إعدادات الموقع: مكان واحد بتحكم منه في الحجز، الإشعارات، الصلاحيات،
   وبيانات التواصل ووضع الصيانة. كل مفتاح هنا مربوط بحاجة الموقع بيعملها
   فعلًا: أيام ومواعيد الحجز بتتقفل في فورم الحجز وفي قاعدة البيانات،
   السويتشات بتوقف التنبيهات من عند مصدرها، ووضع الصيانة بيقفل الموقع. */

/* أسماء المفاتيح بلغة مفهومة في سجل التغييرات */
const AUDIT_LABELS = {
  booking_work_days: 'أيام العمل',
  booking_open: 'بداية مواعيد العمل',
  booking_close: 'نهاية مواعيد العمل',
  booking_capacity: 'أقصى عدد حجوزات في اليوم',
  booking_horizon_days: 'أقصى مدة للحجز مقدمًا',
  booking_cancel_window_hours: 'إلغاء الحجز قبل الموعد',
  booking_min_notice_hours: 'أقل مدة قبل الموعد',
  booking_auto_confirm: 'تأكيد الحجوزات تلقائيًا',
  notify_new_booking: 'تنبيه حجز جديد',
  notify_new_complaint: 'تنبيه شكوى جديدة',
  notify_new_review: 'تنبيه تقييم جديد',
  reviews_auto_approve: 'نشر التقييمات فورًا',
  contact_phone: 'رقم التليفون',
  contact_whatsapp: 'رقم الواتساب',
  contact_email: 'البريد الإلكتروني',
  social_facebook: 'لينك فيسبوك',
  social_instagram: 'لينك إنستجرام',
  social_tiktok: 'لينك تيك توك',
  maintenance_on: 'وضع الصيانة',
  maintenance_message: 'رسالة الصيانة',
  booking_hours_by_day: 'مواعيد مختلفة لكل يوم',
  services_soon: 'حالة الخدمات',
  urgent_fee_pct: 'رسوم الطلب الطارئ',
}

const ERROR_TEXT = {
  'bad-work-days': { ar: 'اختار يوم عمل واحد على الأقل.', en: 'Pick at least one working day.' },
  'bad-hours': { ar: 'ميعاد الفتح لازم يكون قبل ميعاد القفل.', en: 'Opening time must be before closing time.' },
  'bad-phone': { ar: 'رقم التليفون مش صحيح.', en: 'That phone number does not look right.' },
  'bad-whatsapp': { ar: 'رقم الواتساب مش صحيح.', en: 'That WhatsApp number does not look right.' },
  'bad-email': { ar: 'الإيميل مش صحيح.', en: 'That email does not look right.' },
  'bad-facebook': { ar: 'لينك فيسبوك لازم يبدأ بـ https://', en: 'The Facebook link must start with https://' },
  'bad-instagram': { ar: 'لينك إنستجرام لازم يبدأ بـ https://', en: 'The Instagram link must start with https://' },
  'bad-tiktok': { ar: 'لينك تيك توك لازم يبدأ بـ https://', en: 'The TikTok link must start with https://' },
  'user-not-found': {
    ar: 'مفيش حساب مسجل بالإيميل ده. لازم يعمل حساب على الموقع الأول.',
    en: 'No account uses that email. They need to sign up on the site first.',
  },
  'cannot-remove-self': { ar: 'مش هينفع تشيل صلاحية حسابك إنت.', en: 'You cannot remove your own admin access.' },
  'last-admin': { ar: 'لازم يفضل أدمن واحد على الأقل.', en: 'At least one admin has to stay.' },
  'not-admin': { ar: 'الحساب ده مش أدمن.', en: 'This account is not an admin.' },
}

function errorText(code, ar) {
  const hit = ERROR_TEXT[String(code || '').trim()]
  if (!hit) return ar ? 'حصلت مشكلة، جرب تاني.' : 'Something went wrong. Try again.'
  return ar ? hit.ar : hit.en
}

function Toggle({ checked, onChange, label, hint, danger }) {
  return (
    <label className={danger ? 'settings-toggle is-danger' : 'settings-toggle'}>
      <span className="settings-toggle-text">
        <strong>{label}</strong>
        {hint ? <small>{hint}</small> : null}
      </span>
      <input
        type="checkbox"
        checked={Boolean(checked)}
        onChange={(e) => onChange(e.target.checked)}
      />
      <span className="settings-switch" aria-hidden="true" />
    </label>
  )
}

function NumberField({ label, value, onChange, min, max, suffix, hint }) {
  return (
    <label className="settings-field">
      <span>{label}</span>
      <div className="settings-number">
        <input
          type="number"
          inputMode="numeric"
          value={value}
          min={min}
          max={max}
          onChange={(e) => onChange(e.target.value)}
        />
        {suffix ? <b>{suffix}</b> : null}
      </div>
      {hint ? <small>{hint}</small> : null}
    </label>
  )
}

function TextField({ label, value, onChange, type = 'text', placeholder, dir, hint }) {
  return (
    <label className="settings-field">
      <span>{label}</span>
      <input
        type={type}
        value={value}
        placeholder={placeholder}
        dir={dir}
        onChange={(e) => onChange(e.target.value)}
      />
      {hint ? <small>{hint}</small> : null}
    </label>
  )
}

export default function AdminSettings() {
  const { t, lang } = useLang()
  const ar = lang !== 'en'

  const [form, setForm] = useState(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [followupAuto, setFollowupAutoState] = useState(false)

  useEffect(() => {
    let alive = true
    adminFollowupsGet()
      .then((data) => {
        if (alive) setFollowupAutoState(Boolean(data && data.auto))
      })
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [])

  async function toggleFollowupAuto(next) {
    setFollowupAutoState(next)
    try {
      await setFollowupAuto(next)
      toast.success(next ? t('الإرسال التلقائي اتفتح') : t('الإرسال التلقائي اتقفل'))
    } catch (e) {
      setFollowupAutoState(!next)
      toast.error(t('مش قادر أغيّر الإعداد'))
    }
  }
  const [dirty, setDirty] = useState(false)
  const [admins, setAdmins] = useState([])
  const [newAdmin, setNewAdmin] = useState('')
  const [adminBusy, setAdminBusy] = useState('')
  const [testing, setTesting] = useState(false)
  const [updatedAt, setUpdatedAt] = useState(null)
  const [audit, setAudit] = useState([])
  const [failed, setFailed] = useState('')

  const apply = useCallback((data) => {
    if (!data) return
    setForm({
      booking: { ...data.booking },
      notifications: { ...data.notifications },
      access: { auto_approve_reviews: Boolean(data.access?.auto_approve_reviews) },
      general: { ...data.general },
    })
    setAdmins(Array.isArray(data.access?.admins) ? data.access.admins : [])
    setUpdatedAt(data.updated_at || null)
    setDirty(false)
  }, [])

  const load = useCallback(async () => {
    setLoading(true)
    setFailed('')
    try {
      apply(await adminGetSettings())
    } catch (e) {
      setFailed(String(e.message || ''))
    }
    try {
      setAudit(await adminGetAudit(30))
    } catch (e) {
      /* the log simply stays empty */
    }
    setLoading(false)
  }, [apply])

  useEffect(() => {
    load()
  }, [load])

  const patch = (group, key, value) => {
    setForm((prev) => {
      if (!prev) return prev
      return { ...prev, [group]: { ...prev[group], [key]: value } }
    })
    setDirty(true)
  }

  const toggleDay = (day) => {
    const current = String(form.booking.work_days || '')
      .split(',')
      .map(Number)
      .filter((n) => Number.isInteger(n))
    const next = current.includes(day)
      ? current.filter((n) => n !== day)
      : [...current, day].sort((a, b) => a - b)
    patch('booking', 'work_days', next.join(','))
  }

  const workDays = String(form?.booking.work_days || '')
    .split(',')
    .map(Number)
    .filter((n) => Number.isInteger(n) && n >= 0 && n <= 6)

  async function save() {
    if (!form || saving) return
    setSaving(true)
    try {
      const next = await adminSaveSettings({
        booking: {
          work_days: form.booking.work_days
            .split(',')
            .map(Number)
            .filter((n) => Number.isInteger(n)),
          open: form.booking.open,
          close: form.booking.close,
          capacity: Number(form.booking.capacity) || 0,
          horizon_days: Number(form.booking.horizon_days) || 30,
          cancel_window_hours: Number(form.booking.cancel_window_hours) || 0,
          min_notice_hours: Number(form.booking.min_notice_hours) || 0,
          auto_confirm: Boolean(form.booking.auto_confirm),
        },
        notifications: {
          new_booking: Boolean(form.notifications.new_booking),
          new_complaint: Boolean(form.notifications.new_complaint),
          new_review: Boolean(form.notifications.new_review),
          telegram_chat_id: form.notifications.telegram_chat_id || '',
        },
        access: { auto_approve_reviews: Boolean(form.access.auto_approve_reviews) },
        general: {
          phone: form.general.phone,
          whatsapp: form.general.whatsapp,
          email: form.general.email,
          facebook: form.general.facebook,
          instagram: form.general.instagram,
          tiktok: form.general.tiktok,
          maintenance_on: Boolean(form.general.maintenance_on),
          maintenance_message: form.general.maintenance_message,
        },
      })
      /* مفتاح «أخطاء جديدة» ليه دالة صغيرة، وبترجّع الإعدادات بعد الحفظ
         فالفورم بياخد القيمة الجديدة مش القديمة */
      const fresh = form.notifications.new_error === undefined
        ? next
        : await adminSetNotifyError(Boolean(form.notifications.new_error))
      apply(fresh)
      toast.success(t('تم حفظ الإعدادات'), t('التغييرات شغالة على الموقع دلوقتي'))
    } catch (e) {
      toast.error(t('مقدرناش نحفظ'), errorText(e.message, ar))
    }
    setSaving(false)
  }

  async function addAdmin(e) {
    e.preventDefault()
    const email = newAdmin.trim()
    if (!email || adminBusy) return
    setAdminBusy(email)
    try {
      const next = await adminAddAdmin(email)
      apply(next)
      setNewAdmin('')
      toast.success(t('تمت الإضافة'), t('بقى عنده صلاحية الدخول للوحة الإدارة'))
    } catch (err) {
      toast.error(t('مقدرناش نضيف الحساب'), errorText(err.message, ar))
    }
    setAdminBusy('')
  }

  async function removeAdmin(email) {
    const sure = window.confirm(
      ar
        ? `تشيل صلاحية ${email}؟ مش هيقدر يدخل لوحة الإدارة تاني.`
        : `Remove admin access for ${email}? They will not be able to open the admin panel again.`,
    )
    if (!sure) return
    setAdminBusy(email)
    try {
      const next = await adminRemoveAdmin(email)
      apply(next)
      toast.success(t('تم سحب الصلاحية'))
    } catch (err) {
      toast.error(t('مقدرناش نسحب الصلاحية'), errorText(err.message, ar))
    }
    setAdminBusy('')
  }

  async function testAlert() {
    if (testing) return
    setTesting(true)
    try {
      const result = await adminTestAlert()
      const channels = [
        result?.telegram ? t('تيليجرام') : '',
        result?.push ? t('إشعارات المتصفح') : '',
      ].filter(Boolean)
      if (channels.length) {
        toast.success(t('اتبعث إشعار تجربة'), channels.join(' + '))
      } else {
        toast.info(
          t('مفيش قناة متظبطة'),
          t('الإشعارات محتاجة تليجرام متظبط أو جهاز مشترك في الإشعارات.'),
        )
      }
    } catch (e) {
      toast.error(t('مقدرناش نبعت الإشعار'), errorText(e.message, ar))
    }
    setTesting(false)
  }

  if (loading) {
    return <p className="admin-empty">{t('بنجيب الإعدادات...')}</p>
  }

  if (failed || !form) {
    return (
      <div className="admin-empty">
        <p>{t('مقدرناش نفتح الإعدادات.')}</p>
        <button type="button" className="settings-retry" onClick={load}>
          {t('جرب تاني')}
        </button>
      </div>
    )
  }

  const dayNames = ar ? DAY_NAMES_AR : DAY_NAMES_EN

  return (
    <div className="admin-settings">
      {/* ---------------------------------------------------- الحجز */}
      <section className="settings-card">
        <header>
          <h3>{t('إعدادات الحجز')}</h3>
          <p>{t('أيام ومواعيد العمل، عدد الحجوزات في اليوم، والتأكيد والإلغاء. القواعد دي بتتنفذ في فورم الحجز وفي قاعدة البيانات.')}</p>
        </header>

        <div className="settings-block">
          <span className="settings-block-title">{t('أيام العمل')}</span>
          <div className="settings-days">
            {dayNames.map((name, index) => (
              <button
                type="button"
                key={name}
                className={workDays.includes(index) ? 'settings-day active' : 'settings-day'}
                aria-pressed={workDays.includes(index)}
                onClick={() => toggleDay(index)}
              >
                {name}
              </button>
            ))}
          </div>
          <small className="settings-note">
            {t('الحجز في الأيام اللي مش مختارة بيترفض، ومش بيظهر كموعد متاح للعميل.')}
          </small>
        </div>

        <div className="settings-grid">
          <label className="settings-field">
            <span>{t('مواعيد العمل من')}</span>
            <input
              type="time"
              value={form.booking.open}
              onChange={(e) => patch('booking', 'open', e.target.value)}
            />
          </label>

          <label className="settings-field">
            <span>{t('لحد')}</span>
            <input
              type="time"
              value={form.booking.close}
              onChange={(e) => patch('booking', 'close', e.target.value)}
            />
          </label>

          <NumberField
            label={t('أقصى عدد حجوزات في اليوم')}
            value={form.booking.capacity}
            min={0}
            max={500}
            suffix={t('حجز')}
            hint={t('صفر يعني من غير حد.')}
            onChange={(v) => patch('booking', 'capacity', v)}
          />

          <NumberField
            label={t('أقصى مدة للحجز مقدمًا')}
            value={form.booking.horizon_days}
            min={1}
            max={365}
            suffix={t('يوم')}
            hint={t('التواريخ الأبعد من كده مش هتتقبل.')}
            onChange={(v) => patch('booking', 'horizon_days', v)}
          />

          <NumberField
            label={t('أقل مدة قبل الموعد')}
            value={form.booking.min_notice_hours}
            min={0}
            max={168}
            suffix={t('ساعة')}
            hint={t('صفر يعني من غير حد. لو ٢، مش هيقبل حجز قبل الموعد بأقل من ساعتين.')}
            onChange={(v) => patch('booking', 'min_notice_hours', v)}
          />

          <NumberField
            label={t('إلغاء الحجز قبل الموعد بـ')}
            value={form.booking.cancel_window_hours}
            min={0}
            max={168}
            suffix={t('ساعة')}
            hint={t('صفر يعني العميل يقدر يلغي في أي وقت.')}
            onChange={(v) => patch('booking', 'cancel_window_hours', v)}
          />
        </div>

        <Toggle
          checked={form.booking.auto_confirm}
          onChange={(v) => patch('booking', 'auto_confirm', v)}
          label={t('تأكيد الحجوزات تلقائيًا')}
          hint={t('مقفول: الحجز بيوصل «تم استلام الطلب» لحد ما تأكده. مفتوح: بيتأكد لوحده على طول.')}
        />
      </section>

      <PricesCard />

      <ServicesCard />

      <HoursCard />

      {/* ---------------------------------------------------- الإشعارات */}
      <section className="settings-card">
        <header>
          <h3>{t('الإشعارات')}</h3>
          <p>{t('كل سويتش بيوقف التنبيه من مصدره: مش بيتبعت أصلًا، مش بس بيتخفي.')}</p>
        </header>

        <Toggle
          checked={form.notifications.new_booking}
          onChange={(v) => patch('notifications', 'new_booking', v)}
          label={t('تنبيه عند حجز جديد')}
          hint={t('إشعار على المتصفح + رسالة على تيليجرام.')}
        />

        <Toggle
          checked={form.notifications.new_complaint}
          onChange={(v) => patch('notifications', 'new_complaint', v)}
          label={t('تنبيه عند شكوى أو استفسار جديد')}
          hint={t('بيوصل على صفحة الشكاوى.')}
        />

        <Toggle
          checked={form.notifications.new_review}
          onChange={(v) => patch('notifications', 'new_review', v)}
          label={t('تنبيه عند تقييم جديد')}
          hint={t('بيوصل على صفحة التقييمات.')}
        />

        <Toggle
          checked={form.notifications.new_error}
          onChange={(v) => patch('notifications', 'new_error', v)}
          label={t('تنبيه عند خطأ جديد في الموقع')}
          hint={t('بيوصل مرة واحدة مع أول ظهور للخطأ، مش مع كل تكرار. الأخطاء نفسها بتتجمع في «مراقبة النظام».')}
        />

        <Toggle
          checked={followupAuto}
          onChange={toggleFollowupAuto}
          label={t('إرسال متابعة تلقائي بعد الزيارة')}
          hint={t('مقفول افتراضيًا: مفيش رسالة بتوصل لعميل من غير ما تدوس. لما يتفتح، المتابعة بتتبعت لوحدها بعد ما الزيارة تخلص.')}
        />

        <div className="settings-grid">
          <TextField
            label={t('شات تيليجرام للتنبيهات')}
            value={form.notifications.telegram_chat_id || ''}
            dir="ltr"
            placeholder=""
            hint={
              !form.notifications.telegram_ready
                ? t('البوت لسه مش متظبط على السيرفر، فالشات ده مش هيبعت لوحده.')
                : form.notifications.telegram_chat_id
                  ? t('البوت متظبط، والرسايل بتوصل على الشات ده.')
                  : t('البوت متظبط، بس محتاج تحدد شات الإدارة عشان التنبيهات تتبعت.')
            }
            onChange={(v) => patch('notifications', 'telegram_chat_id', v)}
          />
        </div>

        <div className="settings-inline">
          <button
            type="button"
            className="settings-secondary"
            onClick={testAlert}
            disabled={testing}
          >
            {testing ? t('بنبعت...') : t('ابعت إشعار تجربة')}
          </button>
          <small className="settings-note">
            {t('بيتبعت على القنوات المتظبطة، عشان تتأكد إن الإشعارات بتوصلك.')}
          </small>
        </div>
      </section>

      {/* ---------------------------------------------------- الصلاحيات */}
      <section className="settings-card">
        <header>
          <h3>{t('الصلاحيات والوصول')}</h3>
          <p>{t('مين يقدر يدخل لوحة الإدارة، وهل التقييمات تتنشر على طول ولا تستنى موافقة.')}</p>
        </header>

        <Toggle
          checked={form.access.auto_approve_reviews}
          onChange={(v) => patch('access', 'auto_approve_reviews', v)}
          label={t('نشر التقييمات فورًا')}
          hint={t('مقفول: كل تقييم بيستنى موافقتك من صفحة التقييمات قبل ما يظهر للناس.')}
        />

        <div className="settings-block">
          <span className="settings-block-title">{t('حسابات الإدارة')}</span>
          <ul className="settings-admins">
            {admins.map((row) => (
              <li key={row.user_id || row.email}>
                <span dir="ltr">{row.email}</span>
                <button
                  type="button"
                  className="settings-remove"
                  onClick={() => removeAdmin(row.email)}
                  disabled={adminBusy === row.email}
                >
                  {t('سحب الصلاحية')}
                </button>
              </li>
            ))}
            {!admins.length && <li className="settings-empty">{t('مفيش حسابات إدارة.')}</li>}
          </ul>

          <form className="settings-add" onSubmit={addAdmin}>
            <input
              type="email"
              dir="ltr"
              value={newAdmin}
              placeholder="name@example.com"
              onChange={(e) => setNewAdmin(e.target.value)}
            />
            <button type="submit" className="settings-secondary" disabled={!newAdmin.trim() || Boolean(adminBusy)}>
              {t('أضف حساب')}
            </button>
          </form>
          <small className="settings-note">
            {t('الحساب لازم يكون مسجل على الموقع الأول، وبعد الإضافة يقدر يدخل لوحة الإدارة بإيميله.')}
          </small>
        </div>
      </section>

      {/* ---------------------------------------------------- عام */}
      <section className="settings-card">
        <header>
          <h3>{t('بيانات الموقع')}</h3>
          <p>{t('أرقام التواصل واللينكات دي بتظهر في الفوتر وشريط الاتصال وصفحات المساعدة.')}</p>
        </header>

        <div className="settings-grid">
          <TextField
            label={t('رقم التليفون')}
            value={form.general.phone}
            dir="ltr"
            placeholder="+201021323348"
            onChange={(v) => patch('general', 'phone', v)}
          />
          <TextField
            label={t('رقم الواتساب')}
            value={form.general.whatsapp}
            dir="ltr"
            placeholder="201021323348"
            hint={t('من غير + ومن غير مسافات.')}
            onChange={(v) => patch('general', 'whatsapp', v)}
          />
          <TextField
            label={t('البريد الإلكتروني')}
            value={form.general.email}
            dir="ltr"
            type="email"
            placeholder="name@example.com"
            onChange={(v) => patch('general', 'email', v)}
          />
          <TextField
            label={t('لينك فيسبوك')}
            value={form.general.facebook}
            dir="ltr"
            placeholder="https://facebook.com/..."
            onChange={(v) => patch('general', 'facebook', v)}
          />
          <TextField
            label={t('لينك إنستجرام')}
            value={form.general.instagram}
            dir="ltr"
            placeholder="https://instagram.com/..."
            onChange={(v) => patch('general', 'instagram', v)}
          />
          <TextField
            label={t('لينك تيك توك')}
            value={form.general.tiktok}
            dir="ltr"
            placeholder="https://tiktok.com/@..."
            onChange={(v) => patch('general', 'tiktok', v)}
          />
        </div>
      </section>

      {/* ---------------------------------------------------- الصيانة */}
      <section className="settings-card">
        <header>
          <h3>{t('وضع الصيانة')}</h3>
          <p>{t('لما تشغّله، الزوار بيشوفوا رسالة الصيانة بدل الموقع. لوحة الإدارة بتفضل شغالة.')}</p>
        </header>

        <Toggle
          danger
          checked={form.general.maintenance_on}
          onChange={(v) => patch('general', 'maintenance_on', v)}
          label={t('إغلاق الموقع للصيانة')}
          hint={t('الحجوزات وصفحات الموقع هتتقفل للزوار لحد ما توقفه.')}
        />

        <label className="settings-field wide">
          <span>{t('رسالة الصيانة')}</span>
          <textarea
            rows="3"
            value={form.general.maintenance_message}
            onChange={(e) => patch('general', 'maintenance_message', e.target.value)}
          />
          <small>{t('دي الرسالة اللي الزائر هيشوفها، ومعاها رقم التواصل بتاعك.')}</small>
        </label>
      </section>

      <DiscountsCard />

      <section className="settings-card">
        <header>
          <h3>{t('سجل التغييرات')}</h3>
          <p>{t('مين غيّر أي إعداد، من إيه لإيه، وامتى. آخر ٣٠ تغيير.')}</p>
        </header>

        {audit.length === 0 ? (
          <p className="settings-note">{t('مفيش تغييرات مسجلة لسه.')}</p>
        ) : (
          <ul className="settings-audit">
            {audit.map((row, index) => (
              <li key={`${row.key}-${row.at}-${index}`}>
                <div>
                  <strong>{AUDIT_LABELS[row.key] ? t(AUDIT_LABELS[row.key]) : row.key}</strong>
                  <small dir="ltr">
                    {row.old === null || row.old === undefined ? '—' : row.old} → {row.new === null || row.new === undefined ? '—' : row.new}
                  </small>
                </div>
                <div className="settings-audit-meta">
                  <span dir="ltr">{row.by || ''}</span>
                  <time dir="ltr">{new Date(row.at).toLocaleString(ar ? 'ar-EG' : 'en-GB')}</time>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className={dirty ? 'settings-savebar show' : 'settings-savebar'}>
        <span>{t('في تغييرات مش محفوظة')}</span>
        <button type="button" onClick={save} disabled={saving}>
          {saving ? t('بنحفظ...') : t('حفظ التغييرات')}
        </button>
      </div>

      {updatedAt && (
        <p className="settings-updated">
          {t('آخر تحديث')}: <span dir="ltr">{new Date(updatedAt).toLocaleString(ar ? 'ar-EG' : 'en-GB')}</span>
        </p>
      )}
    </div>
  )
}
