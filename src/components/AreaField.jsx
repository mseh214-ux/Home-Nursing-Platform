import { areasOf, OTHER_AREA } from '../data/egypt'

/* المحافظة بتحدد المناطق: قائمة جاهزة، وفي آخرها «منطقة تانية» للكتابة اليدوية */
function AreaField({ governorate, value, onChange, label, placeholder, chooseLabel, otherLabel, className = '' }) {
  const areas = areasOf(governorate)
  const listed = areas.includes(value)
  const other = Boolean(value) && !listed
  const shown = listed ? value : other ? OTHER_AREA : ''

  const pick = (event) => {
    const next = event.target.value
    onChange(next === OTHER_AREA ? ' ' : next)
  }

  return (
    <label className={`auth-field ${className}`.trim()}>
      <span>{label}</span>

      {areas.length === 0 ? (
        <input type="text" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} />
      ) : (
        <>
          <select value={shown} onChange={pick}>
            <option value="">{chooseLabel}</option>
            {areas.map((area) => (
              <option key={area} value={area}>{area}</option>
            ))}
            <option value={OTHER_AREA}>{otherLabel || OTHER_AREA}</option>
          </select>

          {other && (
            <input
              type="text"
              value={value.trim()}
              onChange={(e) => onChange(e.target.value)}
              placeholder={placeholder}
            />
          )}
        </>
      )}
    </label>
  )
}

export default AreaField
