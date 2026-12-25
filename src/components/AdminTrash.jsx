import { useCallback, useEffect, useMemo, useState } from 'react'
import { useLang } from '../i18n'
import { toast } from '../lib/toast'
import { adminTrashGet, adminTrashPurge, adminUntrash } from '../lib/trash'
import { supabase } from '../lib/supabase.js'

/* المحذوفات: أي حجز أو تقييم أو شكوى بتحذفه بيروح هنا لمدة ٣٠ يوم، وتقدر
   ترجّعه زي ما كان بالظبط أو تمسحه نهائي. */

const KINDS = [
  { value: '', label: 'الكل' },
  { value: 'booking', label: 'حجوزات' },
  { value: 'review', label: 'تقييمات' },
  { value: 'complaint', label: 'شكاوى' },
]

const KIND_LABEL = { booking: 'حجز', review: 'تقييم', complaint: 'شكوى' }

function when(iso, t, lang) {
  if (!iso) return t('مفيش')
  const time = new Date(iso).getTime()
  if (!Number.isFinite(time)) return t('مفيش')
  const ago = (n, ar, en) => (lang === 'ar' ? `من ${n} ${ar}` : `${n} ${en} ago`)
  const mins = Math.round((Date.now() - time) / 60000)
  if (mins < 1) return t('دلوقتي')
  if (mins < 60) return ago(mins, 'دقيقة', 'min')
  const hours = Math.round(mins / 60)
  if (hours < 24) return ago(hours, 'ساعة', 'h')
  const days = Math.round(hours / 24)
  return ago(days, 'يوم', 'd')
}

