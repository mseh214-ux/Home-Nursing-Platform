import { useEffect, useRef } from 'react'
import { registerIntroAudio, setIntroPlaying } from '../lib/introAudio'

/* آية "وإذا مرضت فهو يشفين" بصوت الشيخ ياسر الدوسري.
   مفيش تشغيل تلقائي ومفيش تشغيل على أول لمسة: الصوت بيفضل ساكت
   لحد ما الزائر يدوس زرار التشغيل اللي على بطاقة الآية. */

const VOLUME = 0.62

export default function IntroAudio() {
  const audioRef = useRef(null)

  useEffect(() => {
    const el = audioRef.current
    if (!el) return

    el.volume = VOLUME
    el.pause()
    registerIntroAudio(el)

    const onPlay = () => setIntroPlaying(true)
    const onStop = () => setIntroPlaying(false)

    el.addEventListener('play', onPlay)
    el.addEventListener('playing', onPlay)
    el.addEventListener('pause', onStop)
    el.addEventListener('ended', onStop)

    return () => {
      el.removeEventListener('play', onPlay)
      el.removeEventListener('playing', onPlay)
      el.removeEventListener('pause', onStop)
      el.removeEventListener('ended', onStop)
      el.pause()
      registerIntroAudio(null)
      setIntroPlaying(false)
    }
  }, [])

  return <audio ref={audioRef} src="/audio/sharh.mp3" preload="none" playsInline hidden />
}
