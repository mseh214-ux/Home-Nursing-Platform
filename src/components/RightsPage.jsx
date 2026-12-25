import { useEffect, useState } from 'react'
import { useLang } from '../i18n'
import { usePageMeta } from '../lib/pageMeta'
import Navbar from './Navbar'
import Footer from './Footer'
import BottomBar from './BottomBar'
import ChatBot from './ChatBot'
import { getSiteConfig, waNumber } from '../lib/siteSettings'
import Select from './Select'



const RIGHTS = [
  {
    t: 'الاحترام والكرامة',
    d: 'الحصول على معاملة إنسانية ومحترمة دون تمييز بسبب العمر أو الجنس أو الحالة الاجتماعية.',
  },
  {
    t: 'الخصوصية والسرية',
    d: 'الحفاظ على سرية المعلومات الشخصية والطبية وعدم مشاركتها إلا وفق الضوابط القانونية.',
  },
  {
    t: 'معرفة المعلومات الطبية',
    d: 'الحصول على معلومات واضحة عن الخدمة المقدمة وطبيعتها والتكاليف المرتبطة بها.',
  },
  {
    t: 'المشاركة في خطة الرعاية',
    d: 'المشاركة في القرارات المتعلقة بالرعاية المنزلية وفهم الإجراءات المقترحة.',
  },
  {
    t: 'الموافقة أو رفض الخدمة',
    d: 'حق المريض أو ممثله القانوني في الموافقة أو رفض الخدمة وفق القوانين والضوابط المعمول بها.',
  },
  {
    t: 'الحصول على رعاية آمنة',
    d: 'الحصول على الخدمة بواسطة أفراد مؤهلين ووفق معايير السلامة المهنية.',
  },
  {
    t: 'تقديم الشكاوى',
    d: 'الحق في تقديم شكوى أو ملاحظة دون التعرض لسوء المعاملة بسبب ذلك.',
  },
  {
    t: 'الاطلاع على السجل الطبي',
    d: 'طلب الاطلاع على المعلومات والسجلات الطبية الخاصة به وفق الإجراءات المنظمة لذلك.',
  },
]

const DUTIES = [
  {
    t: 'تقديم معلومات صحية دقيقة',
    d: 'إبلاغ فريق الرعاية بالتاريخ المرضي والأدوية والحساسية وأي تغيرات صحية.',
  },
  {
    t: 'الالتزام بالمواعيد',
    d: 'الالتزام بمواعيد الزيارات وإبلاغ الشركة مسبقًا عند الرغبة في التعديل أو الإلغاء.',
  },
  {
    t: 'احترام فريق التمريض',
    d: 'التعامل باحترام مع الممرضين والعاملين وعدم الإساءة إليهم.',
  },
  {
    t: 'توفير بيئة آمنة',
    d: 'تجهيز مكان مناسب ونظيف وآمن لتقديم الخدمة التمريضية.',
  },
  {
    t: 'اتباع التعليمات الطبية',
    d: 'الالتزام بالتعليمات المتفق عليها وإبلاغ الفريق عند وجود صعوبات في تنفيذها.',
  },
  {
    t: 'الالتزام بالرسوم',
    d: 'سداد الرسوم المتفق عليها وفق سياسة الدفع المعلنة.',
  },
  {
    t: 'تحديث بيانات التواصل',
    d: 'إبلاغ الشركة بأي تغيير في رقم الهاتف أو العنوان.',
  },
  {
    t: 'الإبلاغ عن التغيرات الصحية',
    d: 'إبلاغ فريق الرعاية فورًا بأي أعراض جديدة أو تدهور في الحالة الصحية.',
  },
]

const COMMITMENTS = [
  'توفير طاقم تمريضي مؤهل.',
  'احترام خصوصية المريض وكرامته.',
  'الالتزام بمواعيد الزيارات قدر الإمكان.',
  'توضيح أسعار الخدمات قبل تقديمها.',
  'استقبال الشكاوى والعمل على حلها.',
  'الحفاظ على سرية البيانات الطبية.',
  'الالتزام بإجراءات مكافحة العدوى وسلامة المرضى.',
]

