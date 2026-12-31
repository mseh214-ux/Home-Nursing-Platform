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
  build: {
    manifest: true,
    /* ريكت وسوبابيز في ملفين ثابتين بدل ما يتقسموا على حزم صغيرة كتير،
       فالموبايل بيعمل طلبات أقل على نت بطيء */
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return undefined
          if (id.includes('@supabase')) return 'supabase'
          if (id.includes('react')) return 'react'
          return 'vendor'
        },
      },
    },
  },
  /* وقت البناء بيتحط في الكود، فمراقبة النظام تقدر تقول النسخة الشغالة إمتى */
  define: {
    __BUILD_TIME__: JSON.stringify(new Date().toISOString()),
  },
})
