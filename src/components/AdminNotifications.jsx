import { useEffect, useState } from 'react'
import { useLang } from '../i18n'
import { toast } from '../lib/toast'
import { adminGetSettings, adminSaveSettings, adminTestAlert } from '../lib/siteSettings'
import { adminSetNotifyError } from '../lib/monitoring'
import { adminFollowupsGet, setFollowupAuto } from '../lib/followup'
import AdminBroadcast from './AdminBroadcast'

/* الإشعارات: كل حاجة ليها علاقة بالتنبيهات في مكان واحد — السويتشات اللي
   بتوقف التنبيه من مصدره، وشات تيليجرام، وإرسال الإشعارات الجماعية.
   كل سويتش بيتحفظ في نفس اللحظة اللي بتدوس فيها، والقيمة اللي كانت متسجلة
   بتتقري من الإعدادات زي ما هي. */

function Toggle({ checked, onChange, label, hint, busy }) {
  return (
    <label className="settings-toggle">
      <span className="settings-toggle-text">
        <strong>{label}</strong>
        {hint ? <small>{hint}</small> : null}
      </span>
      <input type="checkbox" checked={Boolean(checked)} onChange={(e) => onChange(e.target.checked)} disabled={busy} />
      <span className="settings-switch" aria-hidden="true" />
    </label>
  )
}

