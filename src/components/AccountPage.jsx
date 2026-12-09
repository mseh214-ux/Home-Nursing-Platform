import { useEffect, useState } from 'react'
import { useLang } from '../i18n'
import Navbar from './Navbar'
import Footer from './Footer'
import BottomBar from './BottomBar'
import ChatBot from './ChatBot'
import { toast } from '../lib/toast'
import { readLastRequests } from '../lib/lastRequest'
import { currentSession, onAuthChange, signOutAccount } from '../lib/auth'
import ProfileCard from './ProfileCard'

function AccountPage() {
  const { t, lang } = useLang()
  const ar = lang === 'ar'
  const [session, setSession] = useState(null)
  const [ready, setReady] = useState(false)
  const [requests] = useState(() => readLastRequests())

  useEffect(() => {
    document.title = `${t('حسابي')} | ميدكير`
  }, [ar])

  useEffect(() => {
    currentSession()
      .then((s) => setSession(s))
      .catch(() => {})
      .finally(() => setReady(true))
    return onAuthChange(setSession)
  }, [])

  const signOut = async () => {
    await signOutAccount()
    setSession(null)
    toast.success(t('تم تسجيل الخروج'), '')
  }

  const user = session && session.user

  return (
    <div className="app" dir={ar ? 'rtl' : 'ltr'} lang={lang}>
      <Navbar />

      <main className="account-page">
        {!ready && <p className="account-note">{t('لحظة...')}</p>}

        {ready && !user && (
          <section className="account-card">
            <h1>{t('حسابك في ميدكير')}</h1>
            <p className="account-note">
              {t('اعمل حساب عشان تتابع طلباتك وتشوف تاريخك، أو ادخل لو عندك حساب.')}
            </p>
            <div className="account-actions">
              <a className="main-button" href="/signup">{t('إنشاء حساب')}</a>
              <a className="account-ghost" href="/login">{t('تسجيل الدخول')}</a>
            </div>
          </section>
        )}

        {ready && user && (
          <>
            <ProfileCard user={user} ar={ar} />

            <section className="account-card account-session">
              <button type="button" className="settings-danger" onClick={signOut}>
                {t('تسجيل الخروج')}
              </button>
            </section>
          </>
        )}

        {requests.length > 0 && (
          <section className="account-card">
            <h2>{t('طلباتي على الجهاز')}</h2>
            <ul className="account-requests">
              {requests.map((item) => (
                <li key={item.code}>
                  <span className="account-code" dir="ltr">{item.code}</span>
                  {item.name && <span className="account-rname">{item.name}</span>}
                  <a href={`/track?code=${encodeURIComponent(item.code)}`}>{t('تابع')}</a>
                </li>
              ))}
            </ul>
          </section>
        )}
      </main>

      <Footer />
      <BottomBar />
      <ChatBot />
    </div>
  )
}

export default AccountPage
