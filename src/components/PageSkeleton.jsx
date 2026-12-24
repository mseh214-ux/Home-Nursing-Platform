import { useLang } from '../i18n'
import Navbar from './Navbar'

/* هيكل خفيف بيظهر لحظة ما صفحة لسه بتتحمّل: النافبار + بلوكات رمادية.
   الهدف إن التنقّل ما يعرضش شاشة بيضا، والهيدر يفضل ثابت في مكانه. */
export function PageSkeleton() {
  const { lang } = useLang()
  return (
    <div className="app skeleton-page" dir={lang === 'ar' ? 'rtl' : 'ltr'} lang={lang}>
      <Navbar />
      <main className="skeleton-main" aria-hidden="true">
        <div className="skeleton-bar skeleton-bar--title" />
        <div className="skeleton-bar" />
        <div className="skeleton-bar skeleton-bar--short" />
        <div className="skeleton-card" />
        <div className="skeleton-card" />
      </main>
    </div>
  )
}

/* بلوك خفيف لقسم واحد جوه الصفحة الرئيسية */
export function SectionSkeleton() {
  return (
    <div className="skeleton-section" aria-hidden="true">
      <div className="skeleton-bar skeleton-bar--title" />
      <div className="skeleton-bar" />
      <div className="skeleton-bar skeleton-bar--short" />
    </div>
  )
}

export default PageSkeleton
