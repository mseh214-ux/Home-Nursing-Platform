import { useRef, useState } from 'react'
import { docOk, uploadDoc } from '../lib/uploads'

/* One small block for attaching a prescription or lab result. It uploads as
   soon as the file is picked, so the booking only carries the stored paths. */
function DocUpload({ ar, docs, setDocs, compact }) {
  const inputRef = useRef(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function onPick(e) {
    const files = Array.from(e.target.files || [])
    if (!files.length) return

    setError('')
    setBusy(true)

    const added = []

    for (const file of files) {
      if (!docOk(file)) {
        setError(ar ? 'الملف لازم يكون صورة أو PDF وأقل من ١٠ ميجا.' : 'Use an image or PDF under 10 MB.')
        continue
      }
      try {
        added.push(await uploadDoc(file))
      } catch (err) {
        setError(ar ? 'الرفع فشل، جرب تاني.' : 'Upload failed, try again.')
      }
    }

    if (added.length) setDocs([...(docs || []), ...added])

    setBusy(false)
    if (inputRef.current) inputRef.current.value = ''
  }

  function remove(path) {
    setDocs((docs || []).filter((d) => d.path !== path))
  }

  return (
    <div className={compact ? 'doc-upload compact' : 'doc-upload'}>
      <button
        type="button"
        className="doc-upload-btn"
        onClick={() => inputRef.current && inputRef.current.click()}
        disabled={busy}
      >
        <svg className="doc-upload-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
          <path
            d="M16.5 6.5l-7.8 7.8a2.5 2.5 0 003.5 3.5l7.1-7.1a4.5 4.5 0 00-6.4-6.4l-7.1 7.1a6.5 6.5 0 009.2 9.2l6.4-6.4"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        {busy
          ? (ar ? 'بيرفع...' : 'Uploading...')
          : (ar ? 'ارفع روشتة أو تحاليل (اختياري)' : 'Attach a prescription or labs (optional)')}
      </button>

      <input
        ref={inputRef}
        type="file"
        accept="image/*,application/pdf"
        multiple
        onChange={onPick}
        aria-label={ar ? 'رفع روشتة أو تحاليل' : 'Attach a prescription or labs'}
        hidden
      />

      <span className="doc-upload-hint">
        {ar ? 'صورة أو PDF، لحد ١٠ ميجا للملف. بتتخزن خاصة ومحدش يشوفها غيرنا.' : 'Image or PDF, up to 10 MB each. Stored privately.'}
      </span>

      {error ? <span className="doc-upload-error">{error}</span> : null}

      {docs && docs.length ? (
        <ul className="doc-list">
          {docs.map((doc) => (
            <li key={doc.path}>
              <span className="doc-name">{doc.name}</span>
              <button type="button" className="doc-remove" onClick={() => remove(doc.path)} aria-label={ar ? 'شيل الملف' : 'Remove file'}>
                ✕
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  )
}

export default DocUpload
