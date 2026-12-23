import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import { logVisit } from './lib/visits'
import { scheduleSplashDismiss } from './lib/splash'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

/* one row per page opened, sent when the browser is idle */
logVisit(window.location.pathname)

/* شاشة الافتتاح بتتقفل بعد أول رسم، بعد ما حركتها تخلص */
requestAnimationFrame(() => requestAnimationFrame(() => scheduleSplashDismiss(2250)))

/* the app is installable: register the service worker behind the built site */
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {
      /* install prompt still works without offline caching */
    })
  })
}
