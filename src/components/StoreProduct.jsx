import { useEffect, useState } from 'react'
import { useLang } from '../i18n'
import Navbar from './Navbar'
import Footer from './Footer'
import BottomBar from './BottomBar'
import ChatBot from './ChatBot'
import { toast } from '../lib/toast'
import {
  addToCart,
  availability,
  cartCount,
  money,
  productImages,
  productPrice,
  useCart,
  useStore,
} from '../lib/store'
import { AvailabilityTag, CartButton } from './Store'

/* اسم المصور في كومنز بييجي ساعات مكرر أو «Unknown author» — بنضيفه مرة واحدة
   وبنسيبه فاضي لو مش معروف */
function creditAuthor(raw) {
  const text = String(raw || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\breal name:\s*/gi, '')
    .split(/\s+(?:pl\.wiki|commons|wikipedia)\s*:/i)[0]
    .replace(/\s+/g, ' ')
    .trim()
  if (!text) return ''
  const half = text.slice(0, Math.floor(text.length / 2))
  const clean = text.endsWith(half + half) ? half : text
  if (/unknown/i.test(clean)) return ''
  return clean.slice(0, 80)
}

function StoreProduct({ slug }) {
  const { lang } = useLang()
  const ar = lang === 'ar'
  const { products, loaded } = useStore()
  const cartItems = useCart()
  const [qty, setQty] = useState(1)
  const [active, setActive] = useState(0)

  const product = products.find((p) => p.slug === slug)

  useEffect(() => {
    if (!product) return
    const name = ar ? product.name_ar : product.name_en || product.name_ar
    document.title = `${name} | ${ar ? 'متجر ميدكير' : 'Medcare Store'}`
  }, [product, ar])

  if (!loaded) {
    return (
      <>
        <Navbar />
        <main className="store-page">
          <div className="store-empty"><strong>{ar ? 'بنجيب المنتج...' : 'Loading the product...'}</strong></div>
        </main>
        <Footer />
      </>
    )
  }

  if (!product) {
    return (
      <>
        <Navbar />
        <main className="store-page">
          <div className="store-empty">
            <strong>{ar ? 'المنتج ده مش موجود' : 'This product is not here'}</strong>
            <p>
              {ar
                ? 'يمكن اتشال من المتجر. ارجع للمتجر تشوف المتاح، أو كلّمنا على واتساب.'
                : 'It may have been removed. Go back to the store to see what is available, or message us on WhatsApp.'}
            </p>
            <a className="store-primary" href="/store">{ar ? 'رجوع للمتجر' : 'Back to the store'}</a>
          </div>
        </main>
        <Footer />
        <BottomBar />
        <ChatBot />
      </>
    )
  }

  const images = productImages(product)
  const price = productPrice(product)
  const state = availability(product)
  const maxQty = Math.max(1, Number(product.stock) || 1)
  const name = ar ? product.name_ar : product.name_en || product.name_ar
  const desc = ar ? product.desc_ar : product.desc_en || product.desc_ar
  const unit = ar ? product.unit_ar : product.unit_en || product.unit_ar

  const add = () => {
    if (state !== 'available') return
    addToCart(product.id, qty)
    toast.success(ar ? 'اتضاف للسلة' : 'Added to cart', `${name} × ${qty}`)
  }

  return (
    <>
      <Navbar />
      <main className="store-page store-product-page">
        <nav className="store-crumbs" aria-label={ar ? 'مسار الصفحة' : 'Breadcrumb'}>
          <a href="/store">{ar ? 'المتجر' : 'Store'}</a>
          <span aria-hidden="true">/</span>
          <span>{name}</span>
          <CartButton ar={ar} items={cartItems} />
        </nav>

        <div className="store-product">
          <div className="store-product-media">
            {images.length ? (
              <img src={images[active]} alt={name} />
            ) : (
              <span className="store-card-ph store-card-ph--big" aria-hidden="true">
                <svg viewBox="0 0 24 24" focusable="false">
                  <path d="M3 7h2l2 10h12l2-8H6" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </span>
            )}
            {product.image_is_photo && product.image_license && /by/i.test(product.image_license) && (
              <p className="store-credit">
                {ar ? 'الصورة: ' : 'Photo: '}
                {creditAuthor(product.image_author) ? `${creditAuthor(product.image_author)} · ` : ''}
                {product.image_license_url ? (
                  <a href={product.image_license_url} target="_blank" rel="noopener noreferrer">{product.image_license}</a>
                ) : (
                  product.image_license
                )}
                {product.image_source && (
                  <>
                    {' · '}
                    <a href={product.image_source} target="_blank" rel="noopener noreferrer">{ar ? 'المصدر' : 'source'}</a>
                  </>
                )}
              </p>
            )}

            {images.length > 1 && (
              <div className="store-thumbs">
                {images.map((src, i) => (
                  <button
                    key={src}
                    type="button"
                    className={i === active ? 'active' : ''}
                    onClick={() => setActive(i)}
                    aria-label={`${ar ? 'صورة' : 'Image'} ${i + 1}`}
                  >
                    <img src={src} alt="" />
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="store-product-info">
            <AvailabilityTag ar={ar} product={product} />
            <h1>{name}</h1>
            <p className="store-price store-price--big">{money(price, 'EGP', ar ? 'ar' : 'en')}</p>
            {unit && <p className="store-unit">{unit}</p>}
            {desc && <p className="store-product-desc">{desc}</p>}

            {state === 'available' ? (
              <div className="store-buy">
                <div className="store-qty">
                  <button type="button" onClick={() => setQty((q) => Math.max(1, q - 1))} aria-label={ar ? 'أقل' : 'Less'}>−</button>
                  <input
                    type="number"
                    min="1"
                    max={maxQty}
                    value={qty}
                    onChange={(e) => setQty(Math.min(maxQty, Math.max(1, Number(e.target.value) || 1)))}
                    aria-label={ar ? 'الكمية' : 'Quantity'}
                  />
                  <button type="button" onClick={() => setQty((q) => Math.min(maxQty, q + 1))} aria-label={ar ? 'أكتر' : 'More'}>+</button>
                </div>
                <button type="button" className="store-primary" onClick={add}>
                  {ar ? 'أضف للسلة' : 'Add to cart'}
                </button>
              </div>
            ) : (
              <div className="store-buy">
                <p className="store-note">
                  {state === 'on_request'
                    ? ar ? 'المنتج ده بنوفّره حسب الطلب. اطلبه وهنبلغك بالسعر ومدة التوفير.' : 'This product is supplied on request. Ask for it and we will tell you the price and how long it takes.'
                    : ar ? 'خلص من المخزون دلوقتي. كلّمنا على واتساب ونبلغك أول ما يوصل.' : 'Out of stock right now. Message us on WhatsApp and we will tell you when it is back.'}
                </p>
                <a className="store-primary" href="/store/cart">{ar ? 'السلة' : 'Cart'}</a>
              </div>
            )}

            {state === 'available' && Number(product.stock) <= Number(product.low_stock || 0) && (
              <p className="store-note">{ar ? `باقي ${product.stock} في المخزون` : `Only ${product.stock} left in stock`}</p>
            )}

            <a className="store-back" href="/store">{ar ? '← رجوع للمتجر' : '← Back to the store'}</a>
          </div>
        </div>
      </main>
      <Footer />
      <BottomBar />
      <ChatBot />
    </>
  )
}

export default StoreProduct
