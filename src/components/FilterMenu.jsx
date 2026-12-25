import { useEffect, useRef, useState } from 'react'
import { useLang } from '../i18n'

/* فلتر موحّد لكل صفحات الإدارة: أيقونة فلتر، ولما تدوس تفتح قايمة فيها مربع
   اختيار وعلامة صح جنب كل خيار. الاختيار متعدد، ولو مفيش أي اختيار يبقى كل
   حاجة ظاهرة. من غير أي أرقام جنب الخيارات. */
function FilterMenu({ options, selected, onChange, label }) {
  const { t } = useLang()
  const [open, setOpen] = useState(false)
  const boxRef = useRef(null)

  useEffect(() => {
    if (!open) return undefined
    const onDown = (e) => {
      if (boxRef.current && !boxRef.current.contains(e.target)) setOpen(false)
    }
    const onKey = (e) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  const toggle = (value) => {
    onChange(
      selected.includes(value)
        ? selected.filter((item) => item !== value)
        : [...selected, value],
    )
  }

  return (
    <div className="admin-filter-menu" ref={boxRef}>
      <button
        type="button"
        className={selected.length ? 'admin-filter-btn is-on' : 'admin-filter-btn'}
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-label={label || t('تصفية')}
      >
        <svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true" focusable="false">
          <path d="M3 5h18l-7 8v6l-4 2v-8z" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
        </svg>
        <span>{label || t('تصفية')}</span>
      </button>

      {open && (
        <div className="admin-filter-pop" role="group" aria-label={label || t('تصفية')}>
          {options.map((option) => (
            <label key={option.value} className="admin-filter-option">
              <input
                type="checkbox"
                checked={selected.includes(option.value)}
                onChange={() => toggle(option.value)}
              />
              <span>{option.label}</span>
            </label>
          ))}

          {selected.length > 0 && (
            <button
              type="button"
              className="admin-filter-clear"
              onClick={() => onChange([])}
            >
              {t('مسح الاختيار')}
            </button>
          )}
        </div>
      )}
    </div>
  )
}

export default FilterMenu