const FAQ = [
  {
    q: 'هل خدمة التمريض المنزلي بديل عن الطوارئ؟',
    a: 'لا. خدمتنا ليست بديلًا عن الإسعاف أو الطوارئ. لو الحالة خطر على الحياة، اتصل بالإسعاف فورًا.',
  },
  {
    q: 'إزاي أعدّل أو ألغي موعد الزيارة؟',
    a: 'كلّمنا أو ابعت على واتساب قبل الموعد، وهنظبط الميعاد الجديد أو نلغي الزيارة من غير أي مشكلة.',
  },
  {
    q: 'هل بياناتي ومعلوماتي الطبية سرية؟',
    a: 'أي معلومة بتوصلنا بتتعامل بسرية كاملة، ومش بنشاركها مع أي طرف إلا وفق الضوابط القانونية.',
  },
  {
    q: 'إزاي أقدّم شكوى أو اقتراح؟',
    a: 'من النموذج اللي تحت، أو على واتساب مباشرة. بنستقبل الشكوى وبنرد عليها، وملاحظتك مش هتأثر على الخدمة.',
  },
]

const TABS = [
  { id: 'rights', label: 'حقوق المريض' },
  { id: 'duties', label: 'واجبات المريض' },
  { id: 'policy', label: 'سياسة الرعاية' },
]

function CardList({ items, startAt = 1 }) {
  const { t } = useLang()
  /* البطاقة اللي هو واقف عليها بتفضل مضوّية، عشان يعرف إنه بيقرا رقم كام */
  const [active, setActive] = useState(null)

  return (
    <div className="rights-grid">
      {items.map((item, i) => {
        const num = startAt + i
        const on = active === num

        const toggle = () => setActive(on ? null : num)

        return (
          <article
            key={item.t}
            className={on ? 'rights-card rights-card-active' : 'rights-card'}
            role="button"
            tabIndex={0}
            aria-pressed={on}
            onClick={toggle}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault()
                toggle()
              }
            }}
          >
            <span className="rights-num" aria-hidden="true">{num}</span>
            <h3>{t(item.t)}</h3>
            <p>{t(item.d)}</p>
          </article>
        )
      })}
    </div>
  )
}

function ComplaintForm() {
  const { t } = useLang()
  const [open, setOpen] = useState(false)
  const [sent, setSent] = useState(false)
  const [form, setForm] = useState({ name: '', phone: '', code: '', type: 'شكوى', details: '' })

  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value })

  function send() {
    const lines = [
      `نوع الرسالة: ${t(form.type)}`,
      `الاسم: ${form.name}`,
      `رقم الهاتف: ${form.phone}`,
      form.code ? `رقم الحجز: ${form.code}` : '',
      '',
      form.details,
    ].filter(Boolean)

    const url = `https://wa.me/${waNumber(getSiteConfig())}?text=${encodeURIComponent(lines.join('\n'))}`
    window.open(url, '_blank', 'noopener')
    setSent(true)
  }

  const ready = form.name.trim() && form.phone.trim() && form.details.trim()

  return (
    <div className="rights-complaint">
      <div className="rights-complaint-head">
        <div>
          <h3>{t('سياسة الشكاوى والمقترحات')}</h3>
          <p>
            {t('شكوتك أو اقتراحك بيساعدنا نطوّر الخدمة. ابعتلنا التفاصيل وهنرد عليك في أسرع وقت.')}
          </p>
        </div>

        {!open && (
          <button type="button" className="rights-btn" onClick={() => setOpen(true)}>
            {t('تقديم شكوى أو اقتراح')}
          </button>
        )}
      </div>

      {open && (
        <div className="rights-form">
          <div className="rights-form-row">
            <label>
              <span>{t('الاسم')}</span>
              <input type="text" value={form.name} onChange={(v) => set('name')({ target: { value: v } })} required />
            </label>

            <label>
              <span>{t('رقم الهاتف')}</span>
              <input
                type="tel"
                dir="ltr"
                placeholder="01xxxxxxxxx"
                value={form.phone}
                onChange={(v) => set('phone')({ target: { value: v } })}
                required
              />
            </label>
          </div>

          <div className="rights-form-row">
            <label>
              <span>{t('رقم الحجز (اختياري)')}</span>
              <input type="text" dir="ltr" value={form.code} onChange={(v) => set('code')({ target: { value: v } })} />
            </label>

            <label>
              <span>{t('نوع الشكوى')}</span>
              <Select value={form.type} onChange={(v) => set('type')({ target: { value: v } })}>
                <option value="شكوى">{t('شكوى')}</option>
                <option value="اقتراح">{t('اقتراح')}</option>
                <option value="استفسار">{t('استفسار')}</option>
              </Select>
            </label>
          </div>

          <label className="rights-form-wide">
            <span>{t('تفاصيل الشكوى')}</span>
            <textarea rows="4" value={form.details} onChange={(v) => set('details')({ target: { value: v } })} required />
          </label>

          <p className="rights-form-hint">
            {t('تقدر تبعت صورة أو مستند بعد ما تفتح واتساب.')}
          </p>

          <div className="rights-form-actions">
            <button type="button" className="rights-btn" onClick={send} disabled={!ready}>
              {t('ابعت على واتساب')}
            </button>
            <button
              type="button"
              className="rights-btn rights-btn-ghost"
              onClick={() => {
                setOpen(false)
                setSent(false)
              }}
            >
              {t('إلغاء')}
            </button>
          </div>

          {sent && (
            <p className="rights-form-ok">
              {t('فتحنا واتساب برسالتك، اضغط إرسال هناك ووصلتنا.')}
            </p>
          )}
        </div>
      )}
    </div>
  )
}

