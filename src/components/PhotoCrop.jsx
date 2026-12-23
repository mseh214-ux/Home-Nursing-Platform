import { useCallback, useEffect, useRef, useState } from 'react'
import { useLang } from '../i18n'
import { useScrollLock } from '../lib/scrollLock'

/* قص الصورة قبل الرفع: إطار مربع، الصورة جوّاه، تكبّر بالزرار أو بالسحب
   بإصبعين، وتحرّكها بالسحب. اللي بيتحفظ هو المربع بس، مش الصورة الأصلية. */

const FRAME = 260
const OUT = 512

export default function PhotoCrop({ file, onCancel, onDone, busy }) {
  const { t } = useLang()
  useScrollLock(true)
  const [src, setSrc] = useState('')
  const [size, setSize] = useState(null)
  const [zoom, setZoom] = useState(1)
  const [pan, setPan] = useState({ x: 0, y: 0 })
  const [dragging, setDragging] = useState(false)
  const [working, setWorking] = useState(false)
  const imgRef = useRef(null)
  const dragRef = useRef(null)
  const pinchRef = useRef(null)

  useEffect(() => {
    if (!file) return
    const url = URL.createObjectURL(file)
    setSrc(url)
    setZoom(1)
    setPan({ x: 0, y: 0 })
    return () => URL.revokeObjectURL(url)
  }, [file])

  const baseScale = size ? FRAME / Math.min(size.w, size.h) : 1
  const scale = baseScale * zoom
  const dispW = size ? size.w * scale : 0
  const dispH = size ? size.h * scale : 0
  const maxX = Math.max(0, (dispW - FRAME) / 2)
  const maxY = Math.max(0, (dispH - FRAME) / 2)

  const clamp = useCallback(
    (next) => ({
      x: Math.min(maxX, Math.max(-maxX, next.x)),
      y: Math.min(maxY, Math.max(-maxY, next.y)),
    }),
    [maxX, maxY],
  )

  useEffect(() => {
    setPan((prev) => clamp(prev))
  }, [clamp])

  function onPointerDown(event) {
    if (!size) return
    event.currentTarget.setPointerCapture?.(event.pointerId)
    dragRef.current = { x: event.clientX, y: event.clientY, pan: { ...pan } }
    setDragging(true)
  }

  function onPointerMove(event) {
    if (!dragRef.current) return
    const dx = event.clientX - dragRef.current.x
    const dy = event.clientY - dragRef.current.y
    setPan(clamp({ x: dragRef.current.pan.x + dx, y: dragRef.current.pan.y + dy }))
  }

  function onPointerUp() {
    dragRef.current = null
    setDragging(false)
  }

  /* سحب بإصبعين للتكبير على الموبايل */
  function onTouchStart(event) {
    if (event.touches.length !== 2) return
    const [a, b] = event.touches
    pinchRef.current = { dist: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY), zoom }
  }

  function onTouchMove(event) {
    if (event.touches.length !== 2 || !pinchRef.current) return
    const [a, b] = event.touches
    const dist = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY)
    const next = pinchRef.current.zoom * (dist / pinchRef.current.dist)
    setZoom(Math.min(4, Math.max(1, Number(next.toFixed(2)))))
  }

  function onTouchEnd() {
    pinchRef.current = null
  }

  function reset() {
    setZoom(1)
    setPan({ x: 0, y: 0 })
  }

  async function confirm() {
    const img = imgRef.current
    if (!img || !size || working) return
    setWorking(true)

    try {
      const left = (FRAME - dispW) / 2 + pan.x
      const top = (FRAME - dispH) / 2 + pan.y
      const sx = Math.max(0, (0 - left) / scale)
      const sy = Math.max(0, (0 - top) / scale)
      const sw = Math.min(size.w - sx, FRAME / scale)
      const sh = Math.min(size.h - sy, FRAME / scale)

      const canvas = document.createElement('canvas')
      canvas.width = OUT
      canvas.height = OUT
      const ctx = canvas.getContext('2d')
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(0, 0, OUT, OUT)
      ctx.drawImage(img, sx, sy, sw, sh, 0, 0, OUT, OUT)

      const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.9))
      if (!blob) throw new Error('crop-failed')

      const cropped = new File([blob], 'team-photo.jpg', { type: 'image/jpeg' })
      await onDone(cropped)
    } catch (e) {
      setWorking(false)
    }
  }

  return (
    <div className="nb-backdrop" role="dialog" aria-modal="true">
      <div className="nb-card crop-card">
        <div className="nb-head">
          <h3>{t('اظبط الصورة')}</h3>
          <button type="button" className="nb-close" onClick={onCancel} aria-label={t('إغلاق')}>
            ×
          </button>
        </div>

        <p className="crop-hint">{t('كبّر وصغّر بالسلايدر أو بإصبعين، واسحب الصورة عشان تظبط مكان الوش جوه المربع.')}</p>

        <div
          className={`crop-frame ${dragging ? 'is-dragging' : ''}`}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          onTouchStart={onTouchStart}
          onTouchMove={onTouchMove}
          onTouchEnd={onTouchEnd}
        >
          {src ? (
            <img
              ref={imgRef}
              src={src}
              alt=""
              draggable="false"
              onLoad={(e) =>
                setSize({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })
              }
              style={{
                width: dispW ? `${dispW}px` : 'auto',
                height: dispH ? `${dispH}px` : 'auto',
                left: `${(FRAME - dispW) / 2 + pan.x}px`,
                top: `${(FRAME - dispH) / 2 + pan.y}px`,
              }}
            />
          ) : null}
          <span className="crop-mask" aria-hidden="true" />
        </div>

        <div className="crop-controls">
          <label className="crop-zoom">
            <span>{t('تكبير')}</span>
            <input
              type="range"
              min="1"
              max="4"
              step="0.05"
              value={zoom}
              onChange={(e) => setZoom(Number(e.target.value))}
            />
          </label>
          <button type="button" className="nb-ghost" onClick={reset}>
            {t('رجّع الأصل')}
          </button>
        </div>

        <div className="nb-actions">
          <button type="button" className="nb-save" onClick={confirm} disabled={!size || working || busy}>
            {working || busy ? t('بيجهّز...') : t('قص واستخدم الصورة')}
          </button>
          <button type="button" className="nb-ghost" onClick={onCancel} disabled={working}>
            {t('إلغاء')}
          </button>
        </div>
      </div>
    </div>
  )
}
