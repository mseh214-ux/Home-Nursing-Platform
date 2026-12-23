import { useCallback, useEffect, useState } from 'react'
import { useLang } from '../i18n'
import { toast } from '../lib/toast'
import { adminAreasServicesReport } from '../lib/reports'

/* تقرير المناطق والخدمات: أنهي منطقة ونهي خدمة بيجيبوا أكتر حجوزات وأكتر فلوس،
   في فترة تختارها. الأرقام كلها من الحجوزات الحقيقية، ولو البيانات ناقصة
   الصفحة بتقول كده بدل ما تعرض أرقام من عندها. */

function money(value) {
  const n = Number(value) || 0
  return n.toLocaleString('ar-EG', { maximumFractionDigits: 0 })
}

function isoDaysAgo(days) {
  const d = new Date()
  d.setDate(d.getDate() - days)
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

function todayISO() {
  return isoDaysAgo(0)
}

export default function AdminReports() {
  const { t } = useLang()
  const [from, setFrom] = useState(isoDaysAgo(30))
  const [to, setTo] = useState(todayISO())
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [failed, setFailed] = useState('')

  const load = useCallback(async (a, b) => {
    setLoading(true)
    setFailed('')
    try {
      setData(await adminAreasServicesReport(a, b))
    } catch (e) {
      setFailed(String(e.message || ''))
    }
    setLoading(false)
  }, [])

  useEffect(() => {
    load(from, to)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  async function exportSheet() {
    if (!data) return
    try {
      const { default: ExcelJS } = await import('exceljs')
      const book = new ExcelJS.Workbook()
      const sheet = book.addWorksheet('التقرير', { views: [{ rightToLeft: true, state: 'frozen', ySplit: 1 }] })

      sheet.addRow(['النوع', 'الاسم', 'عدد الحجوزات', 'الإيراد'])
      const head = sheet.getRow(1)
      head.font = { bold: true, color: { argb: 'FFFFFFFF' } }
      head.eachCell((cell) => {
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F5B84' } }
        cell.alignment = { horizontal: 'center' }
      })
      sheet.columns = [{ width: 14 }, { width: 34 }, { width: 14 }, { width: 16 }]

      ;(data.areas || []).forEach((row) => sheet.addRow(['منطقة', row.label, row.bookings, Number(row.revenue) || 0]))
      ;(data.services || []).forEach((row) => sheet.addRow(['خدمة', row.label, row.bookings, Number(row.revenue) || 0]))

      const buffer = await book.xlsx.writeBuffer()
      const blob = new Blob([buffer], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      })
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = `تقرير-المناطق-والخدمات-${from}_${to}.xlsx`
      document.body.appendChild(link)
      link.click()
      link.remove()
      URL.revokeObjectURL(url)
    } catch (e) {
      toast.error(t('مش قادر أعمل الإكسل'))
    }
  }

  const areas = data?.areas || []
  const services = data?.services || []
  const notEnough = !loading && data && Number(data.bookings) === 0

  return (
    <div className="mon-page">
      <section className="settings-card">
        <div className="mon-head">
          <div>
            <h2>{t('المناطق والخدمات')}</h2>
            <p className="mon-sub">
              {t('أنهي منطقة ونهي خدمة بيجيبوا أكتر حجوزات وأكتر فلوس، من الحجوزات الحقيقية في الفترة اللي تختارها.')}
            </p>
          </div>
          <button type="button" className="admin-export" onClick={exportSheet} disabled={!data || notEnough}>
            {t('تصدير Excel')}
          </button>
        </div>

        <div className="rp-range">
          <label className="settings-field">
            <span>{t('من')}</span>
            <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
          </label>
          <label className="settings-field">
            <span>{t('إلى')}</span>
            <input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
          </label>
          <button type="button" className="rp-apply" onClick={() => load(from, to)} disabled={loading}>
            {t('اعرض')}
          </button>
        </div>

        {failed ? (
          <p className="mon-note bad">
            {failed === 'not-admin' ? t('الحساب ده مش إداري') : `${t('مقدرناش نجيب التقرير')}: ${failed}`}
          </p>
        ) : null}

        {loading ? <p className="mon-empty">{t('بيحمّل...')}</p> : null}

        {notEnough ? (
          <div className="rp-empty">
            <h3>{t('مفيش حجوزات في الفترة دي')}</h3>
            <p>
              {t('التقرير بيعرض الحجوزات اللي موعدها بين التاريخين. غيّر الفترة أو استنى حجوزات أكتر، ومش هتلاقي هنا أي رقم مش من الحجوزات الحقيقية.')}
            </p>
          </div>
        ) : null}

        {!loading && data && !notEnough ? (
          <>
            <div className="rp-stats">
              <div>
                <span>{t('حجوزات')}</span>
                <strong>{data.bookings}</strong>
              </div>
              <div>
                <span>{t('إجمالي الإيراد')}</span>
                <strong>{money(data.revenue)}</strong>
              </div>
              <div>
                <span>{t('من غير منطقة')}</span>
                <strong>{data.missing_area}</strong>
              </div>
              <div>
                <span>{t('من غير سعر')}</span>
                <strong>{data.missing_price}</strong>
              </div>
            </div>

            {Number(data.missing_area) > 0 ? (
              <p className="mon-note">
                {t('الحجوزات اللي من غير منطقة متسجلة بتظهر تحت «غير محدد». المنطقة بتتسجل من ملف العميل أو من حجز اللوحة.')}
              </p>
            ) : null}

            <div className="rp-tables">
              <div>
                <h3>{t('المناطق')}</h3>
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>{t('المنطقة')}</th>
                      <th>{t('حجوزات')}</th>
                      <th>{t('الإيراد')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {areas.map((row) => (
                      <tr key={`a-${row.label}`}>
                        <td dir="auto">{row.label}</td>
                        <td>{row.bookings}</td>
                        <td>{money(row.revenue)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div>
                <h3>{t('الخدمات')}</h3>
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>{t('الخدمة')}</th>
                      <th>{t('حجوزات')}</th>
                      <th>{t('الإيراد')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {services.map((row) => (
                      <tr key={`s-${row.label}`}>
                        <td dir="auto">{row.label}</td>
                        <td>{row.bookings}</td>
                        <td>{money(row.revenue)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        ) : null}
      </section>
    </div>
  )
}
