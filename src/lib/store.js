import { useEffect, useState } from 'react'
import { supabase } from './supabase.js'

/* Medcare Medical Store: catalog, cart and orders.
   The catalog is public (read-only), the cart lives on the device, and an
   order is only written by the database function store_place_order, which
   checks the stock and the price itself. */

const CART_KEY = 'medcare-store-cart'

/* ---------- catalog ---------- */

let catalog = { products: [], categories: [], areas: [], settings: null, loaded: false }
const subscribers = new Set()

function publish(next) {
  catalog = next
  subscribers.forEach((fn) => {
    try {
      fn(catalog)
    } catch (e) {
      /* one broken subscriber must not stop the rest */
    }
  })
}

export function getStore() {
  return catalog
}

export function useStore() {
  const [state, setState] = useState(catalog)
  useEffect(() => {
    subscribers.add(setState)
    setState(catalog)
    if (!catalog.loaded) loadStore()
    return () => subscribers.delete(setState)
  }, [])
  return state
}

export async function loadStore(force = false) {
  if (!supabase) return catalog
  if (catalog.loaded && !force) return catalog
  try {
    const [products, categories, settings, areas] = await Promise.all([
      supabase
        .from('store_products')
        .select('id,slug,category_id,name_ar,name_en,desc_ar,desc_en,price,stock,low_stock,status,image_url,images,unit_ar,unit_en,sort_order,active,is_demo,image_is_photo,image_source,image_author,image_license,image_license_url')
        .eq('active', true)
        .order('sort_order', { ascending: true })
        .order('created_at', { ascending: false }),
      supabase
        .from('store_categories')
        .select('id,slug,name_ar,name_en,sort_order')
        .eq('active', true)
        .order('sort_order', { ascending: true }),
      supabase
        .from('store_settings')
        .select('delivery_fee,free_delivery_over,payment_methods,currency,online_payment_enabled,payment_provider,vodafone_cash_number,instapay_handle,require_payment_proof')
        .eq('id', 1)
        .maybeSingle(),
      supabase
        .from('store_delivery_areas')
        .select('id,governorate,area,fee,active')
        .eq('active', true),
    ])

    publish({
      products: Array.isArray(products.data) ? products.data : [],
      categories: Array.isArray(categories.data) ? categories.data : [],
      areas: Array.isArray(areas.data) ? areas.data : [],
      settings: settings.data || null,
      loaded: true,
    })
  } catch (e) {
    publish({ ...catalog, loaded: true })
  }
  return catalog
}

export function productImages(product) {
  const list = []
  if (product && product.image_url) list.push(product.image_url)
  if (product && Array.isArray(product.images)) {
    product.images.forEach((img) => {
      const url = typeof img === 'string' ? img : img && img.url
      if (url && !list.includes(url)) list.push(url)
    })
  }
  return list
}

export function productPrice(product) {
  const n = Number(product && product.price)
  return Number.isFinite(n) ? n : 0
}

export function availability(product) {
  if (!product) return 'out_of_stock'
  if (product.status === 'on_request') return 'on_request'
  if (product.status === 'out_of_stock') return 'out_of_stock'
  /* من غير سعر أو من غير مخزون مينفعش يبان متوفر */
  if (Number(product.stock) <= 0 || productPrice(product) <= 0) return 'out_of_stock'
  return 'available'
}

export function canBuy(product, qty = 1) {
  return availability(product) === 'available' && Number(product.stock) >= qty
}

/* ---------- cart ---------- */

function readCartRaw() {
  try {
    const parsed = JSON.parse(localStorage.getItem(CART_KEY) || '[]')
    if (!Array.isArray(parsed)) return []
    return parsed
      .filter((row) => row && typeof row.id === 'string')
      .map((row) => ({ id: row.id, qty: Math.max(1, Number(row.qty) || 1) }))
  } catch (e) {
    return []
  }
}

let cart = readCartRaw()
const cartSubscribers = new Set()

function publishCart() {
  try {
    localStorage.setItem(CART_KEY, JSON.stringify(cart))
  } catch (e) {
    /* private mode: the cart still works for this tab */
  }
  cartSubscribers.forEach((fn) => {
    try {
      fn(cart)
    } catch (e) {
      /* ignore */
    }
  })
}

export function useCart() {
  const [items, setItems] = useState(cart)
  useEffect(() => {
    cartSubscribers.add(setItems)
    setItems(cart)
    return () => cartSubscribers.delete(setItems)
  }, [])
  return items
}

export function cartCount(items = cart) {
  return items.reduce((sum, row) => sum + row.qty, 0)
}

