import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './fonts.css'
import './index.css'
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

/* لو حزمة صفحة فشلت في التحميل (نشر جديد غيّر أسماء الملفات والصفحة كانت
   مفتوحة، أو الشبكة قطعت في نص التحميل)، بنعيد تحميل الصفحة مرة واحدة بس
   عشان تاخد النسخة الجديدة بدل ما تفضل واقفة على السكلتون. */
window.addEventListener('vite:preloadError', () => {
  let retry = false
  try {
    retry = !sessionStorage.getItem('medcare-chunk-retry')
    if (retry) sessionStorage.setItem('medcare-chunk-retry', '1')
  } catch (error) {
    retry = false
  }
  if (retry) window.location.reload()
})

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

/* شاشة الافتتاح بتتشال بعد أول رسم، مع حد أدنى قصير للعرض */
scheduleSplashDismiss()

/* التطبيق اشتغل: بنصفّر عدّادات إعادة التحميل عشان النشر الجاي يقدر يعمل
   محاولة تانية من غير ما الزائر يعلق في لوب */
try {
  sessionStorage.removeItem('medcare-chunk-retry')
  sessionStorage.removeItem('medcare-boot-retry')
} catch (error) {
  /* التخزين مقفول: مفيش حاجة نعملها */
}




/* the app is installable: register the service worker behind the built site */
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {
      /* install prompt still works without offline caching */
    })
  })
}
