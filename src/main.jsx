import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './fonts.css'
import './index.css'
import App from './App.jsx'
import { logVisit } from './lib/visits'
import { installErrorLogging } from './lib/errorLog'
import { scheduleSplashDismiss } from './lib/splash'

/* كل خطأ في الصفحة أو نداء فاشل بيتسجل في مراقبة النظام */
installErrorLogging()

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

/* شاشة الافتتاح بتتشال بعد أول رسم، مع حد أدنى قصير للعرض */
scheduleSplashDismiss()

/* الشاشة المولّدة وقت البناء بتتشال بعد أول رسم للتطبيق (إطارين: الرسم
   نفسه وبعده) عشان ما تسبقش المحتوى وما تفضلش فوقه */
requestAnimationFrame(() => {
  requestAnimationFrame(() => {
    const boot = document.getElementById('boot')
    if (boot) boot.remove()
  })
})

/* one row per page opened, sent when the browser is idle */
logVisit(window.location.pathname)

/* the app is installable: register the service worker behind the built site */
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {
      /* install prompt still works without offline caching */
    })
  })
}
