import { useEffect, useMemo, useState } from 'react'
import { useLang } from '../i18n'
import Navbar from './Navbar'
import Footer from './Footer'
import BottomBar from './BottomBar'
import ChatBot from './ChatBot'
import AreaField from './AreaField'
import Select from './Select'
import { GOVERNORATES } from '../data/egypt'
import { toast } from '../lib/toast'
import {
  availability,
  cartLines,
  cartTotals,
  clearCart,
  deliveryFeeFor,
  money,
  placeOrder,
  productImages,
  removeFromCart,
  setCartQty,
  uploadPaymentProof,
  useCart,
  useStore,
} from '../lib/store'

function Cart() {
  const { lang } = useLang()
  const ar = lang === 'ar'
  const { products, areas, settings, loaded } = useStore()
  const items = useCart()

  const lines = useMemo(() => cartLines(items, products), [items, products])

  const [governorate, setGovernorate] = useState('')
  const [area, setArea] = useState('')
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [address, setAddress] = useState('')
  const [notes, setNotes] = useState('')
  const [payment, setPayment] = useState('cod')
  const [paymentRef, setPaymentRef] = useState('')
  const [proofPath, setProofPath] = useState('')
  const [proofUploading, setProofUploading] = useState(false)
  const [sending, setSending] = useState(false)
  const [done, setDone] = useState(null)

  const vfNumber = (settings && settings.vodafone_cash_number) || ''
  const instaHandle = (settings && settings.instapay_handle) || ''
  const transferOn = Boolean(settings && settings.online_payment_enabled) && Boolean(vfNumber || instaHandle)
  const needProof = Boolean(settings && settings.require_payment_proof)
  const isTransfer = payment !== 'cod'
  const totals = cartTotals(lines, settings, areas, governorate, area)
  const feeKnown = totals.delivery !== null

  useEffect(() => {
    document.title = ar ? 'سلة المشتريات | متجر ميدكير' : 'Your cart | Medcare Store'
  }, [ar])

  /* لو مكانش فيه سعر لليختاره، بنقول له إن المكان مش مغطّى بدل ما نأكد طلب مستحيل */
  const submit = async (event) => {
    event.preventDefault()
    if (sending) return
    if (!lines.length) return
    if (lines.some((line) => line.tooMany)) {
      toast.error(ar ? 'فيه كمية أكبر من المتاح' : 'A quantity is above the stock', ar ? 'عدّل الكميات الأول' : 'Adjust the quantities first')
      return
    }
    if (!feeKnown) {
      toast.error(ar ? 'التوصيل للمنطقة دي مش متاح' : 'Delivery is not available to this area', '')
      return
    }

    if (isTransfer && paymentRef.trim().length < 4) {
      toast.error(ar ? 'اكتب رقم عملية التحويل' : 'Enter the transfer reference', '')
      return
    }
    if (isTransfer && needProof && !proofPath) {
      toast.error(ar ? 'ارفع صورة التحويل' : 'Upload the transfer screenshot', '')
      return
    }

    setSending(true)
    try {
      const order = await placeOrder({
        customerName: name,
        phone,
        governorate,
        area,
        address,
        notes,
        paymentMethod: payment,
        paymentRef: isTransfer ? paymentRef.trim() : '',
        paymentProofUrl: isTransfer ? proofPath : '',
        items: items,
      })
      clearCart()
      setDone(order)
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } catch (e) {
      const raw = String((e && e.message) || '')
      const message = raw.includes('area-not-covered')
        ? ar ? 'التوصيل للمنطقة دي مش متاح دلوقتي' : 'Delivery to this area is not available yet'
        : raw.includes('unavailable-product')
          ? ar ? 'منتج في السلة خلص من المخزون' : 'A product in the cart is out of stock'
          : raw.includes('transfer-payment-off')
            ? ar ? 'التحويل لسه متوقف' : 'Transfer payment is still switched off'
            : raw.includes('payment-ref-required')
              ? ar ? 'اكتب رقم عملية التحويل' : 'Enter the transfer reference'
              : raw.includes('payment-proof-required')
                ? ar ? 'ارفع صورة التحويل' : 'Upload the transfer screenshot'
            : raw.includes('name-required')
              ? ar ? 'اكتب الاسم' : 'Enter the name'
              : raw.includes('phone-required')
                ? ar ? 'اكتب رقم موبايل صحيح' : 'Enter a valid mobile number'
                : raw.includes('address-required')
                  ? ar ? 'اكتب العنوان بالتفصيل' : 'Enter the full address'
                  : raw.includes('governorate-required')
                    ? ar ? 'اختار المحافظة' : 'Choose the governorate'
                    : ar ? 'مقدرناش نسجّل الطلب، جرب تاني' : 'We could not save the order, try again'
      toast.error(ar ? 'الطلب ما اتحفظش' : 'The order was not saved', message)
    } finally {
      setSending(false)
    }
  }

  if (done) {
    return (
      <>
        <Navbar />
        <main className="store-page">
          <div className="store-done">
            <span className="store-done-icon" aria-hidden="true">✓</span>
            <h1>{ar ? 'تم استلام طلبك' : 'Your order is in'}</h1>
            <p>{ar ? 'رقم الطلب' : 'Order number'}</p>
            <strong className="store-order-no" dir="ltr">{done.order_no}</strong>
            <ul className="store-done-list">
              <li><span>{ar ? 'المنتجات' : 'Products'}</span><b>{money(done.subtotal, 'EGP', ar ? 'ar' : 'en')}</b></li>
              <li><span>{ar ? 'التوصيل' : 'Delivery'}</span><b>{money(done.delivery_fee, 'EGP', ar ? 'ar' : 'en')}</b></li>
              <li className="total"><span>{ar ? 'الإجمالي' : 'Total'}</span><b>{money(done.total, 'EGP', ar ? 'ar' : 'en')}</b></li>
            </ul>
            <p className="store-note">
              {done.payment_status === 'awaiting'
                ? ar
                  ? 'طلبك محفوظ وبانتظار تأكيد التحويل. أول ما نتأكد من الدفع هنبدأ التجهيز وهنكلمك للتوصيل.'
                  : 'Your order is saved and waiting for the transfer to be confirmed. Once we check the payment we start preparing it and call you for delivery.'
                : ar
                  ? 'هنكلمك على الرقم اللي كتبته لتأكيد الطلب والتوصيل. الدفع عند التسليم.'
                  : 'We will call the number you gave to confirm the order and delivery. Payment on delivery.'}
            </p>
            {done.payment_status === 'awaiting' && (
              <p className="store-note store-note--warn">
                {ar ? 'حالة الطلب: بانتظار تأكيد الدفع' : 'Order status: awaiting payment confirmation'}
              </p>
            )}
            <a className="store-primary" href="/store">{ar ? 'كمّل تسوق' : 'Keep shopping'}</a>
          </div>
        </main>
        <Footer />
        <BottomBar />
        <ChatBot />
      </>
    )
  }

  return (
    <>
      <Navbar />
      <main className="store-page">
        <div className="store-cart-head">
          <h1>{ar ? 'سلة المشتريات' : 'Your cart'}</h1>
          <a href="/store">{ar ? 'كمّل تسوق' : 'Keep shopping'}</a>
        </div>

        {!loaded ? (
          <div className="store-empty"><strong>{ar ? 'بنجهّز السلة...' : 'Loading the cart...'}</strong></div>
        ) : lines.length === 0 ? (
          <div className="store-empty">
            <strong>{ar ? 'السلة فاضية' : 'Your cart is empty'}</strong>
            <p>{ar ? 'اختار من المنتجات اللي في المتجر وابدأ الطلب.' : 'Pick something from the store and start your order.'}</p>
            <a className="store-primary" href="/store">{ar ? 'روح للمتجر' : 'Go to the store'}</a>
          </div>
        ) : (
          <div className="store-cart-grid">
            <div className="store-cart-lines">
              {lines.map((line) => {
                const images = productImages(line.product)
                const pname = ar ? line.product.name_ar : line.product.name_en || line.product.name_ar
                const max = Math.max(1, Number(line.product.stock) || 1)
                return (
                  <div className="store-line" key={line.product.id}>
                    <a className="store-line-media" href={`/store/${line.product.slug}`}>
                      {images.length ? <img src={images[0]} alt={pname} /> : <span className="store-card-ph" aria-hidden="true" />}
                    </a>
                    <div className="store-line-body">
                      <a className="store-line-name" href={`/store/${line.product.slug}`}>{pname}</a>
                      <span className="store-line-price">{money(line.price, 'EGP', ar ? 'ar' : 'en')}</span>
                      {line.tooMany && (
                        <span className="store-line-warn">
                          {availability(line.product) !== 'available'
                            ? ar ? 'المنتج خلص من المخزون' : 'Out of stock'
                            : ar ? `المتاح ${line.product.stock} بس` : `Only ${line.product.stock} available`}
                        </span>
                      )}
                      <div className="store-line-actions">
                        <div className="store-qty store-qty--sm">
                          <button type="button" onClick={() => setCartQty(line.product.id, line.qty - 1)} aria-label={ar ? 'أقل' : 'Less'}>−</button>
                          <input
                            type="number"
                            min="1"
                            max={max}
                            value={line.qty}
                            onChange={(e) => setCartQty(line.product.id, Math.min(max, Math.max(1, Number(e.target.value) || 1)))}
                            aria-label={ar ? 'الكمية' : 'Quantity'}
                          />
                          <button type="button" onClick={() => setCartQty(line.product.id, Math.min(max, line.qty + 1))} aria-label={ar ? 'أكتر' : 'More'}>+</button>
                        </div>
                        <button type="button" className="store-line-remove" onClick={() => removeFromCart(line.product.id)}>
                          {ar ? 'شيل' : 'Remove'}
                        </button>
                      </div>
                    </div>
                    <strong className="store-line-total">{money(line.lineTotal, 'EGP', ar ? 'ar' : 'en')}</strong>
                  </div>
                )
              })}
            </div>

            <form className="store-checkout" onSubmit={submit}>
              <h2>{ar ? 'بيانات التوصيل' : 'Delivery details'}</h2>

              <label className="auth-field">
                <span>{ar ? 'الاسم' : 'Name'}</span>
                <input type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder={ar ? 'اسم المستلم' : 'Recipient name'} required />
              </label>

              <label className="auth-field">
                <span>{ar ? 'رقم الموبايل' : 'Mobile number'}</span>
                <input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="01xxxxxxxxx" dir="ltr" required />
              </label>

              <label className="auth-field">
                <span>{ar ? 'المحافظة' : 'Governorate'}</span>
                <Select value={governorate} onChange={(v) => { setGovernorate(v); setArea('') }}>
                  <option value="">{ar ? 'اختار المحافظة' : 'Choose the governorate'}</option>
                  {GOVERNORATES.map((gov) => (
                    <option key={gov} value={gov}>{gov}</option>
                  ))}
                </Select>
              </label>

              <AreaField
                governorate={governorate}
                value={area}
                onChange={setArea}
                label={ar ? 'المنطقة' : 'Area'}
                placeholder={ar ? 'اسم المنطقة' : 'Area name'}
                chooseLabel={ar ? 'اختار المنطقة' : 'Choose the area'}
                otherLabel={ar ? 'منطقة تانية' : 'Another area'}
              />

              <label className="auth-field">
                <span>{ar ? 'العنوان بالتفصيل' : 'Full address'}</span>
                <textarea value={address} onChange={(e) => setAddress(e.target.value)} rows={3} placeholder={ar ? 'الشارع، رقم العمارة، الدور، علامة مميزة' : 'Street, building, floor, a landmark'} required />
              </label>

              <label className="auth-field">
                <span>{ar ? 'ملاحظات (اختياري)' : 'Notes (optional)'}</span>
                <input type="text" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder={ar ? 'أي تفاصيل تساعدنا' : 'Anything that helps us'} />
              </label>

              <fieldset className="store-pay">
                <legend>{ar ? 'طريقة الدفع' : 'Payment method'}</legend>
                <label className={payment === 'cod' ? 'store-pay-opt active' : 'store-pay-opt'}>
                  <input type="radio" name="pay" value="cod" checked={payment === 'cod'} onChange={() => setPayment('cod')} />
                  <span>{ar ? 'كاش عند التسليم' : 'Cash on delivery'}</span>
                </label>
                <label className={transferOn ? (payment === 'vodafone_cash' ? 'store-pay-opt active' : 'store-pay-opt') : 'store-pay-opt disabled'}>
                  <input
                    type="radio"
                    name="pay"
                    value="vodafone_cash"
                    checked={payment === 'vodafone_cash'}
                    disabled={!transferOn || !vfNumber}
                    onChange={() => setPayment('vodafone_cash')}
                  />
                  <span>
                    {ar ? 'فودافون كاش' : 'Vodafone Cash'}
                    {!vfNumber && <small>{ar ? ' (لسه متوقف)' : ' (not live yet)'}</small>}
                  </span>
                </label>
                <label className={transferOn ? (payment === 'instapay' ? 'store-pay-opt active' : 'store-pay-opt') : 'store-pay-opt disabled'}>
                  <input
                    type="radio"
                    name="pay"
                    value="instapay"
                    checked={payment === 'instapay'}
                    disabled={!transferOn || !instaHandle}
                    onChange={() => setPayment('instapay')}
                  />
                  <span>
                    {ar ? 'إنستاباي' : 'InstaPay'}
                    {!instaHandle && <small>{ar ? ' (لسه متوقف)' : ' (not live yet)'}</small>}
                  </span>
                </label>
              </fieldset>

              {isTransfer && (
                <div className="store-transfer">
                  <p className="store-transfer-amount">
                    {ar ? 'حوّل المبلغ ده:' : 'Transfer this amount:'} <b>{feeKnown ? money(totals.total, 'EGP', ar ? 'ar' : 'en') : '—'}</b>
                  </p>
                  <p className="store-transfer-to">
                    {payment === 'vodafone_cash' ? (ar ? 'رقم فودافون كاش' : 'Vodafone Cash number') : (ar ? 'عنوان إنستاباي' : 'InstaPay address')}
                    <b dir="ltr">{payment === 'vodafone_cash' ? vfNumber : instaHandle}</b>
                  </p>
                  <label className="auth-field">
                    <span>{ar ? 'رقم عملية التحويل' : 'Transfer reference'}</span>
                    <input type="text" value={paymentRef} onChange={(e) => setPaymentRef(e.target.value)} dir="ltr" placeholder={ar ? 'رقم العملية من الرسالة' : 'The reference from the message'} />
                  </label>
                  <label className="auth-field">
                    <span>{ar ? (needProof ? 'صورة التحويل' : 'صورة التحويل (اختياري)') : (needProof ? 'Transfer screenshot' : 'Transfer screenshot (optional)')}</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      disabled={proofUploading}
                      onChange={async (e) => {
                        const file = e.target.files && e.target.files[0]
                        if (!file) return
                        setProofUploading(true)
                        try {
                          setProofPath(await uploadPaymentProof(file))
                          toast.success(ar ? 'الصورة اترفعت' : 'Screenshot uploaded', '')
                        } catch (err) {
                          toast.error(ar ? 'مش قادر أرفع الصورة' : 'Could not upload the screenshot', '')
                        }
                        setProofUploading(false)
                      }}
                    />
                    {proofUploading && <small>{ar ? 'بنرفع...' : 'Uploading...'}</small>}
                    {proofPath && <small>{ar ? 'الصورة اتسجلت ✓' : 'Screenshot attached ✓'}</small>}
                  </label>
                  <p className="store-fine">
                    {ar
                      ? 'الطلب هيفضل «بانتظار تأكيد الدفع» لحد ما نتأكد من التحويل.'
                      : 'The order stays "awaiting payment confirmation" until we check the transfer.'}
                  </p>
                </div>
              )}

              <ul className="store-sum">
                <li><span>{ar ? 'المنتجات' : 'Products'}</span><b>{money(totals.subtotal, 'EGP', ar ? 'ar' : 'en')}</b></li>
                <li>
                  <span>{ar ? 'التوصيل' : 'Delivery'}</span>
                  <b>{feeKnown ? money(totals.delivery, 'EGP', ar ? 'ar' : 'en') : (ar ? 'اختار المنطقة' : 'Choose the area')}</b>
                </li>
                <li className="total">
                  <span>{ar ? 'الإجمالي' : 'Total'}</span>
                  <b>{feeKnown ? money(totals.total, 'EGP', ar ? 'ar' : 'en') : '—'}</b>
                </li>
              </ul>

              {!feeKnown && governorate && (
                <p className="store-note store-note--warn">
                  {ar ? 'مفيش توصيل للعنوان ده دلوقتي. جرّب منطقة تانية أو كلّمنا على واتساب.' : 'There is no delivery to this address yet. Try another area or message us on WhatsApp.'}
                </p>
              )}

              <button type="submit" className="store-primary store-primary--wide" disabled={sending || !feeKnown}>
                {sending ? (ar ? 'بنسجّل الطلب...' : 'Saving the order...') : (ar ? 'أكد الطلب' : 'Confirm the order')}
              </button>
              <p className="store-fine">{ar ? 'مش محتاج تسجيل دخول. بنكلمك لتأكيد الطلب.' : 'No account needed. We call you to confirm.'}</p>
            </form>
          </div>
        )}
      </main>
      <Footer />
      <BottomBar />
      <ChatBot />
    </>
  )
}

export default Cart