export function addToCart(productId, qty = 1) {
  const n = Math.max(1, Number(qty) || 1)
  const found = cart.find((row) => row.id === productId)
  if (found) found.qty += n
  else cart = [...cart, { id: productId, qty: n }]
  publishCart()
}

export function setCartQty(productId, qty) {
  const n = Number(qty) || 0
  if (n <= 0) {
    cart = cart.filter((row) => row.id !== productId)
  } else {
    cart = cart.map((row) => (row.id === productId ? { ...row, qty: n } : row))
  }
  publishCart()
}

export function removeFromCart(productId) {
  cart = cart.filter((row) => row.id !== productId)
  publishCart()
}

export function clearCart() {
  cart = []
  publishCart()
}

/* the cart rows joined with the live catalog: price and stock always current */
export function cartLines(items, products) {
  return items
    .map((row) => {
      const product = products.find((p) => p.id === row.id)
      if (!product) return null
      const price = productPrice(product)
      return {
        product,
        qty: row.qty,
        price,
        lineTotal: price * row.qty,
        tooMany: availability(product) !== 'available' || row.qty > Number(product.stock),
      }
    })
    .filter(Boolean)
}

/* سعر التوصيل بيتحدد من جدول مناطق التوصيل: سعر المنطقة الأول، وبعده سعر
   المحافظة، ولو مفيش صف للمنطقة يبقى المكان مش مغطّى. */
export function deliveryFeeFor(areas, governorate, area) {
  if (!Array.isArray(areas) || !governorate) return null
  const exact = areas.find((row) => row.governorate === governorate && row.area && row.area === area)
  if (exact) return Number(exact.fee) || 0
  const whole = areas.find((row) => row.governorate === governorate && !row.area)
  if (whole) return Number(whole.fee) || 0
  return null
}

export function cartTotals(lines, settings, areas, governorate, area) {
  const subtotal = lines.reduce((sum, line) => sum + line.lineTotal, 0)
  let delivery = deliveryFeeFor(areas, governorate, area)
  const freeOver = settings && settings.free_delivery_over
  if (delivery !== null && freeOver !== null && freeOver !== undefined && Number(freeOver) > 0 && subtotal >= Number(freeOver)) {
    delivery = 0
  }
  return { subtotal, delivery, total: delivery === null ? null : subtotal + delivery }
}

/* ---------- orders ---------- */

export async function placeOrder({ customerName, phone, governorate, area, address, notes, items, paymentMethod, paymentRef, paymentProofUrl }) {
  if (!supabase) throw new Error('store-unavailable')
  const payload = {
    customer_name: customerName,
    phone,
    governorate,
    area,
    address,
    notes,
    payment_method: paymentMethod || 'cod',
    payment_ref: paymentRef || '',
    payment_proof_url: paymentProofUrl || '',
    items: items.map((row) => ({ product_id: row.id, qty: row.qty })),
  }
  const { data, error } = await supabase.rpc('store_place_order', { p: payload })
  if (error) throw error
  return data
}

/* ---------- admin ---------- */

export async function adminProducts() {
  if (!supabase) return []
  const { data, error } = await supabase.rpc('admin_store_products')
  if (error) throw error
  return Array.isArray(data) ? data : []
}

export async function saveProduct(row) {
  if (!supabase) throw new Error('store-unavailable')
  const { data, error } = await supabase.rpc('admin_store_product_save', { p: row })
  if (error) throw error
  return data
}

export async function hideProduct(id) {
  if (!supabase) throw new Error('store-unavailable')
  const { error } = await supabase.rpc('admin_store_product_delete', { p_id: id })
  if (error) throw error
}

export async function restoreProduct(id) {
  if (!supabase) throw new Error('store-unavailable')
  const { error } = await supabase.rpc('admin_store_product_restore', { p_id: id })
  if (error) throw error
}

export async function adminOrders(status) {
  if (!supabase) return []
  const { data, error } = await supabase.rpc('admin_store_orders', { p_status: status || null })
  if (error) throw error
  return Array.isArray(data) ? data : []
}

export async function updateOrder(id, status, adminNotes, payment) {
  if (!supabase) throw new Error('store-unavailable')
  const { error } = await supabase.rpc('admin_store_order_update', {
    p_id: id,
    p_status: status || null,
    p_admin_notes: adminNotes === undefined ? null : adminNotes,
    p_payment: payment || null,
  })
  if (error) throw error
}

