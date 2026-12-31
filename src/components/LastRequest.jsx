import { useEffect, useState } from 'react'
import { useLang } from '../i18n'
import { readLastRequests, hideStrip, isStripHidden } from '../lib/lastRequest'
import { trackBooking } from '../lib/bookings'

/* A slim strip under the navbar: while this device has a request that is
   still running, it gets a one-tap way back to tracking it. Once the service
   is done or cancelled the strip goes away on its own. */
function LastRequest() {
  const { t } = useLang()
  const [items, setItems] = useState([])

  useEffect(() => {
    if (isStripHidden()) return

    const codes = readLastRequests()
      .slice(0, 5)
      .map((item) => item.code)
    if (!codes.length) return

    let cancelled = false

    const load = () => {
      /* التاب في الخلفية؟ منسألش الشبكة ولا نصحي الـJS */
      if (document.hidden) return
      Promise.all(codes.map((code) => trackBooking(code).catch(() => null))).then((rows) => {
        if (cancelled) return
        setItems(
          rows.filter((row) => row && row.status !== 'done' && row.status !== 'cancelled')
        )
      })
    }

    load()
    const timer = setInterval(load, 90000)

    return () => {
      cancelled = true
      clearInterval(timer)
    }
  }, [])

  if (!items.length) return null

  const latest = items[0]
  const more = items.length - 1

  return (
    <div className="last-request" role="status">
      {more > 0 ? (
        <span>
          {t('عندك')} <b>{items.length}</b> {t('طلبات شغالة على الجهاز ده')}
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
