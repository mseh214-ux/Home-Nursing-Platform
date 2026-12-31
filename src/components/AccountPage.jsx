import { useEffect, useState } from 'react'
import { useLang } from '../i18n'
import Navbar from './Navbar'
import BackHome from './BackHome'
import Footer from './Footer'
import BottomBar from './BottomBar'
import ChatBot from './ChatBot'
import { toast } from '../lib/toast'
import {
  accountName,
  currentSession,
  deleteAccount,
  onAuthChange,
  signOutAccount,
} from '../lib/auth'
import { myAccountStatus } from '../lib/accounts'
import { myBookings } from '../lib/bookings'
import { fetchProfile } from '../lib/profile'
import { fetchMedicalFile } from '../lib/medical'
import { listMyReplies } from '../lib/myReviews'
import { myTickets } from '../lib/support'
import { unreadNotifications } from '../lib/accountData'
import ProfileCard from './ProfileCard'
import DashboardShell from './account/DashboardShell'
import OverviewSection from './account/OverviewSection'
import BookingsSection from './account/BookingsSection'
import InvoicesSection from './account/InvoicesSection'
import NotificationsSection from './account/NotificationsSection'
import SupportSection from './account/SupportSection'
import SecuritySection from './account/SecuritySection'
import FamilySection from './account/FamilySection'
import AddressesSection from './account/AddressesSection'
import FavoritesSection from './account/FavoritesSection'
import ActivitySection from './account/ActivitySection'
import MedicalSection from './account/MedicalSection'
import { SECTIONS, sectionBySlug } from './account/sections'

/* صفحة الحساب بقت لوحة تحكم كاملة: قسم لكل حاجة، والقائمة الجانبية هي
   اللي بتنقّل بينهم. الحجوزات والملف الطبي والإعدادات القديمة كلها اتجمّعت
   جوه اللوحة بدل ما تبقى صفحات متفرقة. */
function AccountPage() {
  const { t, lang } = useLang()
  const ar = lang === 'ar'

  const [session, setSession] = useState(null)
  const [ready, setReady] = useState(false)
  const [blocked, setBlocked] = useState(false)
  const [profile, setProfile] = useState(null)
  const [bookings, setBookings] = useState([])
  const [bookingsLoading, setBookingsLoading] = useState(true)
  const [bookingsError, setBookingsError] = useState(false)
  const [medical, setMedical] = useState(null)
  const [replies, setReplies] = useState([])
  const [tickets, setTickets] = useState([])
  const [unread, setUnread] = useState(0)
  const [reloadKey, setReloadKey] = useState(0)

  const path = window.location.pathname.replace(/\/+$/, '')
  const slug = path.startsWith('/account/') ? path.slice('/account/'.length) : ''
  const section = sectionBySlug(slug)
  const unknown = Boolean(slug) && !section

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
  const userId = user && user.id

  useEffect(() => {
    if (!userId) {
      setBookings([])
      setBookingsLoading(false)
      setProfile(null)
      setMedical(null)
      setReplies([])
      setTickets([])
      return
    }
    let alive = true
    setBookingsLoading(true)

    myBookings()
      .then((rows) => {
        if (alive) {
          setBookings(rows)
          setBookingsError(false)
        }
      })
      .catch(() => {
        if (alive) setBookingsError(true)
      })
      .finally(() => {
        if (alive) setBookingsLoading(false)
      })

    fetchProfile(userId)
      .then((row) => alive && setProfile(row))
      .catch(() => {})
    fetchMedicalFile(userId)
      .then((row) => alive && setMedical(row))
      .catch(() => {})
    listMyReplies()
      .then((rows) => alive && setReplies(rows))
      .catch(() => {})
    myTickets(userId)
      .then((rows) => alive && setTickets(rows))
      .catch(() => {})

    return () => {
      alive = false
    }
  }, [userId, reloadKey])

  useEffect(() => {
    setUnread(unreadNotifications({ bookings, replies, tickets }))
  }, [bookings, replies, tickets])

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

  const refresh = () => setReloadKey((key) => key + 1)

  const content = () => {
    if (unknown) {
      return (
        <section className="account-card">
          <h2>{ar ? 'القسم ده مش موجود' : 'This section does not exist'}</h2>
          <p className="account-note">
            {ar
              ? 'يمكن اللينك قديم. ارجع للوحة الملخص وهتلاقي كل الأقسام.'
              : 'The link may be old. Go back to the overview and you will find every section.'}
          </p>
          <a className="main-button" href="/account">{ar ? 'لوحة الملخص' : 'Overview'}</a>
        </section>
      )
    }

    switch (section.slug) {
      case '':
        return (
          <OverviewSection
            user={user}
            profile={profile}
            bookings={bookings}
            medical={medical}
            replies={replies}
            ar={ar}
            onChanged={refresh}
          />
        )
      case 'personal':
        return <ProfileCard user={user} ar={ar} />
      case 'addresses':
        return <AddressesSection user={user} profile={profile} ar={ar} />
      case 'family':
        return <FamilySection user={user} ar={ar} />
      case 'security':
        return (
          <SecuritySection
            user={user}
            ar={ar}
            onSignOut={signOut}
            onDeleteAccount={removeAccount}
          />
        )
      case 'medical':
        return <MedicalSection user={user} ar={ar} />
      case 'bookings':
        return (
          <BookingsSection
            bookings={bookings}
            loading={bookingsLoading}
            error={bookingsError}
            ar={ar}
            user={user}
            onChanged={refresh}
          />
        )
      case 'invoices':
        return <InvoicesSection bookings={bookings} ar={ar} />
      case 'notifications':
        return (
          <NotificationsSection
            bookings={bookings}
            replies={replies}
            tickets={tickets}
            ar={ar}
            onReadChange={setUnread}
          />
        )
      case 'favorites':
        return <FavoritesSection user={user} ar={ar} />
      case 'support':
        return <SupportSection user={user} ar={ar} phone={profile && profile.phone} />
      case 'activity':
        return <ActivitySection user={user} bookings={bookings} tickets={tickets} ar={ar} />
      default:
        return null
    }
  }

  /* كل الأقسام في القائمة الجانبية، حتى لو اللينك غلط */
  const current = section || SECTIONS[0]

  return (
    <div
      className={`app${ready && user ? ' acc-page' : ''}${ready && !user ? ' acc-gate' : ''}`}
      dir={ar ? 'rtl' : 'ltr'}
      lang={lang}
    >
      <Navbar />

      {ready && !user && (
        <main className="account-page">
          <BackHome />
          {blocked && (
            <section className="account-card acc-blocked">
              <h2>{ar ? 'الحساب ده موقوف' : 'This account is stopped'}</h2>
              <p>
                {ar
                  ? 'مش قادر تستخدم حسابك دلوقتي. كلمنا على واتساب الموقع وبنشوف المشكلة.'
                  : 'You cannot use this account right now. Message us on the site WhatsApp and we will sort it out.'}
              </p>
            </section>
          )}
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

      {ready && user && (
        <DashboardShell
          name={(profile && profile.full_name) || accountName(user)}
          email={user.email}
          avatarUrl={profile && profile.avatar_url}
          ar={ar}
          section={current}
          unread={unread}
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
