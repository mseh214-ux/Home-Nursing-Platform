import { useEffect, useState } from 'react'

/* إعدادات العرض: المظهر وحجم الخط.

   الأصل في الاتنين إنهم يتبعوا التليفون: مفيش اختيار محفوظ = بنقرا نظام
   الجهاز نفسه (الوضع الغامق/الفاتح، وحجم الخط اللي المتصفح شغال بيه).
   الاختيار اليدوي بيتحفظ وبيغلب النظام.

   كل كتابة بتعدي من هنا، فصفحة الإعدادات والنافبار وشعار الوضع الليلي
   بيتفقوا، وتغيير وضع التليفون بيتطبّق والصفحة مفتوحة من غير تحميل. */

const THEME_KEY = 'medcare-theme'
const FONT_KEY = 'medcare-fontsize'
const LIGHT_BG = '#f7f9fc'
const DARK_BG = '#002868'
const listeners = new Set()

/* الاختيار المحفوظ للمظهر: light أو dark أو system (مفيش اختيار) */
export function themePref() {
  try {
    const saved = localStorage.getItem(THEME_KEY)
    if (saved === 'dark' || saved === 'light') return saved
  } catch (e) {
    /* التخزين مقفول: بنمشي على النظام */
  }
  return 'system'
}

function systemDark() {
  try {
    return window.matchMedia('(prefers-color-scheme: dark)').matches
  } catch (e) {
    return false
  }
}

export function resolvedTheme(pref = themePref()) {
  if (pref === 'dark' || pref === 'light') return pref
  return systemDark() ? 'dark' : 'light'
}

function paint(theme) {
  const root = document.documentElement
  root.setAttribute('data-theme', theme)
  const meta = document.querySelector('meta[name="theme-color"]')
  if (meta) meta.setAttribute('content', theme === 'dark' ? DARK_BG : LIGHT_BG)
}

function notify() {
  const pref = themePref()
  const theme = resolvedTheme(pref)
  listeners.forEach((fn) => fn(pref, theme))
}

/* تغيير المظهر: 'system' بيمسح الاختيار المحفوظ ويرجّعه للتليفون */
export function setThemePref(pref) {
  try {
    if (pref === 'dark' || pref === 'light') localStorage.setItem(THEME_KEY, pref)
    else localStorage.removeItem(THEME_KEY)
  } catch (e) {
    /* التخزين مقفول: الاختيار بيمشي على الصفحة دي بس */
  }
  paint(resolvedTheme(pref))
  notify()
}

export function onThemeChange(fn) {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

/* المظهر الحالي جوه كومبوننت، وبيتحدّث لو المستخدم أو النظام غيّروه */
export function useTheme() {
  const [state, setState] = useState(() => ({
    pref: themePref(),
    theme: resolvedTheme(),
  }))
  useEffect(() => onThemeChange((pref, theme) => setState({ pref, theme })), [])
  return state
}

/* حجم الخط: 'system' (مفيش فرض) أو 'normal' أو 'large' */
export function fontPref() {
  try {
    const saved = localStorage.getItem(FONT_KEY)
    if (saved === 'large' || saved === 'normal') return saved
  } catch (e) {
    /* التخزين مقفول: بنمشي على حجم الجهاز */
  }
  return 'system'
}

export function setFontPref(pref) {
  try {
    if (pref === 'large' || pref === 'normal') localStorage.setItem(FONT_KEY, pref)
    else localStorage.removeItem(FONT_KEY)
  } catch (e) {
    /* التخزين مقفول: الاختيار بيمشي على الصفحة دي بس */
  }
  const root = document.documentElement
  if (pref === 'large' || pref === 'normal') root.setAttribute('data-fontsize', pref)
  else root.removeAttribute('data-fontsize')
}

/* بيتنادى مرة عند تشغيل الموقع: بيظبط المظهر الحالي، وبيسمع لتغيير وضع
   التليفون طول ما الصفحة مفتوحة */
export function installDisplaySync() {
  paint(resolvedTheme())
  let mq
  try {
    mq = window.matchMedia('(prefers-color-scheme: dark)')
  } catch (e) {
    return
  }
  const onChange = () => {
    if (themePref() !== 'system') return
    paint(resolvedTheme('system'))
    notify()
  }
  if (mq.addEventListener) mq.addEventListener('change', onChange)
  else if (mq.addListener) mq.addListener(onChange)
}
