import { useEffect, useRef } from 'react'
import { setIntroPlaying } from '../lib/introAudio'

/* آية "وإذا مرضت فهو يشفين" بصوت الشيخ ياسر الدوسري.
   بتشتغل مرة واحدة مع دخول الموقع، ومفيش لها زرار.
   المتصفحات بتمنع الصوت قبل أي لمسة من الزائر، فلو اتمنع بيشتغل
   مع أول لمسة في أي حتة في الصفحة. */

const KEY = 'medcare-intro-played'
const VOLUME = 0.62

export default function IntroAudio() {
  const audioRef = useRef(null)

  useEffect(() => {
    const el = audioRef.current
    if (!el) return

    try {
      if (sessionStorage.getItem(KEY) === '1') return
    } catch {
      /* private mode: fall through and just play */
    }

    el.volume = 0

    const fade = () => {
      const step = () => {
        if (el.paused) return
        if (el.volume < VOLUME) {
          el.volume = Math.min(VOLUME, el.volume + 0.06)
          window.requestAnimationFrame(step)
        }
      }
      step()
    }

    const onPlay = () => setIntroPlaying(true)
    const onStop = () => setIntroPlaying(false)

    el.addEventListener('play', onPlay)
    el.addEventListener('playing', onPlay)
    el.addEventListener('pause', onStop)
    el.addEventListener('ended', onStop)

    const markDone = () => {
      try { sessionStorage.setItem(KEY, '1') } catch { /* private mode */ }
      document.removeEventListener('pointerdown', onGesture)
      document.removeEventListener('keydown', onGesture)
      document.removeEventListener('touchstart', onGesture)
    }

    const play = () => {
      el.play().then(() => {
        markDone()
        fade()
      }).catch(() => {
        /* blocked until the visitor interacts */
      })
    }

    function onGesture() {
      if (!el.paused) return
      play()
    }

    play()
    document.addEventListener('pointerdown', onGesture, { passive: true })
    document.addEventListener('keydown', onGesture, { passive: true })
    document.addEventListener('touchstart', onGesture, { passive: true })

    return () => {
      el.removeEventListener('play', onPlay)
      el.removeEventListener('playing', onPlay)
      el.removeEventListener('pause', onStop)
      el.removeEventListener('ended', onStop)
      setIntroPlaying(false)
      document.removeEventListener('pointerdown', onGesture)
      document.removeEventListener('keydown', onGesture)
      document.removeEventListener('touchstart', onGesture)
    }
  }, [])

  return <audio ref={audioRef} src="/audio/sharh.mp3" preload="auto" playsInline hidden />
}
