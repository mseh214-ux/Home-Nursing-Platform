import { useLang } from '../i18n'

export function SunIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <circle cx="12" cy="12" r="4.4" fill="currentColor" />
      <g stroke="currentColor" strokeWidth="1.9" strokeLinecap="round">
        <path d="M12 2.6v2.2M12 19.2v2.2M2.6 12h2.2M19.2 12h2.2" />
        <path d="M5.4 5.4l1.6 1.6M17 17l1.6 1.6M18.6 5.4L17 7M7 17l-1.6 1.6" />
      </g>
    </svg>
  )
}

export function MoonIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path
        d="M20.5 14.3a8.5 8.5 0 0 1-10.8-10.8 8.6 8.6 0 1 0 10.8 10.8z"
        fill="currentColor"
      />
    </svg>
  )
}

export function GearIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <g fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
        <circle cx="12" cy="12" r="3.1" />
        <path d="M12 3.3l1.5 2.2 2.6-.7.6 2.7 2.5 1.2-1.2 2.4 1.2 2.4-2.5 1.2-.6 2.7-2.6-.7L12 20.7l-1.5-2.2-2.6.7-.6-2.7L4.8 15.3 6 12.9 4.8 10.5l2.5-1.2.6-2.7 2.6.7L12 3.3z" />
      </g>
    </svg>
  )
}

export function GlobeIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <g fill="none" stroke="currentColor" strokeWidth="1.8">
        <circle cx="12" cy="12" r="9" />
        <path d="M3.5 9h17M3.5 15h17" />
        <path d="M12 3c2.5 2.6 3.8 5.7 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.7-3.8-9S9.5 5.6 12 3z" />
      </g>
    </svg>
  )
}

export function Chevron({ open }) {
  return (
    <span className={open ? 'nav-chevron open' : 'nav-chevron'} aria-hidden="true">
      <svg viewBox="0 0 24 24" focusable="false">
        <path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </span>
  )
}

/* The settings row in the menu: opens the settings page. */
function NavSettings() {
  const { t } = useLang()

  return (
    <div className="nav-settings">
      <a href="/settings" className="nav-settings-toggle">
        <span className="nav-setting-icon"><GearIcon /></span>
        <span className="nav-setting-text">{t('الإعدادات')}</span>
      </a>
    </div>
  )
}

export default NavSettings