function RightsPage() {
  const { t, lang } = useLang()
  const ar = lang === 'ar'
  usePageMeta(ar ? 'ar' : 'en')
  const [tab, setTab] = useState('rights')
  const [big, setBig] = useState(false)

  useEffect(() => {
    document.title = `${t('حقوق وواجبات المريض')} | ميدكير`
  }, [ar])

  return (
    <div className="app" dir={ar ? 'rtl' : 'ltr'} lang={lang}>
      <Navbar />

      <main className={big ? 'rights-page rights-page-big' : 'rights-page'}>
        <section className="rights-hero">
          <span className="rights-eyebrow">{t('حقوق وواجبات المريض')}</span>
          <h1>{t('حقوقك ورعايتك أولويتنا')}</h1>
          <p>
            {t('نؤمن في ميدكير أن لكل مريض الحق في الحصول على رعاية صحية آمنة ومحترمة تحفظ كرامته وخصوصيته، ونحرص على توضيح حقوقه وواجباته لضمان أفضل تجربة رعاية منزلية.')}
          </p>

          <div className="rights-meta">
            <span>{t('آخر تحديث: ديسمبر 2026')}</span>

            <button type="button" className="rights-meta-btn" onClick={() => setBig(!big)}>
              {big ? t('خط عادي') : t('تكبير الخط')}
            </button>

            <button type="button" className="rights-meta-btn" onClick={() => window.print()}>
              {t('طباعة الصفحة')}
            </button>
          </div>
        </section>

        <div className="rights-tabs" role="tablist">
          {TABS.map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={tab === item.id}
              className={tab === item.id ? 'rights-tab active' : 'rights-tab'}
              onClick={() => setTab(item.id)}
            >
              {t(item.label)}
            </button>
          ))}
        </div>

        {tab === 'rights' && (
          <section className="rights-section">
            <h2>{t('أولًا: حقوق المريض')}</h2>
            <CardList items={RIGHTS} />
          </section>
        )}

        {tab === 'duties' && (
          <section className="rights-section">
            <h2>{t('ثانيًا: واجبات المريض')}</h2>
            <CardList items={DUTIES} />
          </section>
        )}

        {tab === 'policy' && (
          <section className="rights-section">
            <h2>{t('ثالثًا: التزامات ميدكير تجاه المريض')}</h2>

            <ul className="rights-commitments">
              {COMMITMENTS.map((item) => (
                <li key={item}>
                  <span className="rights-tick" aria-hidden="true">✓</span>
                  <span>{t(item)}</span>
                </li>
              ))}
            </ul>

            <ComplaintForm />
          </section>
        )}

        <section className="rights-section rights-faq">
          <h2>{t('أسئلة شائعة')}</h2>

          {FAQ.map((item) => (
            <details key={item.q}>
              <summary>{t(item.q)}</summary>
              <p>{t(item.a)}</p>
            </details>
          ))}
        </section>
      </main>

      <Footer />
      <BottomBar />
      <ChatBot />
    </div>
  )
}

export default RightsPage
