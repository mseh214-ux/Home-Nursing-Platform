import { useEffect, useState } from 'react'
import { useLang } from '../i18n'
import Navbar from './Navbar'
import Footer from './Footer'
import BottomBar from './BottomBar'
import ChatBot from './ChatBot'
import { toast } from '../lib/toast'
import { readLastRequests } from '../lib/lastRequest'
import { currentSession, onAuthChange, signOutAccount, accountName, accountPhone } from '../lib/auth'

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
  const name = accountName(user)
  const phone = accountPhone(user)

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
          <section className="account-card">
            <div className="account-head">
              <span className="account-avatar" aria-hidden="true">
                {(name || user.email || '?').trim().charAt(0)}
              </span>
              <div>
                <h1>{name || t('حسابي')}</h1>
                <p className="account-note">{t('أهلًا بيك في ميدكير')}</p>
              </div>
            </div>

            <dl className="account-rows">
              {name && (
                <div>
                  <dt>{t('الاسم')}</dt>
                  <dd>{name}</dd>
                </div>
              )}
              {phone && (
                <div>
                  <dt>{t('رقم الموبايل')}</dt>
                  <dd dir="ltr">{phone}</dd>
                </div>
              )}
              <div>
                <dt>{t('البريد الإلكتروني')}</dt>
                <dd dir="ltr">{user.email}</dd>
              </div>
            </dl>

            <button type="button" className="settings-danger" onClick={signOut}>
              {t('تسجيل الخروج')}
            </button>
          </section>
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