/* إثبات التحويل: بيتخزن في باكت خاص، والأدمن بس هو اللي بيقدر يفتحه بلينك مؤقت */
export async function uploadPaymentProof(file) {
  if (!supabase) throw new Error('store-unavailable')
  if (!file || !/^image\//.test(file.type || '')) throw new Error('proof-rejected')
  if (file.size > 4 * 1024 * 1024) throw new Error('proof-too-large')

  const ext = (file.name || '').split('.').pop().toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg'
  const id =
    typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(16).slice(2)}`

  const path = `${id}.${ext}`
  const { error } = await supabase.storage.from('store-proofs').upload(path, file, {
    cacheControl: '3600',
    upsert: false,
    contentType: file.type,
  })
  if (error) throw error
  return path
}

export async function proofLink(path) {
  if (!supabase || !path) return null
  const { data, error } = await supabase.storage.from('store-proofs').createSignedUrl(path, 600)
  if (error) return null
  return data && data.signedUrl
}

export async function saveStoreSettings(row) {
  if (!supabase) throw new Error('store-unavailable')
  const { error } = await supabase.rpc('admin_store_settings_save', { p: row })
  if (error) throw error
}

export async function adminCategories() {
  if (!supabase) return []
  const { data, error } = await supabase
    .from('store_categories')
    .select('id,slug,name_ar,name_en,active,sort_order')
    .order('sort_order', { ascending: true })
  if (error) throw error
  return Array.isArray(data) ? data : []
}

export async function saveCategory({ id, name_ar, name_en }) {
  if (!supabase) throw new Error('store-unavailable')
  if (id) {
    const { error } = await supabase.from('store_categories').update({ name_ar, name_en }).eq('id', id)
    if (error) throw error
    return
  }
  const slug = (name_en || name_ar || 'category')
    .toLowerCase()
    .replace(/[^a-z0-9\u0600-\u06FF]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40) || `cat-${Date.now()}`
  const { error } = await supabase.from('store_categories').insert({ slug, name_ar, name_en: name_en || name_ar })
  if (error) throw error
}

export async function deleteCategory(id) {
  if (!supabase) throw new Error('store-unavailable')
  const { error } = await supabase.from('store_categories').delete().eq('id', id)
  if (error) throw error
}

/* إضافة قائمة منتجات ملصوقة: الدالة بتضيف الناقص بس، وما بتلمسش أي منتج
   موجود (لا سعر ولا كمية ولا تعديل) */
export async function importProducts({ category, items }) {
  if (!supabase) throw new Error('store-unavailable')
  const { data, error } = await supabase.rpc('admin_store_import', { p: { category: category || '', items } })
  if (error) throw error
  return data
}

export async function adminAreas() {
  if (!supabase) return []
  const { data, error } = await supabase.rpc('admin_store_areas')
  if (error) throw error
  return Array.isArray(data) ? data : []
}

export async function saveArea(row) {
  if (!supabase) throw new Error('store-unavailable')
  const { data, error } = await supabase.rpc('admin_store_area_save', { p: row })
  if (error) throw error
  return data
}

export async function deleteArea(id) {
  if (!supabase) throw new Error('store-unavailable')
  const { error } = await supabase.rpc('admin_store_area_delete', { p_id: id })
  if (error) throw error
}

export async function adminStoreSettings() {
  if (!supabase) return null
  const { data, error } = await supabase.rpc('admin_store_settings')
  if (error) throw error
  return data
}

export async function clearDemoProducts() {
  if (!supabase) throw new Error('store-unavailable')
  const { data, error } = await supabase.rpc('admin_store_demo_clear')
  if (error) throw error
  return data
}

const PRODUCT_BUCKET = 'store-products'

export async function uploadProductImage(file) {
  if (!supabase) throw new Error('store-unavailable')
  if (!file || !/^image\//.test(file.type || '')) throw new Error('image-rejected')
  if (file.size > 4 * 1024 * 1024) throw new Error('image-too-large')

  const ext = (file.name || '').split('.').pop().toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg'
  const id =
    typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(16).slice(2)}`

  const path = `${id}.${ext}`
  const { error } = await supabase.storage.from(PRODUCT_BUCKET).upload(path, file, {
    cacheControl: '3600',
    upsert: false,
    contentType: file.type,
  })
  if (error) throw error

  const { data } = supabase.storage.from(PRODUCT_BUCKET).getPublicUrl(path)
  return data.publicUrl
}

export const ORDER_STATUSES = [
  'new',
  'awaiting_payment',
  'reviewing',
  'awaiting_customer',
  'confirmed',
  'preparing',
  'ready',
  'delivered',
  'cancelled',
]

export function money(value, currency = 'EGP', lang = 'ar') {
  const n = Number(value) || 0
  const text = n.toLocaleString(lang === 'ar' ? 'ar-EG' : 'en-GB', { maximumFractionDigits: 2 })
  return lang === 'ar' ? `${text} ج.م` : `EGP ${text}`
}
