import { useMemo, useState } from 'react'
import { useLang } from '../i18n'
import { usePageMeta } from '../lib/pageMeta'
import Navbar from './Navbar'
import Footer from './Footer'
import BottomBar from './BottomBar'
import ChatBot from './ChatBot'
import { toast } from '../lib/toast'
import FilterMenu from './FilterMenu'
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

export function StoreHero({ ar, title, subtitle }) {
  return (
    <section className="store-hero">
      <div className="store-hero-inner">
        <p className="store-kicker">{ar ? 'متجر ميدكير الطبي' : 'Medcare Medical Store'}</p>
        <h1>{title}</h1>
        <p>{subtitle}</p>
      </div>
    </section>
  )
}

export function CartButton({ ar, items }) {
  const count = cartCount(items)
  return (
    <a className="store-cart-btn" href="/store/cart" aria-label={ar ? 'سلة المشتريات' : 'Shopping cart'}>
      <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        <path
          d="M4 5h2.2l2.1 9.4a2 2 0 0 0 2 1.6h6.9a2 2 0 0 0 2-1.6L21 8H7"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="10.5" cy="19" r="1.5" fill="currentColor" />
        <circle cx="17.5" cy="19" r="1.5" fill="currentColor" />
      </svg>
      <span>{ar ? 'السلة' : 'Cart'}</span>
      {count > 0 && <b>{count}</b>}
    </a>
  )
}

export function AvailabilityTag({ ar, product }) {
  const state = availability(product)
  const label =
    state === 'available'
      ? ar ? 'متوفر' : 'In stock'
      : state === 'on_request'
        ? ar ? 'يوفَّر حسب الطلب' : 'On request'
        : ar ? 'غير متوفر' : 'Out of stock'
  return <span className={`store-tag store-tag--${state}`}>{label}</span>
}

function ProductCard({ ar, product, onAdd }) {
  const images = productImages(product)
  const price = productPrice(product)
  const state = availability(product)

  return (
    <article className="store-card">
      <a className="store-card-media" href={`/store/${product.slug}`}>
        {images.length ? (
          <img src={images[0]} alt={ar ? product.name_ar : product.name_en || product.name_ar} loading="lazy" />
        ) : (
          <span className="store-card-ph" aria-hidden="true">
            <svg viewBox="0 0 24 24" focusable="false">
              <path d="M3 7h2l2 10h12l2-8H6" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
              <circle cx="9.5" cy="20" r="1.4" fill="currentColor" />
              <circle cx="17" cy="20" r="1.4" fill="currentColor" />
            </svg>
          </span>
        )}
        <AvailabilityTag ar={ar} product={product} />
      </a>

      <div className="store-card-body">
        <h3>
          <a href={`/store/${product.slug}`}>{ar ? product.name_ar : product.name_en || product.name_ar}</a>
        </h3>
        <p className="store-card-desc">{ar ? product.desc_ar : product.desc_en || product.desc_ar}</p>
        <div className="store-card-foot">
          <strong className="store-price">{money(price, 'EGP', ar ? 'ar' : 'en')}</strong>
          {state === 'available' ? (
            <button type="button" className="store-add" onClick={() => onAdd(product)}>
              {ar ? 'أضف للسلة' : 'Add to cart'}
            </button>
          ) : (
            <a className="store-add store-add--ghost" href={`/store/${product.slug}`}>
              {state === 'on_request' ? (ar ? 'اطلبه' : 'Request it') : (ar ? 'شوف التفاصيل' : 'See details')}
            </a>
          )}
        </div>
      </div>
    </article>
  )
}

