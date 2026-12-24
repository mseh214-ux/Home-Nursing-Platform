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
import { currentSession, onAuthChange, signOutAccount, accountName } from '../lib/auth'
import { supabase } from '../lib/supabase.js'

function OptionGroup({ value, onChange, options }) {
  return (
    <div className="settings-options">
      {options.map((o) => (
        <button
          type="button"
          key={o.value}
          className={value === o.value ? 'nav-option active' : 'nav-option'}
          onClick={() => onChange(o.value)}
        >
          <span className="nav-option-dot" aria-hidden="true" />
          <span className="nav-option-text">{o.label}</span>
        </button>
      ))}
    </div>
  )
}

function SettingsPage() {
  const { t, lang, setLang } = useLang()
  const ar = lang === 'ar'
  const [dark, setDark] = useState(
    () => document.documentElement.getAttribute('data-theme') === 'dark'
  )
  const [installPrompt, setInstallPrompt] = useState(null)
  const [appDevices, setAppDevices] = useState(null)
  const [large, setLarge] = useState(
    () => document.documentElement.getAttribute('data-fontsize') === 'large'
  )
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

  const applyFontSize = (isLarge) => {
    setLarge(isLarge)
    if (isLarge) document.documentElement.setAttribute('data-fontsize', 'large')
    else document.documentElement.removeAttribute('data-fontsize')
    try {
      localStorage.setItem('medcare-fontsize', isLarge ? 'large' : 'normal')
    } catch (e) {
      /* storage blocked, size still applies for this visit */
    }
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

  const applyTheme = (next) => {
    setDark(next)
    document.documentElement.setAttribute('data-theme', next ? 'dark' : 'light')
    try {
      localStorage.setItem('medcare-theme', next ? 'dark' : 'light')
    } catch (e) {
      /* storage blocked, theme still applies for this visit */
    }
  }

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

  const signOut = async () => {
    await signOutAccount()
    setSession(null)
    toast.success(t('تم تسجيل الخروج'), '')
  }

  /* Every settings group is one entry here. To add a new one, add an object:
     { id, icon, title, render }, and it shows up as its own card. */
  const sections = [
    {
      id: 'account',
      title: t('حسابي'),
      render: () =>
        session ? (
          <>
            <p className="settings-note">
              {accountName(session.user)
                ? `${accountName(session.user)} · ${session.user.email}`
                : session.user.email}
            </p>
            <div className="settings-links">
              <a href="/account">{t('صفحة الحساب')}</a>
            </div>
          </>
        ) : (
          <div className="settings-links">
            <a href="/signup">{t('إنشاء حساب')}</a>
            <a href="/login">{t('تسجيل الدخول')}</a>
          </div>
        ),
    },
    {
      id: 'theme',
      icon: dark ? <SunIcon /> : <MoonIcon />,
      title: t('المظهر'),
      render: () => (
        <OptionGroup
          value={dark ? 'dark' : 'light'}
          onChange={(v) => applyTheme(v === 'dark')}
          options={[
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
          value={lang}
          onChange={setLang}
          options={[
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
          value={large ? 'large' : 'normal'}
          onChange={(v) => applyFontSize(v === 'large')}
          options={[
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
      </main>

      <Footer />
      <BottomBar />
      <ChatBot />
    </div>
  )
}

export default SettingsPage
