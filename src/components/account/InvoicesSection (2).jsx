import { useMemo, useState } from 'react'
import { invoiceOf, invoiceTotals, money, serviceName } from '../../lib/accountData'
import { SectionIcon } from './sections'

const TABS = [
  { id: 'all', ar: 'الكل', en: 'All' },
  { id: 'unpaid', ar: 'مستحقة', en: 'Due' },
  { id: 'paid', ar: 'مدفوعة', en: 'Paid' },
]

const METHOD = {
  cash: { ar: 'كاش', en: 'Cash' },
  vodafone_cash: { ar: 'فودافون كاش', en: 'Vodafone Cash' },
  instapay: { ar: 'إنستا باي', en: 'InstaPay' },
  card: { ar: 'بطاقة', en: 'Card' },
  transfer: { ar: 'تحويل بنكي', en: 'Bank transfer' },
}

function fmt(value, ar) {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return String(value).slice(0, 10)
  return date.toLocaleDateString(ar ? 'ar-EG-u-nu-latn' : 'en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
}

function InvoicesSection({ bookings, ar }) {
  const L = (a, e) => (ar ? a : e)
  const [tab, setTab] = useState('all')
  const [open, setOpen] = useState('')

  const invoices = useMemo(
    () =>
      (bookings || [])
        .filter((b) => b.status !== 'cancelled')
        .map(invoiceOf)
        .sort((a, b) => String(b.date || '').localeCompare(String(a.date || ''))),
    [bookings],
  )

  const totals = useMemo(() => invoiceTotals(invoices), [invoices])

  const rows = useMemo(() => {
    if (tab === 'paid') return invoices.filter((i) => i.status === 'paid')
    if (tab === 'unpaid') return invoices.filter((i) => i.status !== 'paid')
    return invoices
  }, [invoices, tab])

  const statusChip = (inv) => {
    if (inv.status === 'paid') return <span className="acc-chip ok">{L('مدفوعة', 'Paid')}</span>
    if (inv.status === 'partial') return <span className="acc-chip warn">{L('مدفوعة جزئيًا', 'Part paid')}</span>
    if (inv.status === 'refunded') return <span className="acc-chip danger">{L('مستردة', 'Refunded')}</span>
    return <span className="acc-chip">{L('غير مدفوعة', 'Unpaid')}</span>
  }

  const methodText = (value) => {
    const hit = METHOD[value]
    return hit ? L(hit.ar, hit.en) : value || ''
  }

  return (
    <>
      <div className="acc-totals">
        <div className="acc-total">
          <small>{L('إجمالي الفواتير', 'Invoiced')}</small>
          <strong>{money(totals.total, ar)}</strong>
        </div>
        <div className="acc-total ok">
          <small>{L('المدفوع', 'Paid')}</small>
          <strong>{money(totals.paid, ar)}</strong>
        </div>
        <div className={`acc-total${totals.remaining > 0 ? ' warn' : ''}`}>
          <small>{L('المتبقي', 'Remaining')}</small>
          <strong>{money(totals.remaining, ar)}</strong>
        </div>
        {totals.refunded > 0 && (
          <div className="acc-total danger">
            <small>{L('المسترد', 'Refunded')}</small>
            <strong>{money(totals.refunded, ar)}</strong>
          </div>
        )}
      </div>

      <section className="account-card">
        <div className="acc-card-head">
        </div>

        <div className="dash-tabs">
          {TABS.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`dash-tab${tab === item.id ? ' active' : ''}`}
              onClick={() => setTab(item.id)}
            >
              {L(item.ar, item.en)}
            </button>
          ))}
        </div>

        {invoices.length === 0 && (
          <div className="acc-empty">
            <span className="acc-empty-icon"><SectionIcon name="wallet" /></span>
            <p>
              {L('مفيش فواتير لسه. أول حجز يخلص هتلاقي فاتورته ومبلغه هنا.',
                 'No invoices yet. Once a booking is done, its invoice and amount show up here.')}
            </p>
          </div>
        )}

        {rows.length > 0 && (
          <ul className="acc-invoices">
            {rows.map((inv) => (
              <li key={inv.id || inv.code} className="acc-invoice">
                <button
                  type="button"
                  className="acc-invoice-head"
                  onClick={() => setOpen(open === inv.code ? '' : inv.code)}
                  aria-expanded={open === inv.code}
                >
                  <span className="acc-invoice-main">
                    <strong>{serviceName(inv.service, ar)}</strong>
                    <small dir="ltr">{inv.code}</small>
                  </span>
                  <span className="acc-invoice-date" dir="ltr">{fmt(inv.date, ar)}</span>
                  {statusChip(inv)}
                  <span className="acc-invoice-amount">
                    {inv.priced ? money(inv.total, ar) : L('السعر بيتحدد', 'Price pending')}
                  </span>
                  <SectionIcon name="chevron" className={`acc-invoice-arrow${open === inv.code ? ' open' : ''}`} />
                </button>

                {open === inv.code && (
                  <dl className="acc-rows acc-invoice-detail">
                    <div>
                      <dt>{L('قيمة الخدمة', 'Service price')}</dt>
                      <dd>{inv.total ? money(inv.total, ar) : L('لسه ما اتحددش', 'Not set yet')}</dd>
                    </div>
                    <div>
                      <dt>{L('المدفوع', 'Paid')}</dt>
                      <dd>{money(inv.paid, ar)}</dd>
                    </div>
                    <div>
                      <dt>{L('المتبقي', 'Remaining')}</dt>
                      <dd>{money(inv.remaining, ar)}</dd>
                    </div>
                    <div>
                      <dt>{L('طريقة الدفع', 'Payment method')}</dt>
                      <dd>{methodText(inv.method) || L('لسه ما اتحددتش', 'Not set yet')}</dd>
                    </div>
                    <div>
                      <dt>{L('كود الحجز', 'Booking code')}</dt>
                      <dd dir="ltr">{inv.code || '—'}</dd>
                    </div>
                  </dl>
                )}
              </li>
            ))}
          </ul>
        )}

        {!rows.length && invoices.length > 0 && (
          <p className="account-note">{L('مفيش فواتير في القسم ده.', 'Nothing in this filter.')}</p>
        )}

        <p className="account-note acc-foot-note">
          {L('الدفع كاش أو فودافون كاش أو إنستا باي. الفاتورة بتتأكد بعد الزيارة، وأي خصم أو رسوم طوارئ بيظهر في التفاصيل.',
             'Payment is cash, Vodafone Cash or InstaPay. The invoice is confirmed after the visit, and any discount or urgent fee shows in the details.')}
        </p>
      </section>
    </>
  )
}

export default InvoicesSection
