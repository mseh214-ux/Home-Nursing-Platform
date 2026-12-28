import { useCallback, useEffect, useRef, useState } from 'react'
import { useLang } from '../i18n'
import { toast } from '../lib/toast'
import {
  adminAreas,
  adminCategories,
  adminOrders,
  adminProducts,
  adminStoreSettings,
  clearDemoProducts,
  deleteArea,
  hideProduct,
  importProducts,
  money,
  ORDER_STATUSES,
  saveArea,
  saveCategory,
  saveProduct,
  proofLink,
  restoreProduct,
  saveStoreSettings,
  updateOrder,
  uploadProductImage,
} from '../lib/store'

const EMPTY_PRODUCT = {
  id: '',
  name_ar: '',
  name_en: '',
  desc_ar: '',
  desc_en: '',
  category_id: '',
  price: '',
  cost_price: '',
  stock: '',
  low_stock: 5,
  status: 'available',
  image_url: '',
  unit_ar: '',
  unit_en: '',
  active: true,
  is_demo: true,
  price_is_placeholder: false,
}

const STATUS_LABEL = {
  new: ['جديد', 'New'],
  awaiting_payment: ['بانتظار تأكيد الدفع', 'Awaiting payment'],
  reviewing: ['جاري المراجعة', 'Reviewing'],
  awaiting_customer: ['بانتظار موافقة العميل', 'Awaiting customer'],
  confirmed: ['تم التأكيد', 'Confirmed'],
  preparing: ['جاري التجهيز', 'Preparing'],
  ready: ['جاهز للتوصيل', 'Ready'],
  delivered: ['تم التوصيل', 'Delivered'],
  cancelled: ['ملغي', 'Cancelled'],
}

/* حالة المنتج اللي بتظهر في القائمة: المخفي الأول، وبعده غير المتوفر، وبعده
   حسب الطلب، والمتوفر آخر حاجة — ومنتج من غير سعر أو من غير مخزون مش متوفر */
function productState(p) {
  if (!p.active) return 'hidden'
  if (p.status === 'on_request') return 'on_request'
  if (p.status === 'out_of_stock') return 'out_of_stock'
  if (Number(p.stock) <= 0 || Number(p.price) <= 0) return 'out_of_stock'
  return 'available'
}

const STATE_LABEL = {
  hidden: ['مخفي', 'Hidden'],
  out_of_stock: ['غير متوفر', 'Out of stock'],
  on_request: ['حسب الطلب', 'On request'],
  available: ['متوفر', 'Available'],
}

