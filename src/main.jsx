import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import { logVisit } from './lib/visits'
import { installErrorLogging } from './lib/errorLog'

/* كل خطأ في الصفحة أو نداء فاشل بيتسجل في مراقبة النظام */
installErrorLogging()

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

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