export default function AdminNotifications() {
  const { t } = useLang()
  const [notify, setNotify] = useState(null)
  const [followupAuto, setFollowupAutoState] = useState(false)
  const [telegram, setTelegram] = useState('')
  const [telegramReady, setTelegramReady] = useState(false)
  const [saving, setSaving] = useState('')
  const [testing, setTesting] = useState(false)
  const [failed, setFailed] = useState('')

  useEffect(() => {
    let alive = true

    adminGetSettings()
      .then((data) => {
        if (!alive) return
        const n = (data && data.notifications) || {}
        setNotify({
          new_booking: Boolean(n.new_booking),
          new_complaint: Boolean(n.new_complaint),
          new_review: Boolean(n.new_review),
          new_error: n.new_error === undefined ? true : Boolean(n.new_error),
        })
        setTelegram(n.telegram_chat_id || '')
        setTelegramReady(Boolean(n.telegram_ready))
      })
      .catch((e) => {
        if (alive) setFailed(String((e && e.message) || ''))
      })

    adminFollowupsGet()
      .then((data) => {
        if (alive) setFollowupAutoState(Boolean(data && data.auto))
      })
      .catch(() => {})

    return () => {
      alive = false
    }
  }, [])

  async function saveToggle(key, value) {
    const before = notify
    setNotify((prev) => ({ ...prev, [key]: value }))
    setSaving(key)

    try {
      if (key === 'new_error') {
        await adminSetNotifyError(value)
      } else {
        await adminSaveSettings({
          notifications: {
            new_booking: key === 'new_booking' ? value : before.new_booking,
            new_complaint: key === 'new_complaint' ? value : before.new_complaint,
            new_review: key === 'new_review' ? value : before.new_review,
            telegram_chat_id: telegram || '',
          },
        })
      }
      toast.success(value ? t('التنبيه اتفتح') : t('التنبيه اتقفل'))
    } catch (e) {
      setNotify(before)
      toast.error(t('مش قادر أحفظ الإعداد'))
    }

    setSaving('')
  }

  async function toggleFollowup(next) {
    setFollowupAutoState(next)
    setSaving('followup')
    try {
      await setFollowupAuto(next)
      toast.success(next ? t('الإرسال التلقائي اتفتح') : t('الإرسال التلقائي اتقفل'))
    } catch (e) {
      setFollowupAutoState(!next)
      toast.error(t('مش قادر أغيّر الإعداد'))
    }
    setSaving('')
  }

  async function saveTelegram() {
    setSaving('telegram')
    try {
      await adminSaveSettings({
        notifications: {
          new_booking: notify.new_booking,
          new_complaint: notify.new_complaint,
          new_review: notify.new_review,
          telegram_chat_id: telegram.trim(),
        },
      })
      toast.success(t('اتحفظ شات تيليجرام'))
    } catch (e) {
      toast.error(t('مش قادر أحفظ الإعداد'))
    }
    setSaving('')
  }

  async function testAlert() {
    if (testing) return
    setTesting(true)
    try {
      const result = await adminTestAlert()
      const channels = [result?.telegram ? t('تيليجرام') : '', result?.push ? t('إشعارات المتصفح') : ''].filter(Boolean)
      if (channels.length) {
        toast.success(t('اتبعث إشعار تجربة'), channels.join(' + '))
      } else {
        toast.info(t('مفيش قناة متظبطة'), t('الإشعارات محتاجة تليجرام متظبط أو جهاز مشترك في الإشعارات.'))
      }
    } catch (e) {
      toast.error(t('مقدرناش نبعت الإشعار'))
    }
    setTesting(false)
  }

  return (
    <div className="mon-page">
      <section className="settings-card">
        <header>
          <h3>{t('الإشعارات')}</h3>
          <p>{t('كل سويتش بيوقف التنبيه من مصدره: مش بيتبعت أصلًا، مش بس بيتخفي.')}</p>
        </header>

        {failed ? (
          <p className="mon-note bad">
            {failed === 'not-admin' ? t('الحساب ده مش إداري') : `${t('مقدرناش نجيب الإعدادات')}: ${failed}`}
          </p>
        ) : null}

        {!notify ? (
          <p className="mon-empty">{t('بيحمّل...')}</p>
        ) : (
          <>
            <Toggle
              checked={notify.new_booking}
              onChange={(v) => saveToggle('new_booking', v)}
              busy={saving === 'new_booking'}
              label={t('تنبيه عند حجز جديد')}
              hint={t('إشعار على المتصفح + رسالة على تيليجرام.')}
            />

            <Toggle
              checked={notify.new_complaint}
              onChange={(v) => saveToggle('new_complaint', v)}
              busy={saving === 'new_complaint'}
              label={t('تنبيه عند شكوى أو استفسار جديد')}
              hint={t('بيوصل على صفحة الشكاوى.')}
            />

            <Toggle
              checked={notify.new_review}
              onChange={(v) => saveToggle('new_review', v)}
              busy={saving === 'new_review'}
              label={t('تنبيه عند تقييم جديد')}
              hint={t('بيوصل على صفحة التقييمات.')}
            />

            <Toggle
              checked={notify.new_error}
              onChange={(v) => saveToggle('new_error', v)}
              busy={saving === 'new_error'}
              label={t('تنبيه عند خطأ جديد في الموقع')}
              hint={t('بيوصل مرة واحدة مع أول ظهور للخطأ، مش مع كل تكرار. الأخطاء نفسها بتتجمع في «مراقبة النظام».')}
            />

            <Toggle
              checked={followupAuto}
              onChange={toggleFollowup}
              busy={saving === 'followup'}
              label={t('إرسال متابعة تلقائي بعد الزيارة')}
              hint={t('مقفول افتراضيًا: مفيش رسالة بتوصل لعميل من غير ما تدوس. لما يتفتح، المتابعة بتتبعت لوحدها بعد ما الزيارة تخلص.')}
            />

            <div className="settings-grid">
              <label className="settings-field">
                <span>{t('شات تيليجرام للتنبيهات')}</span>
                <input
                  type="text"
                  dir="ltr"
                  value={telegram}
                  onChange={(e) => setTelegram(e.target.value)}
                  placeholder=""
                />
                <small className="settings-note">
                  {!telegramReady
                    ? t('البوت لسه مش متظبط على السيرفر، فالشات ده مش هيبعت لوحده.')
                    : telegram
                      ? t('البوت متظبط، والرسايل بتوصل على الشات ده.')
                      : t('البوت متظبط، بس محتاج تحدد شات الإدارة عشان التنبيهات تتبعت.')}
                </small>
              </label>
            </div>

            <div className="settings-inline">
              <button
                type="button"
                className="settings-secondary"
                onClick={saveTelegram}
                disabled={saving === 'telegram'}
              >
                {saving === 'telegram' ? t('بيحفظ...') : t('حفظ شات تيليجرام')}
              </button>
              <button type="button" className="settings-secondary" onClick={testAlert} disabled={testing}>
                {testing ? t('بنبعت...') : t('ابعت إشعار تجربة')}
              </button>
              <small className="settings-note">
                {t('بيتبعت على القنوات المتظبطة، عشان تتأكد إن الإشعارات بتوصلك.')}
              </small>
            </div>
          </>
        )}
      </section>

      <AdminBroadcast />
    </div>
  )
}
