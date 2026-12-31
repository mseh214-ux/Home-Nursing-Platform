import { useId, useState } from 'react'

/* عنصر واحد في الأكورديون: السؤال ظاهر لوحده، والضغط عليه بيفتح الإجابة
   بأنيميشن ارتفاع قصير، والضغط تاني بيقفلها.

   - الزرار حقيقي، فالكيبورد (Enter/Space) شغال من غير كود زيادة.
   - aria-expanded + aria-controls بيخلّوا قارئ الشاشة يقول «مفتوح/مقفول».
   - القفل مش بيستخدم hidden، عشان الأنيميشن يشتغل، لكن المحتوى المقفول
     بياخد inert فمش بيتقرا ولا بيتوقف عليه بالتاب.
   - كل عنصر عنده حالته لوحده، ففتح سؤال مش بيقفل اللي قبله. */
function AccordionItem({
  title,
  children,
  defaultOpen = false,
  Heading = 'h3',
  itemClassName = '',
  buttonClassName = '',
}) {
  const [open, setOpen] = useState(Boolean(defaultOpen))
  const uid = useId()
  const btnId = `${uid}q`
  const panelId = `${uid}a`

  return (
    <div className={`acc-item${open ? ' is-open' : ''}${itemClassName ? ` ${itemClassName}` : ''}`}>
      <Heading className="acc-h">
        <button
          type="button"
          id={btnId}
          className={`acc-q${buttonClassName ? ` ${buttonClassName}` : ''}`}
          aria-expanded={open}
          aria-controls={panelId}
          onClick={() => setOpen((value) => !value)}
        >
          <span className="acc-q-text">{title}</span>
          <span className="acc-icon" aria-hidden="true" />
        </button>
      </Heading>

      <div id={panelId} className="acc-panel" aria-labelledby={btnId} inert={open ? undefined : true}>
        <div className="acc-panel-inner">
          <div className="acc-body">{children}</div>
        </div>
      </div>
    </div>
  )
}

/* items: [{ key?, title, body, defaultOpen? }] */
function Accordion({
  items = [],
  className = '',
  itemClassName = '',
  buttonClassName = '',
  headingLevel = 3,
}) {
  const Heading = `h${headingLevel}`

  return (
    <div className={`acc${className ? ` ${className}` : ''}`}>
      {items.map((item, index) => (
        <AccordionItem
          key={item.key ?? index}
          title={item.title}
          defaultOpen={item.defaultOpen}
          Heading={Heading}
          itemClassName={itemClassName}
          buttonClassName={buttonClassName}
        >
          {item.body}
        </AccordionItem>
      ))}
    </div>
  )
}

export default Accordion