function Store() {
  const { lang } = useLang()
  const ar = lang === 'ar'
  usePageMeta(lang)

  const { products, categories } = useStore()
  const cartItems = useCart()

  const [query, setQuery] = useState('')
  const [cats, setCats] = useState([])
  const [states, setStates] = useState([])
  const [sort, setSort] = useState('new')

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase()
    let list = products.filter((p) => {
      if (cats.length && !cats.includes(p.category_id)) return false
      if (states.length && !states.includes(availability(p))) return false
      if (!q) return true
      const hay = [p.name_ar, p.name_en, p.desc_ar, p.desc_en].filter(Boolean).join(' ').toLowerCase()
      return hay.includes(q)
    })
    if (sort === 'price-asc') list = [...list].sort((a, b) => productPrice(a) - productPrice(b))
    if (sort === 'price-desc') list = [...list].sort((a, b) => productPrice(b) - productPrice(a))
    return list
  }, [products, cats, states, sort, query])

  const stateOptions = [
    { value: 'available', label: ar ? 'متوفر' : 'In stock' },
    { value: 'on_request', label: ar ? 'حسب الطلب' : 'On request' },
    { value: 'out_of_stock', label: ar ? 'غير متوفر' : 'Out of stock' },
  ]
  const catOptions = useMemo(() => {
    const used = new Set(products.map((p) => p.category_id))
    return categories
      .filter((c) => used.has(c.id))
      .map((c) => ({ value: c.id, label: ar ? c.name_ar : c.name_en || c.name_ar }))
  }, [products, categories, ar])
  const filterCount = cats.length + states.length

  const onAdd = (product) => {
    addToCart(product.id, 1)
    toast.success(
      ar ? 'اتضاف للسلة' : 'Added to cart',
      ar ? (product.name_ar || '') : (product.name_en || product.name_ar || '')
    )
  }

  return (
    <>
      <Navbar />
      <main className="store-page">
        <StoreHero
          ar={ar}
          title={ar ? 'مستلزمات طبية لرعاية أهلك في البيت' : 'Medical supplies for care at home'}
          subtitle={
            ar
              ? 'مستلزمات وأدوات وأجهزة يحتاجها مريض الرعاية المنزلية، توصل لعنوانك، والدفع عند التسليم.'
              : 'The supplies, tools and devices a home-care patient needs, delivered to your address, paid on delivery.'
          }
        />

        <div className="store-toolbar">
          <label className="store-search">
            <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
              <circle cx="11" cy="11" r="6.4" fill="none" stroke="currentColor" strokeWidth="1.9" />
              <path d="M15.8 15.8 21 21" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
            </svg>
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={ar ? 'ابحث عن مستلزم أو جهاز...' : 'Search for a supply or device...'}
              aria-label={ar ? 'بحث في المتجر' : 'Search the store'}
            />
          </label>

          <div className="store-filters">
            <div className="store-filter">
              <FilterMenu
                options={catOptions}
                selected={cats}
                onChange={setCats}
                label={ar ? 'التصنيفات' : 'Categories'}
              />
            </div>
            <div className="store-filter">
              <FilterMenu
                options={stateOptions}
                selected={states}
                onChange={setStates}
                label={ar ? 'التوفر' : 'Availability'}
              />
            </div>
            <select value={sort} onChange={(e) => setSort(e.target.value)} aria-label={ar ? 'الترتيب' : 'Sort'}>
              <option value="new">{ar ? 'الأحدث' : 'Newest'}</option>
              <option value="price-asc">{ar ? 'السعر: الأقل أولًا' : 'Price: low to high'}</option>
              <option value="price-desc">{ar ? 'السعر: الأعلى أولًا' : 'Price: high to low'}</option>
            </select>
            <div className="store-actions-row">
            <CartButton ar={ar} items={cartItems} />
            <button
              type="button"
              className="store-help"
              onClick={() => window.dispatchEvent(new Event('medcare-chat-open'))}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                <path d="M12 3.2c-4.9 0-8.8 3.5-8.8 7.9 0 2.4 1.2 4.5 3.1 5.9l-.8 3.3 3.6-1.6c.9.2 1.9.4 2.9.4 4.9 0 8.8-3.5 8.8-7.9S16.9 3.2 12 3.2z" fill="currentColor" />
              </svg>
              <span>{ar ? 'مساعد' : 'Help'}</span>
            </button>
            </div>
          </div>
        </div>

        {filterCount > 0 && (
          <p className="store-filter-note">
            {ar ? `فلتر شغال: ${filterCount}` : `Filters on: ${filterCount}`}
            <button
              type="button"
              onClick={() => {
                setCats([])
                setStates([])
              }}
            >
              {ar ? 'امسح الفلتر' : 'Clear filters'}
            </button>
          </p>
        )}

        {shown.length === 0 ? (
          <div className="store-empty">
            <strong>{ar ? 'مفيش منتجات معروضة دلوقتي' : 'No products yet'}</strong>
            <p>
              {ar
                ? 'المتجر لسه بيتجهز. لو محتاج مستلزم طبي معين كلّمنا على واتساب وهنوفّرهولك.'
                : 'The store is still being set up. If you need a specific medical supply, message us on WhatsApp and we will get it.'}
            </p>
          </div>
        ) : (
          <div className="store-grid">
            {shown.map((product) => (
              <ProductCard key={product.id} ar={ar} product={product} onAdd={onAdd} />
            ))}
          </div>
        )}
      </main>
      <Footer />
      <BottomBar />
      <ChatBot />
    </>
  )
}

export default Store
