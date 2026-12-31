import { useEffect } from 'react'
import { useLang } from '../i18n'

/* هيدر موحّد للصفحات الداخلية: العنوان في نص البار، وزرار رجوع أبيض صغير
   على الشمال بنفس مقاس صفحة الشكاوى والدعم.

   - الزرار لينك حقيقي، فالفتح في تاب جديد والكيبورد شغالين عادي.
   - لو الزائر اتنقل جوه الموقع، الرجوع بيرجّعه للصفحة اللي قبلها بنفس موضع
     السكرول؛ لو فتح الصفحة على طول (من واتساب أو جوجل) بيروح للرئيسية.
   - السهم بيتقلب في الإنجليزي عشان يفضل معناه «رجوع» في الاتجاهين.
   - البار بيتعلّم على body عشان زرار الرجوع القديم في الناف بار ما يظهرش معاه. */
function PageHeader({ title, backTo = '/' }) {
  const { lang } = useLang()
  const ar = lang === 'ar'

  useEffect(() => {
    document.body.classList.add('has-page-head')
    return () => document.body.classList.remove('has-page-head')
  }, [])

  const onBack = (event) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return
    const state = window.history.state
    if (state && typeof state.medcareScroll === 'number' && window.history.length > 1) {
      event.preventDefault()
      window.history.back()
    }
  }

  return (
    <header className="page-head" dir={ar ? 'rtl' : 'ltr'}>
      <a
        className="page-head__back"
        href={backTo}
        aria-label={ar ? 'رجوع' : 'Back'}
        onClick={onBack}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
          <path d="M9.3 6.3 8 7.6l4.4 4.4L8 16.4l1.3 1.3L15 12z" fill="currentColor" />
        </svg>
      </a>

      <h1 className="page-head__title">{title}</h1>
    </header>
  )
}

export default PageHeader
