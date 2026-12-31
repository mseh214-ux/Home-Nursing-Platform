import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import generateSeo from './scripts/seo.mjs'

/* writes the per-service HTML files, sitemap.xml and robots.txt after the
   bundle lands in dist, so the plain `vite build` a host runs is enough */
function seoPages() {
  return {
    name: 'medcare-seo-pages',
    closeBundle: {
      order: 'post',
      async handler() {
        await generateSeo()
      },
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), seoPages()],
  /* manifest بيربط كل أصل بالملف اللي طلع في البناء، فالـHTML المولّد
     بيشاور على الصور الصح مهما اتغير الـhash */
  /* التقسيم الافتراضي أحسن: كل صفحة بتحمّل اللي تحتاجه بس. تجميع الحزم في
     ملفات كبيرة زوّد حجم الجافاسكريبت على الرئيسية من 302 لـ546 كيلو، فاتشال. */
  build: { manifest: true },
  /* وقت البناء بيتحط في الكود، فمراقبة النظام تقدر تقول النسخة الشغالة إمتى */
  define: {
    __BUILD_TIME__: JSON.stringify(new Date().toISOString()),
  },
})
