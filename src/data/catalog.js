import { useEffect, useState } from 'react'
import { services as base } from './services'
import { supabase } from '../lib/supabase.js'

/* كتالوج الخدمات في وقت التشغيل: الخدمات الأساسية جوه الكود، وأي خدمة بتتضاف
   من لوحة الإدارة بتتقرا من الداتابيز وبتندمج معاها بنفس الشكل. لو الداتابيز
   مش متاحة بنرجع للقائمة الأصلية زي ما هي. */

let current = base
const subscribers = new Set()

export function getServices() {
  return current
}

function setCatalog(list) {
  current = list
  subscribers.forEach((fn) => {
    try {
      fn(current)
    } catch (e) {
      /* مشكلة في مشترك واحد مش توقف الباقي */
    }
  })
}

export function useServices() {
  const [list, setList] = useState(current)
  useEffect(() => {
    subscribers.add(setList)
    setList(current)
    return () => subscribers.delete(setList)
  }, [])
  return list
}

export async function loadCatalog() {
  if (!supabase) return current
  try {
    const { data, error } = await supabase.rpc('public_services_catalog')
    if (error || !Array.isArray(data) || data.length === 0) return current
    const asList = (arr) => (Array.isArray(arr) ? arr : [])
    const sideAr = (arr) => asList(arr).map((x) => (typeof x === 'string' ? x : x.ar)).filter(Boolean)
    const sideEn = (arr) => asList(arr).map((x) => (typeof x === 'string' ? x : x.en)).filter(Boolean)

    const merged = data.map((row) => {
      const known = base.find((s) => s.slug === row.slug) || {}
      const req = asList(row.requirements)
      const inc = asList(row.includes)
      const faq = asList(row.faq)
      return {
        ...known,
        id: row.id,
        slug: row.slug,
        icon: row.icon || known.icon || '🩺',
        priceFrom: row.price === null || row.price === undefined ? null : Number(row.price),
        /* أسعار المدد المسعّرة لكل خدمة: المصدر الوحيد للسعر هو جدول الأسعار
           في الإدارة (service_prices)، مش الكود. */
        prices: asList(row.prices)
          .map((p) => ({ duration: String(p.duration || ''), price: Number(p.price) || 0 }))
          .filter((p) => p.duration && p.price > 0),
        title: row.title || known.title,
        titleEn: row.title_en || known.titleEn || '',
        desc: row.desc || known.desc || '',
        duration: row.duration
          ? { ar: row.duration, en: row.duration_en || known.duration?.en || row.duration }
          : known.duration,
        requirements: known.requirements || (req.length ? { ar: sideAr(req), en: sideEn(req) } : null),
        includes: inc.length ? { ar: sideAr(inc), en: sideEn(inc) } : known.includes || null,
        faq: faq.length
          ? {
              ar: faq.map((f) => ({ q: f.q_ar || f.q || '', a: f.a_ar || f.a || '' })).filter((f) => f.q),
              en: faq.map((f) => ({ q: f.q_en || f.q_ar || f.q || '', a: f.a_en || f.a_ar || f.a || '' })).filter((f) => f.q),
            }
          : null,
        descEn: row.desc_en || '',
        soon: Boolean(row.soon),
      }
    })
    setCatalog(merged)
    return merged
  } catch (e) {
    return current
  }
}
