import { useEffect, useRef, useState } from 'react'

/* Square crop with zoom, shown before an avatar is uploaded: the picture is
   dragged and scaled inside a square window, and the result is exported at
   512x512 so every avatar looks the same size on the page. */

const OUT = 512

/* the square window shrinks to fit a narrow phone */
function stageSize() {
  if (typeof window === 'undefined') return 288
  return Math.max(200, Math.min(288, window.innerWidth - 96))
}

function AvatarCrop({ src, ar, onCancel, onDone }) {
  const L = (a, e) => (ar ? a : e)
  const [img, setImg] = useState(null)
  const [zoom, setZoom] = useState(1)
  const [pos, setPos] = useState({ x: 0, y: 0 })
  const [busy, setBusy] = useState(false)
  const [STAGE] = useState(stageSize)
  const drag = useRef(null)

  useEffect(() => {
    let alive = true
    const image = new Image()
    image.onload = () => {
      if (!alive) return
      setImg(image)
      const base = STAGE / Math.min(image.naturalWidth, image.naturalHeight)
      setPos({
        x: (STAGE - image.naturalWidth * base) / 2,
        y: (STAGE - image.naturalHeight * base) / 2,
      })
    }
    image.src = src
    return () => {
      alive = false
    }
  }, [src])

  const baseScale = img ? STAGE / Math.min(img.naturalWidth, img.naturalHeight) : 1
  const scale = baseScale * zoom
  const dispW = img ? img.naturalWidth * scale : STAGE
  const dispH = img ? img.naturalHeight * scale : STAGE

  const clamp = (p) => ({
    x: Math.min(0, Math.max(STAGE - dispW, p.x)),
    y: Math.min(0, Math.max(STAGE - dispH, p.y)),
  })

  /* zooming changes how much picture there is to move, so the offset is
     re-clamped every time the zoom changes */
  useEffect(() => {
    setPos((p) => clamp(p))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [zoom])

  const down = (event) => {
    event.currentTarget.setPointerCapture(event.pointerId)
    drag.current = { x: event.clientX, y: event.clientY, ox: pos.x, oy: pos.y }
  }

  const move = (event) => {
    if (!drag.current) return
    const dx = event.clientX - drag.current.x
    const dy = event.clientY - drag.current.y
    setPos(clamp({ x: drag.current.ox + dx, y: drag.current.oy + dy }))
  }

  const up = () => {
    drag.current = null
  }

  const save = () => {
    if (!img) return
    setBusy(true)
    const canvas = document.createElement('canvas')
    canvas.width = OUT
    canvas.height = OUT
    const ctx = canvas.getContext('2d')
    const f = OUT / STAGE
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, OUT, OUT)
    ctx.drawImage(img, pos.x * f, pos.y * f, dispW * f, dispH * f)
    canvas.toBlob(
      (blob) => {
        setBusy(false)
        if (blob) onDone(blob)
      },
      'image/jpeg',
      0.9,
    )
  }

  return (
    <div className="crop-backdrop" role="dialog" aria-modal="true">
      <div className="crop-card">
        <h3>{L('ظبط الصورة', 'Adjust the photo')}</h3>
        <p className="crop-hint">
          {L('اسحب الصورة بصباعك وزوّم عليها لحد ما تظبط في المربع.', 'Drag the photo and zoom until it fits the square.')}
        </p>

        <div
          className="crop-stage"
          style={{ width: STAGE, height: STAGE }}
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={up}
        >
          {img && (
            <img
              src={src}
              alt=""
              draggable="false"
              style={{
                width: `${dispW}px`,
                height: `${dispH}px`,
                transform: `translate(${pos.x}px, ${pos.y}px)`,
              }}
            />
          )}
          <span className="crop-frame" aria-hidden="true" />
        </div>

        <label className="crop-zoom">
          <span aria-hidden="true">－</span>
          <input
            type="range"
            min="1"
            max="3"
            step="0.01"
            value={zoom}
            onChange={(e) => setZoom(Number(e.target.value))}
            aria-label={L('تكبير', 'Zoom')}
          />
          <span aria-hidden="true">＋</span>
        </label>

        <div className="crop-actions">
          <button type="button" className="account-ghost" onClick={onCancel} disabled={busy}>
            {L('إلغاء', 'Cancel')}
          </button>
          <button type="button" className="main-button" onClick={save} disabled={busy || !img}>
            {busy ? L('لحظة...', 'One moment...') : L('استخدم الصورة', 'Use this photo')}
          </button>
        </div>
      </div>
    </div>
  )
}

export default AvatarCrop
