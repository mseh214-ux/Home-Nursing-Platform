import { useEffect, useState } from 'react'
import { useLang } from '../i18n'
import { readLastRequests, hideStrip, isStripHidden } from '../lib/lastRequest'

/* A slim strip under the navbar: if this browser booked before, the patient
   gets a one-tap way back to tracking those requests. */
function LastRequest() {
  const { t } = useLang()
  const [items, setItems] = useState([])

  useEffect(() => {
    if (isStripHidden()) return
    setItems(readLastRequests())
  }, [])

  if (!items.length) return null

  const latest = items[0]
  const more = items.length - 1

  return (
    <div className="last-request" role="status">
      {more > 0 ? (
        <span>
          {t('عندك')} <b>{items.length}</b> {t('طلبات على الجهاز ده')}
        </span>
      ) : (
        <span>
          {t('آخر طلب ليك')} <b className="last-request-code">{latest.code}</b>
        </span>
      )}
      <a href={more > 0 ? '/track' : `/track?code=${encodeURIComponent(latest.code)}`}>
        {more > 0 ? t('شوفهم') : t('تابع حالته')}
      </a>
      <button
        type="button"
        className="last-request-close"
        aria-label={t('إخفاء')}
        onClick={() => {
          hideStrip()
          setItems([])
        }}
      >
        ×
      </button>
    </div>
  )
}

export default LastRequest
