import { useEffect, useState } from 'react'
import { useLang } from '../i18n'
import { onIntroPlaying, toggleIntroAudio } from '../lib/introAudio'

/* بطاقة الآية: ظاهرة دايمًا، والصوت بيتشغل بس من الزرار اللي جواها */
function IntroVerse() {
  const { lang } = useLang()
  const ar = lang === 'ar'
  const [playing, setPlaying] = useState(false)

  useEffect(() => onIntroPlaying(setPlaying), [])

  return (
    <div className="intro-verse on">
      <p className="intro-verse-text">﴿ وَإِذَا مَرِضْتُ فَهُوَ يَشْفِينِ ﴾</p>
      <span className="intro-verse-from">سورة الشعراء · بصوت الشيخ ياسر الدوسري</span>
      <button
        type="button"
        className="intro-verse-play"
        onClick={toggleIntroAudio}
        aria-pressed={playing}
        aria-label={
          playing
            ? ar ? 'إيقاف تلاوة الآية' : 'Stop the verse recitation'
            : ar ? 'تشغيل تلاوة الآية' : 'Play the verse recitation'
        }
      >
        {playing ? (ar ? 'إيقاف التلاوة' : 'Stop') : (ar ? 'تشغيل التلاوة' : 'Play')}
      </button>
    </div>
  )
}

export default IntroVerse
