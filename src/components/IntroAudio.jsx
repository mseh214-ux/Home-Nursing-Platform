import { useEffect, useRef, useState } from 'react'
import { useLang } from '../i18n'

/* آية "وإذا مرضت فهو يشفين" بصوت الشيخ ياسر الدوسري.
   المتصفحات بتمنع الصوت قبل أي لمسة من الزائر، فالملف بيحاول يشغّل
   أول ما الصفحة تفتح، ولو اتمنع بيشتغل مع أول لمسة في أي حتة. */

const KEY = 'medcare-intro-audio'
const VOLUME = 0.62

export default function IntroAudio() {
  const { lang } = useLang()
  const ar = lang !== 'en'
  const audioRef = useRef(null)
  const [on, setOn] = useState(false)
  const [invite, setInvite] = useState(true)

  useEffect(() => {
    const el = audioRef.current
    if (!el) return

    let blocked = false
    try {
      blocked = localStorage.getItem(KEY) === 'off'
    } catch {
      blocked = false
    }
    if (blocked) {
      setInvite(false)
      return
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

    const play = () => {
      el.play().then(() => {
        setOn(true)
        setInvite(false)
        fade()
      }).catch(() => {
        setOn(false)
      })
    }

    const onGesture = () => {
      if (!el.paused) return
      play()
    }

    const onEnded = () => setOn(false)

    el.addEventListener('ended', onEnded)
    play()
    document.addEventListener('pointerdown', onGesture, { passive: true })
    document.addEventListener('keydown', onGesture, { passive: true })
    document.addEventListener('touchstart', onGesture, { passive: true })

    return () => {
      el.removeEventListener('ended', onEnded)
      document.removeEventListener('pointerdown', onGesture)
      document.removeEventListener('keydown', onGesture)
      document.removeEventListener('touchstart', onGesture)
    }
  }, [])

  const toggle = () => {
    const el = audioRef.current
    if (!el) return
    if (el.paused) {
      el.volume = VOLUME
      el.play().then(() => {
        setOn(true)
        setInvite(false)
        try { localStorage.setItem(KEY, 'on') } catch { /* private mode */ }
      }).catch(() => setOn(false))
    } else {
      el.pause()
      setOn(false)
      try { localStorage.setItem(KEY, 'off') } catch { /* private mode */ }
    }
  }

  return (
    <div className={'intro-audio' + (invite ? ' invite' : '')}>
      <audio ref={audioRef} src="/audio/sharh.mp3" preload="auto" playsInline />
      <button
        type="button"
        className={'intro-audio-btn' + (on ? ' playing' : '')}
        onClick={toggle}
        aria-label={on ? (ar ? 'إيقاف الصوت' : 'Mute') : (ar ? 'تشغيل الصوت' : 'Play audio')}
        title={on ? (ar ? 'إيقاف الصوت' : 'Mute') : (ar ? 'تشغيل الصوت' : 'Play audio')}
      >
        {on ? (
          <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
            <path d="M4 9.5v5h3.2L12 18.5v-13L7.2 9.5H4z" fill="currentColor" />
            <path d="M15.2 8.6a4.6 4.6 0 0 1 0 6.8M17.7 6.2a8 8 0 0 1 0 11.6" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
          </svg>
        ) : (
          <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
            <path d="M4 9.5v5h3.2L12 18.5v-13L7.2 9.5H4z" fill="currentColor" />
            <path d="M15.6 9.6l4.4 4.8M20 9.6l-4.4 4.8" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
          </svg>
        )}
      </button>
    </div>
  )
}