export default function AdminTrash() {
  const { t, lang } = useLang()
  const [rows, setRows] = useState([])
  const [counts, setCounts] = useState({})
  const [purged, setPurged] = useState(0)
  const [loading, setLoading] = useState(true)
  const [failed, setFailed] = useState('')
  const [kind, setKind] = useState('')
  const [busy, setBusy] = useState('')
  const [confirmId, setConfirmId] = useState(null)

  const load = useCallback(async () => {
    setLoading(true)
    setFailed('')
    try {
      const data = await adminTrashGet()
      setRows(Array.isArray(data.rows) ? data.rows : [])
      setCounts(data.counts || {})
      setPurged(Number(data.purged) || 0)
    } catch (e) {
      setFailed(String(e.message || ''))
    }
    setLoading(false)
  }, [])

  useEffect(() => {
    load()
  }, [load])

  /* السلة بتتحدّث لايف: حجز اتلغى أو اتحذف أو اترجّع بيبان على طول */
  useEffect(() => {
    if (!supabase) return undefined

    let timer = 0
    let wasSubscribed = false
    const refreshSoon = () => {
      window.clearTimeout(timer)
      timer = window.setTimeout(() => {
        load()
      }, 400)
    }

    const channel = supabase
      .channel('admin-trash-live')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'bookings' }, refreshSoon)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'trash_items' }, refreshSoon)
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          if (wasSubscribed) refreshSoon()
          wasSubscribed = true
        }
      })

    return () => {
      window.clearTimeout(timer)
      supabase.removeChannel(channel)
    }
  }, [load])

  useEffect(() => {
    if (!confirmId) return
    const timer = window.setTimeout(() => setConfirmId(null), 5000)
    return () => window.clearTimeout(timer)
  }, [confirmId])

  async function restore(row) {
    if (busy) return
    setBusy(row.id)
    try {
      await adminUntrash(row.id)
      toast.success(t('رجع مكانه'), t('استرجاع'))
      await load()
    } catch (e) {
      const message = String(e.message || '')
      toast.error(
        message === 'already-exists'
          ? t('مش قادر أرجّعه: فيه حاجة بنفس الكود اتعملت بعد الحذف')
          : t('مقدرناش نرجّعه'),
        t('استرجاع'),
      )
    }
    setBusy('')
  }

  async function purge(row) {
    if (busy) return
    if (confirmId !== row.id) {
      setConfirmId(row.id)
      return
    }
    setBusy(row.id)
    try {
      await adminTrashPurge(row.id)
      toast.success(t('اتمسح نهائي'), t('المحذوفات'))
      setConfirmId(null)
      await load()
    } catch (e) {
      toast.error(t('مقدرناش نمسحه'), t('المحذوفات'))
    }
    setBusy('')
  }

  const shown = useMemo(
    () => (kind ? rows.filter((row) => row.kind === kind) : rows),
    [rows, kind],
  )

  return (
    <div className="mon-page">
      <section className="settings-card">
        <header>
          <h3>{t('المحذوفات')}</h3>
          <p>
            {t('الحجز اللي حالته بتتحول لـ«ملغي» بييجي هنا لوحده من غير ما تحذفه، وأي حجز أو تقييم أو شكوى بتحذفه كمان. تقدر ترجّع أي حاجة زي ما كانت، والمحذوف بيتمسح لوحده بعد ٣٠ يوم.')}
          </p>
        </header>

        <div className="mon-last">
          <div>
            <span>{t('حجوزات')}</span>
            <strong>{counts.booking || 0}</strong>
          </div>
          <div>
            <span>{t('تقييمات')}</span>
            <strong>{counts.review || 0}</strong>
          </div>
          <div>
            <span>{t('شكاوى')}</span>
            <strong>{counts.complaint || 0}</strong>
          </div>
          <div>
            <span>{t('الإجمالي')}</span>
            <strong>{counts.total || 0}</strong>
          </div>
        </div>

        {purged > 0 ? (
          <p className="mon-note">{t('اتمسح نهائي دلوقتي')}: {purged} {t('لأنهم عدّوا ٣٠ يوم')}</p>
        ) : null}

        <div className="mon-actions">
          {KINDS.map((item) => (
            <button
              key={item.value || 'all'}
              type="button"
              className={kind === item.value ? 'settings-day active' : 'settings-day'}
              onClick={() => setKind(item.value)}
            >
              {t(item.label)}
            </button>
          ))}
          <button type="button" className="settings-secondary" onClick={load} disabled={loading}>
            {loading ? t('بنجيب...') : t('تحديث')}
          </button>
        </div>

        {failed ? (
          <p className="mon-note bad">
            {failed === 'not-admin' ? t('الحساب ده مش إداري') : `${t('مقدرناش نجيب المحذوفات')}: ${failed}`}
          </p>
        ) : null}

        {!failed && !loading && shown.length === 0 ? (
          <p className="mon-empty">{t('السلة فاضية.')}</p>
        ) : null}

        <ul className="mon-list">
          {shown.map((row) => (
            <li key={row.id} className="mon-row">
              <div className="mon-row-head trash-row">
                <span className={`mon-kind ${row.kind}`}>{t(KIND_LABEL[row.kind] || row.kind)}</span>
                <span className="mon-message" dir="auto">{row.label}</span>
                <span className="mon-meta">
                  <span>{when(row.deleted_at, t, lang)}</span>
                  {row.archived ? (
                    <span className="mon-hits">{t('ملغي · مؤرشف')}</span>
                  ) : (
                    <span className="mon-hits">
                      {row.days_left} {t('يوم متبقي')}
                    </span>
                  )}
                </span>
                <span className="trash-actions">
                  <button
                    type="button"
                    className="trash-restore"
                    onClick={() => restore(row)}
                    disabled={busy === row.id}
                  >
                    {t('استرجاع')}
                  </button>
                  <button
                    type="button"
                    className={`mon-clear ${confirmId === row.id ? 'armed' : ''}`}
                    onClick={() => purge(row)}
                    disabled={busy === row.id}
                  >
                    {confirmId === row.id ? t('متأكد؟ امسح نهائي') : t('مسح نهائي')}
                  </button>
                </span>
              </div>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