function AdminStore() {
  const { lang } = useLang()
  const ar = lang === 'ar'
  const [tab, setTab] = useState('orders')

  const [orders, setOrders] = useState([])
  const [products, setProducts] = useState([])
  const [categories, setCategories] = useState([])
  const [areas, setAreas] = useState([])
  const [settings, setSettings] = useState(null)
  const [loading, setLoading] = useState(true)

  const [form, setForm] = useState(null)
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState(false)
  const fileRef = useRef(null)
  const [orderFilter, setOrderFilter] = useState('')
  const [openOrder, setOpenOrder] = useState(null)
  const [areaForm, setAreaForm] = useState({ governorate: '', area: '', fee: '' })
  const [catForm, setCatForm] = useState({ name_ar: '', name_en: '' })
  const [importText, setImportText] = useState('')
  const [importCat, setImportCat] = useState('')
  const [importing, setImporting] = useState(false)
  const [importResult, setImportResult] = useState(null)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [o, p, c, a, s] = await Promise.all([
        adminOrders(),
        adminProducts(),
        adminCategories(),
        adminAreas(),
        adminStoreSettings(),
      ])
      setOrders(o)
      setProducts(p)
      setCategories(c)
      setAreas(a)
      setSettings(s || null)
    } catch (e) {
      toast.error(ar ? 'مش قادر أجيب بيانات المتجر' : 'Could not load the store data', '')
    }
    setLoading(false)
  }, [ar])

  useEffect(() => {
    load()
  }, [load])

  const setField = (key, value) => setForm((cur) => (cur ? { ...cur, [key]: value } : cur))

  async function pickImage(event) {
    const file = event.target.files && event.target.files[0]
    if (!file) return
    setUploading(true)
    try {
      setField('image_url', await uploadProductImage(file))
      toast.success(ar ? 'الصورة اترفعت' : 'Image uploaded', '')
    } catch (e) {
      toast.error(ar ? 'مش قادر أرفع الصورة' : 'Could not upload the image', ar ? 'JPG أو PNG أو WebP أصغر من 4 ميجا.' : 'JPG, PNG or WebP under 4 MB.')
    }
    setUploading(false)
  }

  async function submitProduct(event) {
    event.preventDefault()
    if (!form || saving) return
    if (!form.name_ar.trim()) {
      toast.error(ar ? 'اكتب اسم المنتج' : 'Enter the product name', '')
      return
    }
    setSaving(true)
    try {
      await saveProduct({
        ...form,
        price: Number(form.price) || 0,
        cost_price: form.cost_price === '' ? '' : Number(form.cost_price) || 0,
        stock: Number(form.stock) || 0,
        low_stock: Number(form.low_stock) || 0,
        price_is_placeholder: Boolean(form.price_is_placeholder),
      })
      toast.success(form.id ? (ar ? 'المنتج اتحدّث' : 'Product updated') : (ar ? 'المنتج اتضاف' : 'Product added'), '')
      setForm(null)
      if (fileRef.current) fileRef.current.value = ''
      await load()
    } catch (e) {
      toast.error(ar ? 'مش قادر أحفظ المنتج' : 'Could not save the product', String((e && e.message) || ''))
    }
    setSaving(false)
  }

  async function hide(row) {
    if (!window.confirm(ar ? `تخفي «${row.name_ar}» من المتجر؟` : `Hide "${row.name_en || row.name_ar}" from the store?`)) return
    try {
      await hideProduct(row.id)
      setProducts((list) => list.filter((p) => p.id !== row.id))
      toast.success(ar ? 'المنتج اتخفي' : 'Product hidden', '')
    } catch (e) {
      toast.error(ar ? 'مش قادر أخفي المنتج' : 'Could not hide the product', '')
    }
  }

  async function restore(row) {
    try {
      await restoreProduct(row.id)
      setProducts((list) => list.map((p) => (p.id === row.id ? { ...p, active: true } : p)))
      toast.success(ar ? 'المنتج رجع للمتجر' : 'Product is back in the store', '')
    } catch (e) {
      toast.error(ar ? 'مش قادر أرجّع المنتج' : 'Could not restore the product', '')
    }
  }

  async function changeStatus(order, status) {
    try {
      await updateOrder(order.id, status, undefined)
      setOrders((list) => list.map((o) => (o.id === order.id ? { ...o, status } : o)))
      toast.success(ar ? 'حالة الطلب اتحدّثت' : 'Order status updated', '')
    } catch (e) {
      toast.error(ar ? 'مش قادر أحدّث الطلب' : 'Could not update the order', '')
    }
  }

  async function saveNotes(order, notes) {
    try {
      await updateOrder(order.id, null, notes)
      setOrders((list) => list.map((o) => (o.id === order.id ? { ...o, admin_notes: notes } : o)))
      toast.success(ar ? 'الملاحظات اتحفظت' : 'Notes saved', '')
    } catch (e) {
      toast.error(ar ? 'مش قادر أحفظ الملاحظات' : 'Could not save the notes', '')
    }
  }

  async function confirmPayment(order, result) {
    const ask =
      result === 'paid'
        ? ar ? 'متأكد إن التحويل وصل؟' : 'Confirm the transfer arrived?'
        : ar ? 'ترفض الدفع وتلغي الطلب؟' : 'Reject the payment and cancel the order?'
    if (!window.confirm(ask)) return
    try {
      await updateOrder(order.id, null, undefined, result)
      await load()
      toast.success(result === 'paid' ? (ar ? 'الدفع اتأكد' : 'Payment confirmed') : (ar ? 'الدفع اترفض' : 'Payment rejected'), '')
    } catch (e) {
      toast.error(ar ? 'مش قادر أحدّث الدفع' : 'Could not update the payment', '')
    }
  }

  async function addArea(event) {
    event.preventDefault()
    if (!areaForm.governorate.trim()) return
    try {
      await saveArea({ governorate: areaForm.governorate.trim(), area: areaForm.area.trim(), fee: Number(areaForm.fee) || 0 })
      setAreaForm({ governorate: '', area: '', fee: '' })
      setAreas(await adminAreas())
      toast.success(ar ? 'المنطقة اتضافت' : 'Area added', '')
    } catch (e) {
      toast.error(ar ? 'مش قادر أضيف المنطقة' : 'Could not add the area', '')
    }
  }

  async function removeArea(row) {
    if (!window.confirm(ar ? 'تحذف المنطقة دي؟' : 'Delete this area?')) return
    try {
      await deleteArea(row.id)
      setAreas((list) => list.filter((a) => a.id !== row.id))
    } catch (e) {
      toast.error(ar ? 'مش قادر أحذف المنطقة' : 'Could not delete the area', '')
    }
  }

  async function addCategory(event) {
    event.preventDefault()
    if (!catForm.name_ar.trim()) return
    try {
      await saveCategory(catForm)
      setCatForm({ name_ar: '', name_en: '' })
      setCategories(await adminCategories())
      toast.success(ar ? 'التصنيف اتضاف' : 'Category added', '')
    } catch (e) {
      toast.error(ar ? 'مش قادر أضيف التصنيف' : 'Could not add the category', '')
    }
  }

  /* سطر واحد = منتج. لو السطر فيه عربي وإنجليزي مع بعض (زي «رول شاش Gauze roll»)
     بينفصلوا؛ ولو فيه لغة واحدة بس بتتحفظ زي ما هي. */
  function parseList(text) {
    return String(text || '')
      .split(/\r?\n/)
      .map((line) => line.replace(/^\s*[-•*\d.\u0660-\u0669]+\s*/, '').trim())
      .filter(Boolean)
      .map((line) => {
        const arabic = /[\u0600-\u06FF]/.test(line)
        const latin = /[A-Za-z]/.test(line)
        if (arabic && latin) {
          const ar = line.replace(/[A-Za-z0-9()\-\/.,&+%'"\s]+$/, '').trim()
          const en = line.replace(/^[\u0600-\u06FF\s]+/, '').trim()
          return { name_ar: ar || line, name_en: en }
        }
        return arabic ? { name_ar: line, name_en: '' } : { name_ar: '', name_en: line }
      })
  }

  async function runImport(event) {
    event.preventDefault()
    const items = parseList(importText)
    if (!items.length) {
      toast.error(ar ? 'الصق قائمة منتجات الأول' : 'Paste a product list first', '')
      return
    }
    setImporting(true)
    try {
      const res = await importProducts({ category: importCat, items })
      setImportResult(res)
      toast.success(
        ar ? 'خلصنا القائمة' : 'List processed',
        ar ? `اتضاف ${res.added} · موجود بالفعل ${res.skipped}` : `${res.added} added · ${res.skipped} already there`
      )
      setProducts(await adminProducts())
      if (res.added > 0) setImportText('')
    } catch (e) {
      toast.error(ar ? 'مش قادر أضيف القائمة' : 'Could not import the list', String((e && e.message) || ''))
    }
    setImporting(false)
  }

  async function saveSettings(next) {
    try {
      await saveStoreSettings(next)
      setSettings((cur) => ({ ...cur, ...next }))
      toast.success(ar ? 'إعدادات المتجر اتحفظت' : 'Store settings saved', '')
    } catch (e) {
      toast.error(ar ? 'مش قادر أحفظ الإعدادات' : 'Could not save the settings', '')
    }
  }

  async function clearDemo() {
    if (!window.confirm(ar ? 'هيتمسح كل المنتجات التجريبية نهائي. تحب تكمّل؟' : 'All demo products will be deleted. Continue?')) return
    try {
      const res = await clearDemoProducts()
      toast.success(ar ? 'المنتجات التجريبية اتمسحت' : 'Demo products deleted', ar ? `${(res && res.deleted) || 0} منتج` : `${(res && res.deleted) || 0} products`)
      setProducts(await adminProducts())
    } catch (e) {
      toast.error(ar ? 'مش قادر أمسح المنتجات التجريبية' : 'Could not delete the demo products', '')
    }
  }

  const demoCount = products.filter((p) => p.is_demo).length
  const placeholderCount = products.filter((p) => p.price_is_placeholder).length
  const hiddenCount = products.filter((p) => !p.active).length
  const shownOrders = orderFilter ? orders.filter((o) => o.status === orderFilter) : orders

  return (
    <section className="store-admin">
      <header className="store-admin-head">
        <div>
          <h2>{ar ? 'متجر ميدكير الطبي' : 'Medcare Medical Store'}</h2>
          <p>
            {ar
              ? 'المنتجات، الطلبات، مناطق التوصيل، وإعدادات الدفع — كلها من هنا.'
              : 'Products, orders, delivery areas and payment settings, all from here.'}
          </p>
        </div>
        <div className="store-admin-tabs">
          {[
            ['orders', ar ? 'الطلبات' : 'Orders'],
            ['products', ar ? 'المنتجات' : 'Products'],
            ['delivery', ar ? 'التوصيل' : 'Delivery'],
            ['settings', ar ? 'الإعدادات' : 'Settings'],
          ].map(([key, label]) => (
            <button key={key} type="button" className={tab === key ? 'active' : ''} onClick={() => setTab(key)}>
              {label}
              {key === 'orders' && orders.filter((o) => o.status === 'new').length > 0 && (
                <b>{orders.filter((o) => o.status === 'new').length}</b>
              )}
            </button>
          ))}
        </div>
      </header>

      {loading && <p className="store-admin-empty">{ar ? 'بنجيب البيانات...' : 'Loading...'}</p>}

      {!loading && tab === 'orders' && (
        <div className="store-admin-block">
          <div className="store-admin-row store-admin-row--head">
            <select value={orderFilter} onChange={(e) => setOrderFilter(e.target.value)} aria-label={ar ? 'فلتر الحالة' : 'Status filter'}>
              <option value="">{ar ? 'كل الحالات' : 'All statuses'}</option>
              {ORDER_STATUSES.map((s) => (
                <option key={s} value={s}>{ar ? STATUS_LABEL[s][0] : STATUS_LABEL[s][1]}</option>
              ))}
            </select>
            <span className="store-admin-count">{shownOrders.length} {ar ? 'طلب' : 'orders'}</span>
          </div>

          {shownOrders.length === 0 ? (
            <p className="store-admin-empty">{ar ? 'مفيش طلبات لسه.' : 'No orders yet.'}</p>
          ) : (
            <ul className="store-admin-orders">
              {shownOrders.map((order) => (
                <li key={order.id} className={openOrder === order.id ? 'open' : ''}>
                  <button type="button" className="store-admin-order-head" onClick={() => setOpenOrder(openOrder === order.id ? null : order.id)}>
                    <span className="store-admin-order-no" dir="ltr">{order.order_no}</span>
                    <span className="store-admin-order-name">{order.customer_name}</span>
                    <span className="store-admin-order-total">{money(order.total, 'EGP', ar ? 'ar' : 'en')}</span>
                    <span className={`store-admin-status is-${order.status}`}>{ar ? STATUS_LABEL[order.status][0] : STATUS_LABEL[order.status][1]}</span>
                    <span className="store-admin-order-date">{new Date(order.created_at).toLocaleString(ar ? 'ar-EG' : 'en-GB')}</span>
                  </button>

                  {openOrder === order.id && (
                    <div className="store-admin-order-body">
                      <div className="store-admin-cols">
                        <div>
                          <h4>{ar ? 'العميل' : 'Customer'}</h4>
                          <p>{order.customer_name}</p>
                          <p dir="ltr">{order.phone}</p>
                          <p>{[order.governorate, order.area].filter(Boolean).join(' · ')}</p>
                          <p>{order.address}</p>
                          {order.notes && <p className="store-admin-muted">{ar ? 'ملاحظات العميل: ' : 'Customer notes: '}{order.notes}</p>}
                        </div>
                        <div>
                          <h4>{ar ? 'المنتجات' : 'Products'}</h4>
                          <ul className="store-admin-items">
                            {(order.items || []).map((item, i) => (
                              <li key={i}>
                                <span>{ar ? item.name_ar : item.name_en || item.name_ar} × {item.qty}</span>
                                <b>{money(item.line_total, 'EGP', ar ? 'ar' : 'en')}</b>
                              </li>
                            ))}
                          </ul>
                          <ul className="store-admin-sums">
                            <li><span>{ar ? 'المنتجات' : 'Products'}</span><b>{money(order.subtotal, 'EGP', ar ? 'ar' : 'en')}</b></li>
                            <li><span>{ar ? 'التوصيل' : 'Delivery'}</span><b>{money(order.delivery_fee, 'EGP', ar ? 'ar' : 'en')}</b></li>
                            <li className="total"><span>{ar ? 'الإجمالي' : 'Total'}</span><b>{money(order.total, 'EGP', ar ? 'ar' : 'en')}</b></li>
                          </ul>
                          <p className="store-admin-muted">{order.payment_method === 'online' ? (ar ? 'دفع أونلاين' : 'Paid online') : (ar ? 'كاش عند التسليم' : 'Cash on delivery')}</p>
                        </div>
                      </div>

                      {order.payment_method !== 'cod' && (
                        <div className="store-admin-payment">
                          <h4>{ar ? 'التحويل' : 'Transfer'}</h4>
                          <p>
                            {order.payment_method === 'vodafone_cash' ? (ar ? 'فودافون كاش' : 'Vodafone Cash') : 'InstaPay'}
                            {' · '}
                            <b dir="ltr">{order.payment_ref || '—'}</b>
                          </p>
                          <p>
                            {ar ? 'حالة الدفع: ' : 'Payment: '}
                            <b>
                              {order.payment_status === 'paid'
                                ? ar ? 'متأكد ✓' : 'Confirmed ✓'
                                : order.payment_status === 'rejected'
                                  ? ar ? 'مرفوض' : 'Rejected'
                                  : ar ? 'بانتظار التأكيد' : 'Awaiting confirmation'}
                            </b>
                          </p>
                          {order.payment_proof_url && (
                            <button
                              type="button"
                              className="store-admin-ghost"
                              onClick={async () => {
                                const url = await proofLink(order.payment_proof_url)
                                if (url) window.open(url, '_blank', 'noopener')
                                else toast.error(ar ? 'مش قادر أفتح الصورة' : 'Could not open the screenshot', '')
                              }}
                            >
                              {ar ? 'شوف صورة التحويل' : 'Open the screenshot'}
                            </button>
                          )}
                          {order.payment_status !== 'paid' && (
                            <div className="store-admin-pay-actions">
                              <button type="button" className="store-admin-primary" onClick={() => confirmPayment(order, 'paid')}>
                                {ar ? 'تأكيد الدفع' : 'Confirm payment'}
                              </button>
                              <button type="button" className="store-admin-danger" onClick={() => confirmPayment(order, 'rejected')}>
                                {ar ? 'رفض الدفع' : 'Reject payment'}
                              </button>
                            </div>
                          )}
                        </div>
                      )}

                      <div className="store-admin-order-tools">
                        <label>
                          <span>{ar ? 'حالة الطلب' : 'Order status'}</span>
                          <select value={order.status} onChange={(e) => changeStatus(order, e.target.value)}>
                            {ORDER_STATUSES.map((s) => (
                              <option key={s} value={s}>{ar ? STATUS_LABEL[s][0] : STATUS_LABEL[s][1]}</option>
                            ))}
                          </select>
                        </label>
                        <label className="wide">
                          <span>{ar ? 'ملاحظات داخلية' : 'Internal notes'}</span>
                          <textarea
                            rows={2}
                            defaultValue={order.admin_notes || ''}
                            onBlur={(e) => {
                              if ((e.target.value || '') !== (order.admin_notes || '')) saveNotes(order, e.target.value)
                            }}
                          />
                        </label>
                      </div>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {!loading && tab === 'products' && (
        <div className="store-admin-block">
          <div className="store-admin-row">
            {!form && (
              <button type="button" className="store-admin-primary" onClick={() => setForm({ ...EMPTY_PRODUCT })}>
                {ar ? 'منتج جديد' : 'New product'}
              </button>
            )}
            {demoCount > 0 && (
              <button type="button" className="store-admin-danger" onClick={clearDemo}>
                {ar ? `امسح المنتجات التجريبية (${demoCount})` : `Delete demo products (${demoCount})`}
              </button>
            )}
          </div>

          {form && (
            <form className="store-admin-form" onSubmit={submitProduct}>
              <div className="store-admin-fields">
                <label>
                  <span>{ar ? 'الاسم بالعربي' : 'Name (Arabic)'}</span>
                  <input type="text" value={form.name_ar} onChange={(e) => setField('name_ar', e.target.value)} required />
                </label>
                <label>
                  <span>{ar ? 'الاسم بالإنجليزي' : 'Name (English)'}</span>
                  <input type="text" value={form.name_en} onChange={(e) => setField('name_en', e.target.value)} dir="ltr" />
                </label>
                <label className="wide">
                  <span>{ar ? 'الوصف بالعربي' : 'Description (Arabic)'}</span>
                  <textarea rows={2} value={form.desc_ar} onChange={(e) => setField('desc_ar', e.target.value)} />
                </label>
                <label className="wide">
                  <span>{ar ? 'الوصف بالإنجليزي' : 'Description (English)'}</span>
                  <textarea rows={2} value={form.desc_en} onChange={(e) => setField('desc_en', e.target.value)} dir="ltr" />
                </label>
                <label>
                  <span>{ar ? 'التصنيف' : 'Category'}</span>
                  <select value={form.category_id || ''} onChange={(e) => setField('category_id', e.target.value)}>
                    <option value="">{ar ? 'بدون تصنيف' : 'No category'}</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>{ar ? c.name_ar : c.name_en || c.name_ar}</option>
                    ))}
                  </select>
                </label>
                <label>
                  <span>{ar ? 'سعر البيع' : 'Sale price'}</span>
                  <input type="number" min="0" step="0.01" value={form.price} onChange={(e) => setField('price', e.target.value)} />
                </label>
                <label>
                  <span>{ar ? 'سعر الشراء (لحساب الربح)' : 'Purchase price (for profit)'}</span>
                  <input type="number" min="0" step="0.01" value={form.cost_price} onChange={(e) => setField('cost_price', e.target.value)} />
                </label>
                <label>
                  <span>{ar ? 'الكمية في المخزون' : 'Stock quantity'}</span>
                  <input type="number" min="0" step="1" value={form.stock} onChange={(e) => setField('stock', e.target.value)} />
                </label>
                <label>
                  <span>{ar ? 'تنبيه عند' : 'Low stock at'}</span>
                  <input type="number" min="0" step="1" value={form.low_stock} onChange={(e) => setField('low_stock', e.target.value)} />
                </label>
                <label>
                  <span>{ar ? 'الحالة' : 'Status'}</span>
                  <select value={form.status} onChange={(e) => setField('status', e.target.value)}>
                    <option value="available">{ar ? 'متوفر' : 'Available'}</option>
                    <option value="out_of_stock">{ar ? 'غير متوفر' : 'Out of stock'}</option>
                    <option value="on_request">{ar ? 'حسب الطلب' : 'On request'}</option>
                  </select>
                </label>
                <label className="store-admin-check">
                  <input type="checkbox" checked={Boolean(form.price_is_placeholder)} onChange={(e) => setField('price_is_placeholder', e.target.checked)} />
                  <span>{ar ? 'السعر ده مؤقت' : 'This price is a placeholder'}</span>
                </label>
                <label>
                  <span>{ar ? 'وحدة البيع' : 'Unit'}</span>
                  <input type="text" value={form.unit_ar} onChange={(e) => setField('unit_ar', e.target.value)} placeholder={ar ? 'علبة / عدد / جهاز' : 'Box / piece / device'} />
                </label>
                <label className="wide">
                  <span>{ar ? 'الصورة' : 'Image'}</span>
                  <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" onChange={pickImage} disabled={uploading} />
                  {uploading && <small>{ar ? 'بنرفع الصورة...' : 'Uploading...'}</small>}
                  {form.image_url && (
                    <span className="store-admin-thumb">
                      <img src={form.image_url} alt="" />
                      <button type="button" onClick={() => setField('image_url', '')}>{ar ? 'شيل الصورة' : 'Remove'}</button>
                    </span>
                  )}
                </label>
                <label className="store-admin-check">
                  <input type="checkbox" checked={Boolean(form.is_demo)} onChange={(e) => setField('is_demo', e.target.checked)} />
                  <span>{ar ? 'منتج تجريبي (يتشال بزرار واحد)' : 'Demo product (removable in one click)'}</span>
                </label>
              </div>

              <div className="store-admin-form-actions">
                <button type="submit" className="store-admin-primary" disabled={saving}>
                  {saving ? (ar ? 'بنحفظ...' : 'Saving...') : (ar ? 'حفظ المنتج' : 'Save product')}
                </button>
                <button type="button" className="store-admin-ghost" onClick={() => setForm(null)}>{ar ? 'إلغاء' : 'Cancel'}</button>
              </div>
            </form>
          )}

          <form className="store-admin-cat" onSubmit={addCategory}>
            <input type="text" value={catForm.name_ar} onChange={(e) => setCatForm({ ...catForm, name_ar: e.target.value })} placeholder={ar ? 'تصنيف جديد بالعربي' : 'New category (Arabic)'} />
            <input type="text" value={catForm.name_en} onChange={(e) => setCatForm({ ...catForm, name_en: e.target.value })} placeholder="New category (English)" dir="ltr" />
            <button type="submit" className="store-admin-ghost">{ar ? 'إضافة تصنيف' : 'Add category'}</button>
          </form>

          <form className="store-admin-import" onSubmit={runImport}>
            <h4>{ar ? 'إضافة قائمة منتجات ملصوقة' : 'Add a pasted product list'}</h4>
            <p className="store-admin-note">
              {ar
                ? 'سطر لكل منتج، عربي أو إنجليزي أو الاتنين مع بعض. اللي موجود بالفعل بيتخطى، والجديد بيتضاف غير مفعّل وبسعر صفر لحد ما تحدد السعر — وأي منتج موجود سعره وكميته وتعديلاته مش بتتغيّر.'
                : 'One product per line, Arabic or English or both. Anything already in the store is skipped; new items are added inactive at zero price until you set one. Nothing existing is ever changed.'}
            </p>
            <div className="store-admin-import-row">
              <select value={importCat} onChange={(e) => setImportCat(e.target.value)} aria-label={ar ? 'التصنيف' : 'Category'}>
                <option value="">{ar ? 'بدون تصنيف' : 'No category'}</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.slug}>{ar ? c.name_ar : c.name_en || c.name_ar}</option>
                ))}
              </select>
              <button type="submit" className="store-admin-primary" disabled={importing}>
                {importing ? (ar ? 'بنضيف...' : 'Adding...') : (ar ? 'أضف الناقص' : 'Add what is missing')}
              </button>
            </div>
            <textarea
              rows={5}
              value={importText}
              onChange={(e) => setImportText(e.target.value)}
              placeholder={ar ? 'رول شاش\nباندج ضاغط\nSuction catheter' : 'Gauze roll\nCompression bandage\nSuction catheter'}
            />
            {importResult && (
              <p className="store-admin-note store-admin-import-out">
                {ar
                  ? `اتضاف ${importResult.added} منتج، و${importResult.skipped} كانوا موجودين بالفعل.`
                  : `${importResult.added} added, ${importResult.skipped} already in the store.`}
              </p>
            )}
          </form>

          {hiddenCount > 0 && (
            <p className="store-admin-note">
              {ar
                ? `${hiddenCount} منتج مخفي عن المتجر. اضغط «إظهار» على أي منتج عشان يرجع تاني.`
                : `${hiddenCount} products are hidden from the store. Press "Show" on any of them to bring it back.`}
            </p>
          )}

          {placeholderCount > 0 && (
            <p className="store-admin-note store-admin-ph-note">
              {ar
                ? `${placeholderCount} منتج بسعر مؤقت. افتح المنتج، حط السعر الحقيقي، وشيل علامة «سعر مؤقت» — العلامة بتتشال لوحدها أول ما تحفظ بسعر جديد.`
                : `${placeholderCount} products still carry a placeholder price. Open one, set the real price and clear the "placeholder price" tick — saving a new price clears it.`}
            </p>
          )}

          {products.length === 0 ? (
            <p className="store-admin-empty">{ar ? 'مفيش منتجات. ابدأ بمنتج جديد.' : 'No products yet. Start with a new product.'}</p>
          ) : (
            <div className="store-admin-table">
              <div className="store-admin-table-head">
                <span>{ar ? 'المنتج' : 'Product'}</span>
                <span>{ar ? 'السعر' : 'Price'}</span>
                <span>{ar ? 'المخزون' : 'Stock'}</span>
                <span>{ar ? 'الحالة' : 'Status'}</span>
                <span />
              </div>
              {products.map((p) => (
                <div className="store-admin-table-row" key={p.id}>
                  <span className="store-admin-prod">
                    {p.image_url ? <img src={p.image_url} alt="" /> : <i aria-hidden="true" />}
                    <span>
                      <b>{ar ? p.name_ar : p.name_en || p.name_ar}</b>
                      <small>
                        {ar ? p.category_ar || 'بدون تصنيف' : p.category_en || p.category_ar || 'No category'}
                        {p.is_demo && <em>{ar ? 'تجريبي' : 'demo'}</em>}
                      </small>
                    </span>
                  </span>
                  <span className="store-admin-price">
                    {money(p.price, 'EGP', ar ? 'ar' : 'en')}
                    {p.price_is_placeholder && (
                      <em className="store-admin-ph" title={ar ? 'سعر مؤقت — عدّله' : 'Placeholder price — change it'}>
                        {ar ? 'سعر مؤقت' : 'placeholder'}
                      </em>
                    )}
                  </span>
                  <span className={Number(p.stock) <= Number(p.low_stock || 0) ? 'low' : ''}>{p.stock}</span>
                  <span className={`store-admin-status is-${productState(p)}`}>
                    {ar ? STATE_LABEL[productState(p)][0] : STATE_LABEL[productState(p)][1]}
                  </span>
                  <span className="store-admin-row-tools">
                    <button type="button" onClick={() => setForm({ ...EMPTY_PRODUCT, ...p, price: p.price ?? '', cost_price: p.cost_price ?? '', stock: p.stock ?? 0 })}>
                      {ar ? 'تعديل' : 'Edit'}
                    </button>
                    {p.active ? (
                      <button type="button" className="danger" onClick={() => hide(p)}>{ar ? 'إخفاء' : 'Hide'}</button>
                    ) : (
                      <button type="button" onClick={() => restore(p)}>{ar ? 'إظهار' : 'Show'}</button>
                    )}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {!loading && tab === 'delivery' && (
        <div className="store-admin-block">
          <p className="store-admin-note">
            {ar
              ? 'سعر التوصيل بيتحدد بالمنطقة. لو مفيش سعر للمنطقة بنستخدم سعر المحافظة، ولو مفيش للاتنين الطلب بيترفض.'
              : 'Delivery is priced by area. If an area has no price we use the governorate price; with neither, the order is refused.'}
          </p>

          <form className="store-admin-cat" onSubmit={addArea}>
            <input type="text" value={areaForm.governorate} onChange={(e) => setAreaForm({ ...areaForm, governorate: e.target.value })} placeholder={ar ? 'المحافظة' : 'Governorate'} />
            <input type="text" value={areaForm.area} onChange={(e) => setAreaForm({ ...areaForm, area: e.target.value })} placeholder={ar ? 'المنطقة (اختياري)' : 'Area (optional)'} />
            <input type="number" min="0" step="0.01" value={areaForm.fee} onChange={(e) => setAreaForm({ ...areaForm, fee: e.target.value })} placeholder={ar ? 'السعر' : 'Fee'} />
            <button type="submit" className="store-admin-ghost">{ar ? 'إضافة' : 'Add'}</button>
          </form>

          <div className="store-admin-table store-admin-table--areas">
            <div className="store-admin-table-head">
              <span>{ar ? 'المحافظة' : 'Governorate'}</span>
              <span>{ar ? 'المنطقة' : 'Area'}</span>
              <span>{ar ? 'السعر' : 'Fee'}</span>
              <span />
            </div>
            {areas.map((row) => (
              <div className="store-admin-table-row" key={row.id}>
                <span>{row.governorate}</span>
                <span>{row.area || (ar ? 'كل المحافظة' : 'Whole governorate')}</span>
                <span>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    defaultValue={row.fee}
                    onBlur={async (e) => {
                      const fee = Number(e.target.value) || 0
                      if (fee === Number(row.fee)) return
                      await saveArea({ id: row.id, governorate: row.governorate, area: row.area, fee, active: row.active })
                      setAreas(await adminAreas())
                      toast.success(ar ? 'السعر اتحدّث' : 'Fee updated', '')
                    }}
                  />
                </span>
                <span className="store-admin-row-tools">
                  <button type="button" className="danger" onClick={() => removeArea(row)}>{ar ? 'حذف' : 'Delete'}</button>
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {!loading && tab === 'settings' && settings && (
        <div className="store-admin-block store-admin-settings">
          <label className="store-admin-check">
            <input
              type="checkbox"
              checked={Boolean(settings.online_payment_enabled)}
              onChange={(e) => saveSettings({ online_payment_enabled: e.target.checked })}
            />
            <span>
              {ar ? 'تشغيل التحويل (فودافون كاش وإنستاباي)' : 'Enable transfer payment (Vodafone Cash and InstaPay)'}
              <small>
                {ar
                  ? 'لما يتقفل، العميل بيشوف كاش عند التسليم بس.'
                  : 'When off, the customer only sees cash on delivery.'}
              </small>
            </span>
          </label>

          <label>
            <span>{ar ? 'رقم فودافون كاش' : 'Vodafone Cash number'}</span>
            <input
              type="text"
              dir="ltr"
              defaultValue={settings.vodafone_cash_number || ''}
              placeholder="01xxxxxxxxx"
              onBlur={(e) => {
                const v = e.target.value.trim()
                if (v !== (settings.vodafone_cash_number || '')) saveSettings({ vodafone_cash_number: v })
              }}
            />
          </label>

          <label>
            <span>{ar ? 'عنوان إنستاباي' : 'InstaPay address'}</span>
            <input
              type="text"
              dir="ltr"
              defaultValue={settings.instapay_handle || ''}
              placeholder="name@instapay"
              onBlur={(e) => {
                const v = e.target.value.trim()
                if (v !== (settings.instapay_handle || '')) saveSettings({ instapay_handle: v })
              }}
            />
          </label>

          <label className="store-admin-check">
            <input
              type="checkbox"
              checked={Boolean(settings.require_payment_proof)}
              onChange={(e) => saveSettings({ require_payment_proof: e.target.checked })}
            />
            <span>
              {ar ? 'لازم صورة تحويل مع كل طلب تحويل' : 'Require a transfer screenshot'}
              <small>{ar ? 'لو مقفول، رقم العملية كفاية.' : 'When off, the reference alone is enough.'}</small>
            </span>
          </label>

          <label>
            <span>{ar ? 'توصيل مجاني فوق (اختياري)' : 'Free delivery over (optional)'}</span>
            <input
              type="number"
              min="0"
              step="0.01"
              defaultValue={settings.free_delivery_over ?? ''}
              onBlur={(e) => saveSettings({ free_delivery_over: e.target.value })}
            />
          </label>

          <p className="store-admin-note">
            {ar
              ? 'الدفع عند التسليم شغال دايمًا. التحويل بيظهر للعميل بس لما السويتش شغال والرقم أو العنوان متسجلين.'
              : 'Cash on delivery is always on. Transfer only appears to the customer when the switch is on and the number or handle is filled in.'}
          </p>
        </div>
      )}
    </section>
  )
}

export default AdminStore
