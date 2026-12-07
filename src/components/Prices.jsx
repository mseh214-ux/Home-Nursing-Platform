import { useLang } from '../i18n'

const VISITS = [
  { ar: 'حقنة', en: 'Injection', price: 150 },
  { ar: 'متابعة علامات حيوية', en: 'Vital signs check', price: 200 },
  { ar: 'غيار جروح', en: 'Wound dressing', price: 250 },
  { ar: 'محاليل وريدية', en: 'IV fluids', price: 300 },
]

const SHIFTS = [
  { ar: 'شيفت 8 ساعات', en: '8-hour shift', price: 700 },
  { ar: 'شيفت 12 ساعة نهاري', en: '12-hour day shift', price: 900 },
  { ar: 'شيفت 12 ساعة ليلي', en: '12-hour night shift', price: 1100 },
  { ar: 'شيفت 24 ساعة', en: '24-hour shift', price: 2000 },
  { ar: 'شهري، 12 ساعة', en: 'Monthly, 12 hours', price: 13000 },
]

function PriceGroup({ title, note, rows, ar }) {
  return (
    <div className="price-group">
      <div className="price-group-head">
        <span className="price-group-title">{title}</span>
        <span className="price-group-note">{note}</span>
      </div>

      <ul className="price-list">
        {rows.map((row) => (
          <li key={row.en}>
            <span className="price-label">{ar ? row.ar : row.en}</span>
            <span className="price-value">
              <small>{ar ? 'يبدأ من' : 'from'}</small>
              {row.price.toLocaleString('en-US')}
              <small>{ar ? 'ج.م' : 'EGP'}</small>
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}

function Prices() {
  const { lang } = useLang()
  const ar = lang === 'ar'

  return (
    <section className="prices section" id="prices">
      <div className="section-title">
        <span className="services-tag">{ar ? 'الأسعار' : 'Prices'}</span>
        <h2>{ar ? 'أسعار واضحة من الأول' : 'Clear prices up front'}</h2>
        <p>
          {ar
            ? 'دي أسعار البداية لكل خدمة، والسعر النهائي بنأكده معاك قبل الزيارة حسب المنطقة والوقت.'
            : 'These are the starting prices for each service. We confirm the final price with you before the visit, based on area and time.'}
        </p>
      </div>

      <div className="price-sheet">
        <PriceGroup
          ar={ar}
          title={ar ? 'الزيارات' : 'Visits'}
          note={ar ? 'للزيارة الواحدة، شامل التمريض والمستلزمات الأساسية' : 'Per visit, including the nurse and basic supplies'}
          rows={VISITS}
        />
        <PriceGroup
          ar={ar}
          title={ar ? 'الشيفتات والرعاية المستمرة' : 'Shifts and ongoing care'}
          note={ar ? 'الليلي والويك إند ممكن يزيدوا' : 'Nights and weekends can cost more'}
          rows={SHIFTS}
        />
      </div>

      <p className="prices-fineprint">
        {ar
          ? 'الأسعار بالجنيه المصري. المواصلات بتتحسب حسب المنطقة، ولو الحالة محتاجة مستلزمات زيادة بنقولك قبل ما نبدأ.'
          : 'Prices are in Egyptian pounds. Transport depends on the area, and if the case needs extra supplies we tell you before we start.'}
      </p>

      <div className="prices-cta">
        <a className="main-button" href="#booking">
          {ar ? 'احجز خدمتك الآن' : 'Book your service now'}
        </a>
      </div>
    </section>
  )
}

export default Prices
