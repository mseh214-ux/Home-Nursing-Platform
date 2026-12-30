import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './fonts.css'
import './index.css'
import './theme-colors.css'
import App from './App.jsx'
import { installErrorLogging } from './lib/errorLog'
import { installDisplaySync } from './lib/display'
import { scheduleSplashDismiss } from './lib/splash'
import { installRouter } from './lib/router'
import { installPrefetch } from './lib/prefetch'

/* كل خطأ في الصفحة أو نداء فاشل بيتسجل في مراقبة النظام */
installErrorLogging()

/* المظهر بيتظبط من الاختيار المحفوظ أو من نظام التليفون، وبيتحدّث لو النظام
   اتغير والصفحة مفتوحة */
installDisplaySync()

/* التنقّل داخل الموقع من غير تحميل صفحة جديدة + تحميل مسبق لحزم الصفحات */
installRouter()
installPrefetch()

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

/* شاشة الافتتاح بتتشال بعد أول رسم، مع حد أدنى قصير للعرض */
scheduleSplashDismiss()




/* the app is installable: register the service worker behind the built site */
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {
      /* install prompt still works without offline caching */
    })
  })
}
