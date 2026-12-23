import { useLang } from '../i18n'

/* A way back to the home page from every page that is not the home page.
   Pages that already carry their own breadcrumb or back link do not use it. */
function BackHome({ className = '' }) {
  const { t } = useLang()

  return (
    <a className={`back-home ${className}`.trim()} href="/">
      <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        <path d="M9.3 6.3 8 7.6l4.4 4.4L8 16.4l1.3 1.3L15 12z" fill="currentColor" />
      </svg>
      {t('رجوع للرئيسية')}
    </a>
  )
}

export default BackHome
