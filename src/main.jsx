import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import { logVisit } from './lib/visits'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

/* one row per page opened, sent when the browser is idle */
logVisit(window.location.pathname)

/* drop the boot loader once the first screen is painted */
function hideBootLoader() {
  document.body.classList.add('app-ready')
}

requestAnimationFrame(() => requestAnimationFrame(hideBootLoader))
window.setTimeout(hideBootLoader, 4000)

/* the app is installable: register the service worker behind the built site */
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {
      /* install prompt still works without offline caching */
    })
  })
}
