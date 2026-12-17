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
