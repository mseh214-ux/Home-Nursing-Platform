import { useEffect, useState } from 'react'
import { useLang } from '../i18n'
import { getSiteConfig, waHref } from '../lib/siteSettings'
import Navbar from './Navbar'
import BackHome from './BackHome'
import Footer from './Footer'
import BottomBar from './BottomBar'
import ChatBot from './ChatBot'
import { SunIcon, MoonIcon, GlobeIcon } from './NavSettings'
import { toast } from '../lib/toast'
import { readLastRequests, readLastRequest, clearLastRequests } from '../lib/lastRequest'
import { pushSupported, currentPushSubscription, enablePatientPush, disablePush, resaveSubscription } from '../lib/push'
import { currentSession, onAuthChange } from '../lib/auth'
import { setThemePref, useTheme, fontPref, setFontPref } from '../lib/display'
import { supabase } from '../lib/supabase.js'

/* خيارات المجموعة في سطر واحد أفقي، بنفس شكل الشرائح المختارة في الموقع */
function OptionGroup({ value, onChange, options }) {
  return (
    <div className="settings-options">
      {options.map((o) => (
        <button
          type="button"
          key={o.value}
          className={value === o.value ? 'shift-option selected' : 'shift-option'}
          aria-pressed={value === o.value}
          onClick={() => onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

function SettingsPage() {
  const { t, lang, setLang, langPref } = useLang()
  const ar = lang === 'ar'
  const { pref: themeChoice, theme } = useTheme()
  const dark = theme === 'dark'
  const [installPrompt, setInstallPrompt] = useState(null)
  const [appDevices, setAppDevices] = useState(null)
  const [fontChoice, setFontChoice] = useState(fontPref)
  const [pushOn, setPushOn] = useState(false)
  const [savedCount, setSavedCount] = useState(() => readLastRequests().length)
  const [session, setSession] = useState(null)

  useEffect(() => {
    currentSession().then(setSession).catch(() => {})
    return onAuthChange(setSession)
  }, [])

  useEffect(() => {
    currentPushSubscription()
      .then((sub) => {
        setPushOn(Boolean(sub) && Notification.permission === 'granted')
        /* links this browser to the signed-in admin so alerts are not doubled */
        if (sub && session) resaveSubscription()
      })
      .catch(() => setPushOn(false))
  }, [session])

  /* الأجهزة اللي عليها التطبيق: الأدمن بس اللي بيشوفها ويحدد أي جهاز يستقبل
     إشعارات الإدارة. الدالة بترفض غير الأدمن، فبنسكت لو رجعت خطأ. */
  useEffect(() => {
    if (!supabase) return undefined
    let alive = true
    supabase
      .rpc('admin_app_devices')
      .then(({ data, error }) => {
        if (!alive || error) return
        setAppDevices(Array.isArray(data) ? data : [])
      })
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [session])

  const setDeviceRole = async (id, admin) => {
    try {
      const { data, error } = await supabase.rpc('admin_set_app_device_role', { p_id: id, p_admin: admin })
      if (error) throw error
      setAppDevices(Array.isArray(data) ? data : [])
      toast.success(ar ? 'اتحدّث جهاز التطبيق' : 'App device updated', '')
    } catch (e) {
      toast.error(ar ? 'مقدرناش نحدّث الجهاز' : 'Could not update the device', '')
    }
  }

  const applyFontSize = (choice) => {
    setFontChoice(choice)
    setFontPref(choice)
  }

  const togglePush = async (on) => {
    try {
      if (!on) {
        await disablePush()
        setPushOn(false)
        toast.success(ar ? 'اتوقفت الإشعارات' : 'Notifications turned off', '')
        return
      }
      const last = readLastRequest()
      if (!last) {
        toast.info(
          ar ? 'احجز الأول' : 'Book first',
          ar ? 'الإشعارات بتشتغل على طلبك بعد ما تحجز' : 'Notifications work on your request once you book'
        )
        return
      }
      await enablePatientPush(last.code)
      setPushOn(true)
      toast.success(ar ? 'اشتغلت الإشعارات' : 'Notifications turned on', '')
    } catch (e) {
      toast.error(
        ar ? 'مقدرناش نشغّل الإشعارات' : 'Could not turn on notifications',
        ar ? 'اسمح بالإشعارات من إعدادات المتصفح وجرب تاني' : 'Allow notifications in your browser settings and try again'
      )
    }
  }

  const clearData = () => {
    clearLastRequests()
    setSavedCount(0)
    toast.success(ar ? 'اتمسحت الطلبات المحفوظة' : 'Saved requests cleared', '')
  }

  useEffect(() => {
    document.title = `${t('الإعدادات')} | ميدكير`
  }, [ar])

  useEffect(() => {
    const onPrompt = (e) => {
      e.preventDefault()
      setInstallPrompt(e)
    }
    const onInstalled = () => setInstallPrompt(null)
    window.addEventListener('beforeinstallprompt', onPrompt)
    window.addEventListener('appinstalled', onInstalled)
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt)
      window.removeEventListener('appinstalled', onInstalled)
    }
  }, [])

  const applyTheme = (choice) => setThemePref(choice)

  const installApp = async () => {
    if (!installPrompt) return
    installPrompt.prompt()
    try {
      const choice = await installPrompt.userChoice
      if (choice && choice.outcome === 'accepted') setInstallPrompt(null)
    } catch (e) {
      /* dismissed */
    }
  }

  /* Every settings group is one entry here. To add a new one, add an object:
     { id, icon, title, render }, and it shows up as its own card. */
  const sections = [
    {
      id: 'theme',
      icon: dark ? <SunIcon /> : <MoonIcon />,
      title: t('المظهر'),
      render: () => (
        <OptionGroup
          value={themeChoice}
          onChange={applyTheme}
          options={[
            { value: 'system', label: t('حسب النظام') },
            { value: 'light', label: t('نهاري') },
            { value: 'dark', label: t('ليلي') },
          ]}
        />
      ),
    },
    {
      id: 'lang',
      icon: <GlobeIcon />,
      title: t('اللغة'),
      render: () => (
        <OptionGroup
          value={langPref}
          onChange={setLang}
          options={[
            { value: 'system', label: t('حسب الجهاز') },
            { value: 'ar', label: t('العربية') },
            { value: 'en', label: 'English' },
          ]}
        />
      ),
    },
    {
      id: 'fontsize',
      title: t('حجم الخط'),
      render: () => (
        <OptionGroup
          value={fontChoice}
          onChange={applyFontSize}
          options={[
            { value: 'system', label: t('حسب الجهاز') },
            { value: 'normal', label: t('عادي') },
            { value: 'large', label: t('كبير') },
          ]}
        />
      ),
    },
    pushSupported() && {
      id: 'notifications',
      title: t('الإشعارات'),
      render: () => (
        <OptionGroup
          value={pushOn ? 'on' : 'off'}
          onChange={(v) => togglePush(v === 'on')}
          options={[
            { value: 'on', label: t('تشغيل') },
            { value: 'off', label: t('إيقاف') },
          ]}
        />
      ),
    },
    appDevices && appDevices.length > 0 && {
      id: 'appdevices',
      title: ar ? 'إشعارات التطبيق' : 'App notifications',
      render: () => (
        <>
          <p className="settings-note">
            {ar
              ? 'الأجهزة اللي عليها تطبيق ميدكير. فعّل الجهاز اللي معاك عشان إشعارات الإدارة توصلك على التطبيق.'
              : 'Devices with the Medcare app. Turn on the phone you carry so admin alerts reach the app.'}
          </p>
          <ul className="settings-devices">
            {appDevices.map((device) => (
              <li key={device.id} className="settings-device">
                <span className="settings-device-info">
                  <strong>{device.platform === 'android' ? (ar ? 'أندرويد' : 'Android') : device.platform}</strong>
                  <small>
                    {ar ? 'آخر ظهور: ' : 'Last seen: '}
                    {new Date(device.last_seen).toLocaleString(ar ? 'ar-EG' : 'en-GB')} · ****{device.tail}
                  </small>
                </span>
                <button
                  type="button"
                  className={device.role === 'admin' ? 'settings-device-btn on' : 'settings-device-btn'}
                  onClick={() => setDeviceRole(device.id, device.role !== 'admin')}
                >
                  {device.role === 'admin'
                    ? (ar ? 'مستقبل إشعارات الإدارة ✓' : 'Receives admin alerts ✓')
                    : (ar ? 'خلّيه يستقبل إشعارات الإدارة' : 'Receive admin alerts')}
                </button>
              </li>
            ))}
          </ul>
        </>
      ),
    },
    {
      id: 'data',
      title: t('بياناتي'),
      render: () => (
        <>
          <p className="settings-note">
            {savedCount > 0
              ? t('الطلبات المحفوظة على جهازك بتساعدك تتابعها بسرعة. تقدر تمسحها في أي وقت.')
              : t('مفيش طلبات محفوظة على جهازك.')}
          </p>
          {savedCount > 0 && (
            <button type="button" className="settings-danger" onClick={clearData}>
              {t('مسح الطلبات المحفوظة')}
            </button>
          )}
        </>
      ),
    },
    installPrompt && {
      id: 'install',
      title: t('تثبيت التطبيق'),
      render: () => (
        <button type="button" className="main-button" onClick={installApp}>
          {t('تثبيت التطبيق')}
        </button>
      ),
    },
    {
      id: 'about',
      title: t('عن ميدكير'),
      render: () => (
        <div className="settings-links">
          <a href="/rights">{t('حقوق وواجبات المريض')}</a>
          <a href="/privacy">{t('سياسة الخصوصية')}</a>
          <a href="/track">{t('متابعة الطلب')}</a>
          <a href={waHref(getSiteConfig())} target="_blank" rel="noreferrer">{t('تواصل واتساب')}</a>
          <a href="mailto:medcare048@gmail.com">medcare048@gmail.com</a>
          <span className="settings-note">© 2026 {t('ميدكير')}</span>
        </div>
      ),
    },
  ].filter(Boolean)

  return (
    <div className="app" dir={ar ? 'rtl' : 'ltr'} lang={lang}>
      <Navbar />

      <main className="settings-page">
        <BackHome />
        <h1>{t('الإعدادات')}</h1>

        {sections.map((section) => (
          <section className="settings-card" key={section.id}>
            <div className="settings-card-title">
              {section.icon && <span className="nav-setting-icon">{section.icon}</span>}
              <h2>{section.title}</h2>
            </div>
            {section.render()}
          </section>
        ))}

        {/* الزرار العايم بيغطي الشرائح على الموبايل، فزرار المساعد هنا جوه الصفحة */}
        <button
          type="button"
          className="settings-assistant"
          onClick={() => window.dispatchEvent(new Event('medcare-chat-open'))}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
            <path
              d="M12 3.2c-4.9 0-8.8 3.5-8.8 7.9 0 2.4 1.2 4.5 3.1 5.9l-.8 3.3 3.6-1.6c.9.2 1.9.4 2.9.4 4.9 0 8.8-3.5 8.8-7.9S16.9 3.2 12 3.2z"
              fill="currentColor"
            />
          </svg>
          <span>{t('مساعد')}</span>
        </button>
      </main>

      <Footer />
      <BottomBar />
      <ChatBot />
    </div>
  )
}

export default SettingsPage
