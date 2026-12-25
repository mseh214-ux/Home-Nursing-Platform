import { Children, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useLang } from '../i18n'

/* قايمة منسدلة بشكل الموقع بدل select الأصلي: خلفية بيضا، حدود ناعمة،
   وعلامة صح على المختار. بتشتغل بالكيبورد (فووق/تحت/Enter/Escape)
   وبتقفل لو دُست بره. */
function Select({
  value,
  onChange,
  options,
  children,
  placeholder,
  disabled = false,
  ariaLabel,
  className = '',
}) {
  const { t } = useLang()
  const [open, setOpen] = useState(false)
  const [pos, setPos] = useState(null)
  const [active, setActive] = useState(-1)
  const boxRef = useRef(null)
  const btnRef = useRef(null)
  const popRef = useRef(null)

  /* ممكن تتمرر الخيارات كـ options، أو تتكتب جوه كـ <option> زي الـ select
     الأصلي بالظبط — الشكل واحد في الحالتين. */
  const list = Array.isArray(options) && options.length
    ? options
    : Children.toArray(children)
        .filter(Boolean)
        .map((child) => ({
          value: child.props?.value,
          label: child.props?.children,
          disabled: Boolean(child.props?.disabled),
        }))

  /* القيم ممكن تيجي رقم من <option> ونص من الحالة، فالمقارنة بالنص */
  const same = (a, b) => String(a ?? '') === String(b ?? '')
  const current = list.find((option) => same(option.value, value)) || null

  useEffect(() => {
    if (!open) return undefined
    const onDown = (event) => {
      if (boxRef.current?.contains(event.target)) return
      if (popRef.current?.contains(event.target)) return
      setOpen(false)
    }
    const onKey = (event) => {
      if (event.key === 'Escape') {
        setOpen(false)
        btnRef.current?.focus()
      }
    }
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  useEffect(() => {
    if (!open) return
    const index = list.findIndex((option) => same(option.value, value) && !option.disabled)
    setActive(index < 0 ? list.findIndex((option) => !option.disabled) : index)
  }, [open])

  /* القايمة بتتحرك بـ position: fixed عشان تطلع بره حدود أي شيت فيه تمرير،
     وبتفتح لفوق لو المساحة تحت الزرار مش كفاية. */
  const measure = () => {
    const el = btnRef.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    const needed = Math.min(520, list.length * 46 + 12)
    const below = window.innerHeight - rect.bottom - 14
    const above = rect.top - 14
    const up = below < needed && above > below
    const maxHeight = Math.max(150, Math.min(520, up ? above : below))
    const rtl = getComputedStyle(el).direction === 'rtl'
    setPos({
      up,
      top: Math.round(rect.bottom + 6),
      bottom: Math.round(window.innerHeight - rect.top + 6),
      left: Math.round(rect.left),
      right: Math.round(window.innerWidth - rect.right),
      width: Math.round(rect.width),
      maxHeight: Math.round(maxHeight),
      rtl,
    })
  }

  useLayoutEffect(() => {
    if (open) measure()
  }, [open, list.length])

  useEffect(() => {
    if (!open) return undefined

    const openedAt = Date.now()
    const onScroll = (event) => {
      /* التمرير جوه القايمة نفسها مش بيفتح/يقفل حاجة */
      if (popRef.current && event.target instanceof Node && popRef.current.contains(event.target)) return
      /* الصفحة اتحركت والقايمة مفتوحة: بنقفلها زي سلوك الموبايل الطبيعي */
      if (Date.now() - openedAt < 180) return
      setOpen(false)
    }
    const onMove = () => measure()

    window.addEventListener('scroll', onScroll, true)
    window.addEventListener('resize', onMove)
    return () => {
      window.removeEventListener('scroll', onScroll, true)
      window.removeEventListener('resize', onMove)
    }
  }, [open, list.length])

  const pick = (next) => {
    setOpen(false)
    if (next !== value) onChange(next)
  }

  const onTriggerKey = (event) => {
    if (event.key === 'ArrowDown' || event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      setOpen(true)
    }
  }

  /* التحرك بالكيبورد بيتخطى الخيارات المقفولة */
  const step = (from, direction) => {
    let index = from
    for (let guard = 0; guard < list.length; guard += 1) {
      index += direction
      if (index < 0 || index >= list.length) return from
      if (!list[index].disabled) return index
    }
    return from
  }

  const onListKey = (event) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      setActive((index) => step(index, 1))
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      setActive((index) => step(index, -1))
    } else if (event.key === 'Enter') {
      event.preventDefault()
      const option = list[active]
      if (option && !option.disabled) pick(option.value)
    }
  }

  return (
    <div className={`ui-select ${className}`.trim()} ref={boxRef}>
      <button
        type="button"
        ref={btnRef}
        className={open ? 'ui-select-btn is-open' : 'ui-select-btn'}
        onClick={() => setOpen((was) => !was)}
        onKeyDown={onTriggerKey}
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={ariaLabel || placeholder || t('اختار')}
      >
        <span className={current ? 'ui-select-value' : 'ui-select-value is-empty'}>
          {current ? current.label : placeholder || t('اختار')}
        </span>
        <svg className="ui-select-chevron" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false">
          <path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>

      {open && pos && createPortal(
        <div
          ref={popRef}
          className="ui-select-pop"
          role="listbox"
          style={{
            top: pos.up ? 'auto' : pos.top,
            bottom: pos.up ? pos.bottom : 'auto',
            left: pos.rtl ? 'auto' : pos.left,
            right: pos.rtl ? pos.right : 'auto',
            minWidth: pos.width,
            maxHeight: pos.maxHeight,
          }} aria-label={ariaLabel || placeholder} onKeyDown={onListKey}
        >
          {list.map((option, index) => {
            const chosen = option.value === value
            return (
              <button
                key={option.value}
                type="button"
                role="option"
                aria-selected={chosen}
                aria-disabled={option.disabled ? 'true' : undefined}
                disabled={option.disabled}
                className={`ui-select-option${chosen ? ' is-on' : ''}${index === active ? ' is-active' : ''}${option.disabled ? ' is-off' : ''}`}
                onClick={() => pick(option.value)}
                onMouseEnter={() => { if (!option.disabled) setActive(index) }}
              >
                <span>{option.label}</span>
                {chosen && (
                  <svg className="ui-select-check" viewBox="0 0 24 24" width="15" height="15" aria-hidden="true" focusable="false">
                    <path d="M20 6L9 17l-5-5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                )}
              </button>
            )
          })}

          {list.length === 0 && <p className="ui-select-empty">{t('مفيش اختيارات')}</p>}
        </div>
      , document.body)}    </div>
  )
}

export default Select
