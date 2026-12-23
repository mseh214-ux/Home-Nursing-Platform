import { useEffect, useState } from 'react'
import { useLang } from '../i18n'
import Navbar from './Navbar'
import BackHome from './BackHome'
import Footer from './Footer'
import BottomBar from './BottomBar'
import ChatBot from './ChatBot'
import { toast } from '../lib/toast'
import { currentSession, onAuthChange, signOutAccount, accountName, accountPhone, deleteAccount } from '../lib/auth'
import { myAccountStatus } from '../lib/accounts'
import { myBookings } from '../lib/bookings'
import ProfileCard from './ProfileCard'
import { fetchProfile } from '../lib/profile'
import DashboardShell from './account/DashboardShell'
import BookingsSection from './account/BookingsSection'
import NotificationsSection from './account/NotificationsSection'
import SupportSection from './account/SupportSection'
import SettingsSection from './account/SettingsSection'
import SoonSection from './account/SoonSection'
import MedicalSection from './account/MedicalSection'
import { sectionBySlug } from './account/sections'

function AccountPage() {
  const { t, lang } = useLang()
  const ar = lang === 'ar'
  const [session, setSession] = useState(null)
  const [ready, setReady] = useState(false)
  const [blocked, setBlocked] = useState(false)
  const [bookings, setBookings] = useState([])
  const [bookingsLoading, setBookingsLoading] = useState(true)
  const [bookingsError, setBookingsError] = useState(false)

  const path = window.location.pathname.replace(/\/+$/, '')
  const slug = path.startsWith('/account/') ? path.slice('/account/'.length) : ''
  const section = slug ? sectionBySlug(slug) : null

  useEffect(() => {
    document.title = `${section ? (ar ? section.ar : section.en) : t('حسابي')} | ميدكير`
  }, [ar, slug])

  useEffect(() => {
    currentSession()
      .then(async (s) => {
        setSession(s)
        /* حساب موقوف بيتقفل على طول، حتى لو الجلسة كانت محفوظة */
        if (s && (await myAccountStatus()) === 'stopped') {
          await signOutAccount()
          setSession(null)
          setBlocked(true)
        }
      })
      .catch(() => {})
      .finally(() => setReady(true))
    return onAuthChange(setSession)
  }, [])

  const user = session && session.user
  const [profileName, setProfileName] = useState('')

  useEffect(() => {
    if (!user) {
      setBookings([])
      setBookingsLoading(false)
      return
    }
    let alive = true
    setBookingsLoading(true)
    myBookings()
      .then((rows) => {
        if (alive) setBookings(rows)
      })
      .catch(() => {
        if (alive) setBookingsError(true)
      })
      .finally(() => {
        if (alive) setBookingsLoading(false)
      })
    return () => {
      alive = false
    }
  }, [user && user.id])

  const signOut = async () => {
    await signOutAccount()
    setSession(null)
    toast.success(t('تم تسجيل الخروج'), '')
  }

  const removeAccount = async () => {
    await deleteAccount()
    setSession(null)
    toast.success(t('تم حذف حسابك'), '')
  }

  /* the greeting uses the name from the profile, which is the one typed when
     the account was created */
  useEffect(() => {
    let alive = true
    if (!user) {
      setProfileName('')
      return () => { alive = false }
    }
    fetchProfile(user.id)
      .then((row) => {
        if (alive && row && row.full_name) setProfileName(row.full_name)
      })
      .catch(() => {})
    return () => { alive = false }
  }, [user && user.id])

  const content = () => {
    if (blocked) {
      return (
        <div className="acc-blocked">
          <h2>{ar ? 'الحساب ده موقوف' : 'This account is stopped'}</h2>
          <p>
            {ar
              ? 'مش قادر تستخدم حسابك دلوقتي. كلمنا على واتساب الموقع وبنشوف المشكلة.'
              : 'You cannot use this account right now. Message us on the site WhatsApp and we will sort it out.'}
          </p>
        </div>
      )
    }
    if (!section) return <ProfileCard user={user} ar={ar} />
    if (section.slug === 'personal') return <ProfileCard user={user} ar={ar} />
    if (section.slug === 'bookings') {
      return (
        <BookingsSection
          bookings={bookings}
          loading={bookingsLoading}
          error={bookingsError}
          ar={ar}
          user={user}
        />
      )
    }
    if (section.slug === 'medical') return <MedicalSection user={user} ar={ar} />
    if (section.slug === 'notifications') {
      return <NotificationsSection bookings={bookings} loading={bookingsLoading} ar={ar} />
    }
    if (section.slug === 'support') {
      return <SupportSection user={user} ar={ar} phone={accountPhone(user)} />
    }
    if (section.slug === 'settings') {
      return <SettingsSection user={user} ar={ar} onSignOut={signOut} />
    }
    return <SoonSection section={section} ar={ar} />
  }

  return (
    <div className="app" dir={ar ? 'rtl' : 'ltr'} lang={lang}>
      <Navbar />

      {ready && !user && (
        <main className="account-page">
          <BackHome />
          <section className="account-card">
            <h1>{t('حسابك في ميدكير')}</h1>
            <p className="account-note">
              {t('اعمل حساب عشان تتابع طلباتك وتشوف تاريخك، أو ادخل لو عندك حساب.')}
            </p>
            <ul className="account-perks">
              <li>{t('تابع كل طلباتك وحالة كل زيارة في مكان واحد.')}</li>
              <li>{t('بياناتك ومقاساتك وملف المريض محفوظة، فالحجز التاني بيبقى أسرع.')}</li>
              <li>{t('تعرف مواعيدك الجاية وتقدر تلغي أو تأجل من غير مكالمات.')}</li>
            </ul>
            <div className="account-actions">
              <a className="main-button" href="/signup">{t('إنشاء حساب')}</a>
              <a className="account-ghost" href="/login">{t('تسجيل الدخول')}</a>
            </div>
          </section>
        </main>
      )}

      {ready && user && section && section.slug === 'bookings' && (
        <main className="dash dash-solo dash-flat">
          <div className="dash-content">
            <a className="dash-back" href="/account">
              <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                <path d="M9.3 6.3 8 7.6l4.4 4.4L8 16.4l1.3 1.3L15 12z" fill="currentColor" />
              </svg>
              {t('رجوع لحسابي')}
            </a>
            {content()}
          </div>
        </main>
      )}

      {ready && user && !(section && section.slug === 'bookings') && (
        <DashboardShell
          name={profileName || accountName(user)}
          ar={ar}
          onSignOut={signOut}
          onDeleteAccount={removeAccount}
        >
          {content()}
        </DashboardShell>
      )}

      <Footer />
      <BottomBar />
      <ChatBot />
    </div>
  )
}

export default AccountPage
