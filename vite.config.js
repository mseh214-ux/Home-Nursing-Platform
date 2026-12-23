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
  /* وقت البناء بيتحط في الكود، فمراقبة النظام تقدر تقول النسخة الشغالة إمتى */
  define: {
    __BUILD_TIME__: JSON.stringify(new Date().toISOString()),
  },
})
