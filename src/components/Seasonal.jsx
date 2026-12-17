import { useLang } from '../i18n'

/* موسمي: بدّل الرقم لأي تاريخ تاني، أو خلي SHOW = false وتختفي كل حاجة */
const SHOW = true
const UNTIL = new Date('2027-01-08T00:00:00')

const on = () => SHOW && new Date() < UNTIL

const FLAKES = Array.from({ length: 18 }, (_, i) => {
  const seed = (i * 137) % 100
  return {
    left: (seed * 5.4) % 100,
    size: 5 + (seed % 5),
    delay: -((seed % 11) * 1.4),
    dur: 13 + (seed % 9),
    drift: seed % 2 ? 1 : -1,
  }
})

export function SeasonalBar() {
  const { lang } = useLang()
  if (!on()) return null
  const ar = lang !== 'en'
  return (
    <div className="season-bar" dir={ar ? 'rtl' : 'ltr'}>
      <span className="season-spark" aria-hidden="true">✦</span>
      <span className="season-txt">
        {ar ? 'كل عام وأنتم بخير، ورعايتنا معاكم طول السنة' : 'Season’s greetings from Medcare'}
      </span>
      <span className="season-spark" aria-hidden="true">✦</span>
    </div>
  )
}

export function SeasonalSnow() {
  if (!on()) return null
  return (
    <div className="season-snow" aria-hidden="true">
      {FLAKES.map((f, i) => (
        <span
          key={i}
          style={{
            left: f.left + '%',
            width: f.size,
            height: f.size,
            animationDelay: f.delay + 's',
            animationDuration: f.dur + 's',
            '--drift': f.drift * 40 + 'px',
          }}
        />
      ))}
    </div>
  )
}

export function SeasonalHero() {
  if (!on()) return null
  return (
    <div className="season-hero" aria-hidden="true">
      <svg className="season-tree" viewBox="0 0 120 150" fill="none">
        <path d="M60 8l9 14H51l9-14z" fill="#e8b64c" />
        <path d="M60 26L96 78H24L60 26z" fill="#0f7a5f" />
        <path d="M60 58L104 112H16L60 58z" fill="#128a6a" />
        <path d="M60 90L112 140H8L60 90z" fill="#0f7a5f" />
        <rect x="54" y="138" width="12" height="12" rx="2" fill="#8a5a3b" />
        <circle cx="60" cy="46" r="4" fill="#f6d47c" />
        <circle cx="42" cy="70" r="3.4" fill="#fdf3d6" />
        <circle cx="78" cy="70" r="3.4" fill="#f6d47c" />
        <circle cx="60" cy="86" r="3.4" fill="#fdf3d6" />
        <circle cx="34" cy="104" r="3.4" fill="#f6d47c" />
        <circle cx="86" cy="104" r="3.4" fill="#fdf3d6" />
        <circle cx="52" cy="122" r="3.4" fill="#f6d47c" />
        <circle cx="74" cy="126" r="3.4" fill="#fdf3d6" />
      </svg>
      <span className="season-star season-star-1">✦</span>
      <span className="season-star season-star-2">✦</span>
      <span className="season-star season-star-3">✦</span>
    </div>
  )
}
