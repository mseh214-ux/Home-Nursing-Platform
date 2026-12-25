import { Children, useEffect, useLayoutEffect, useRef, useState } from 'react'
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
  const [dropUp, setDropUp] = useState(false)
  const [active, setActive] = useState(-1)
  const boxRef = useRef(null)
  const btnRef = useRef(null)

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

  const current = list.find((option) => option.value === value) || null

  useEffect(() => {
    if (!open) return undefined
    const onDown = (event) => {
      if (boxRef.current && !boxRef.current.contains(event.target)) setOpen(false)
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
    const index = list.findIndex((option) => option.value === value && !option.disabled)
    setActive(index < 0 ? list.findIndex((option) => !option.disabled) : index)
  }, [open])

  /* لو مفيش مكان تحت الزرار (زي كارت الحجز آخر الشاشة) القايمة بتفتح لفوق */
  useLayoutEffect(() => {
    if (!open) return
    const box = btnRef.current?.getBoundingClientRect()
    if (!box) return
    const needed = Math.min(268, list.length * 44 + 12)
    const below = window.innerHeight - box.bottom
    const above = box.top
    setDropUp(below < needed + 12 && above > below)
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

      {open && (
        <div className={dropUp ? 'ui-select-pop is-up' : 'ui-select-pop'} role="listbox" aria-label={ariaLabel || placeholder} onKeyDown={onListKey}>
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
      )}
    </div>
  )
}

export default Select
