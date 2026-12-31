import { useEffect, useState } from 'react'
import { useLang } from '../i18n'

/* "2026-12-21" + "17:00" (or "5:00 م") -> a local Date */
export function visitDate(dateStr, timeStr) {
  const d = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dateStr || '').trim())
  if (!d) return null
  let hh = 0
  let mm = 0
  const t = /^(\d{1,2}):(\d{2})/.exec(String(timeStr || '').trim())
  if (t) {
    hh = Number(t[1])
    mm = Number(t[2])
    const raw = String(timeStr)
    if (raw.includes('م') && hh < 12) hh += 12
    if (raw.includes('ص') && hh === 12) hh = 0
  }
  return new Date(Number(d[1]), Number(d[2]) - 1, Number(d[3]), hh, mm, 0, 0)
}

function Countdown({ date, time }) {
  const { t } = useLang()
  const target = visitDate(date, time)
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    /* العدّاد مش محتاج يتحرك والتاب مش قدام المستخدم */
    const id = setInterval(() => { if (!document.hidden) setNow(Date.now()) }, 30000)
    return () => clearInterval(id)
  }, [])

  if (!target) return null

  const diff = target.getTime() - now
  const minutes = Math.floor(Math.abs(diff) / 60000)
  const days = Math.floor(minutes / 1440)
  const hours = Math.floor((minutes % 1440) / 60)
  const mins = minutes % 60

  if (diff < -3600000) return null

  const started = diff <= 0

  return (
    <div className={started ? 'countdown countdown-now' : 'countdown'}>
      <span className="countdown-label">
        {started ? t('الموعد بدأ') : t('فاضل على الموعد')}
      </span>

      {started ? (
        <>
          <span className="countdown-started">{t('الموعد بدأ دلوقتي')}</span>
          <span className="countdown-hint">{t('لو الممرض اتأخر، كلمنا على واتساب')}</span>
        </>
      ) : (
        <div className="countdown-blocks">
          {days > 0 && (
            <div className="countdown-block">
              <strong>{days}</strong>
              <small>{t('يوم')}</small>
            </div>
          )}
          <div className="countdown-block">
            <strong>{hours}</strong>
            <small>{t('ساعة')}</small>
          </div>
          <div className="countdown-block">
            <strong>{mins}</strong>
            <small>{t('دقيقة')}</small>
          </div>
        </div>
      )}
    </div>
  )
}

export default Countdown
