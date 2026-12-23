import { useEffect, useState } from 'react'
import { onIntroPlaying } from '../lib/introAudio'

/* الآية بتظهر مع التلاوة وبتختفي أول ما الصوت يقف */
function IntroVerse() {
  const [playing, setPlaying] = useState(false)

  useEffect(() => onIntroPlaying(setPlaying), [])

  return (
    <div className={playing ? 'intro-verse on' : 'intro-verse'} aria-hidden={!playing}>
      <p className="intro-verse-text">﴿ وَإِذَا مَرِضْتُ فَهُوَ يَشْفِينِ ﴾</p>
      <span className="intro-verse-from">سورة الشعراء · بصوت الشيخ ياسر الدوسري</span>
    </div>
  )
}

export default IntroVerse
