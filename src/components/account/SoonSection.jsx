const PLANS = {
  medical: {
    ar: 'الملف الطبي هو قلب موقع تمريض منزلي: فصيلة الدم، الحساسية، الأمراض المزمنة، الأدوية والجرعات، التقارير والتحاليل، والعلامات الحيوية (ضغط، سكر، حرارة، نبض، أكسجين).',
    en: 'The medical file is the heart of a home-nursing site: blood type, allergies, chronic conditions, medicines and doses, reports and labs, and vital signs.',
    itemsAr: ['البيانات الصحية الأساسية', 'الأدوية والجرعات', 'التقارير والتحاليل', 'العلامات الحيوية', 'سجل الزيارات التمريضية'],
    itemsEn: ['Health basics', 'Medicines and doses', 'Reports and labs', 'Vital signs', 'Nursing visit log'],
  },
  family: {
    ar: 'لو بتحجز لوالدك أو والدتك، تقدر تضيف كل فرد من العائلة بملف مستقل وحجوزات لوحده.',
    en: 'If you book for a parent or relative, each family member gets their own file and bookings.',
    itemsAr: ['إضافة فرد جديد', 'صلة القرابة', 'ملف طبي مستقل', 'حجز لأحد أفراد العائلة', 'التبديل بين الملفات'],
    itemsEn: ['Add a member', 'Relationship', 'Separate medical file', 'Book for a member', 'Switch between files'],
  },
  wallet: {
    ar: 'رصيد المحفظة، الفواتير، المدفوعات، وأكواد الخصم في مكان واحد.',
    en: 'Wallet balance, invoices, payments and discount codes in one place.',
    itemsAr: ['الرصيد', 'سجل المعاملات', 'الفواتير', 'طرق الدفع', 'أكواد الخصم'],
    itemsEn: ['Balance', 'Transactions', 'Invoices', 'Payment methods', 'Discount codes'],
  },
  favorites: {
    ar: 'الخدمات اللي بترجعلها دايمًا، وتقييماتك للزيارات السابقة.',
    en: 'The services you come back to, and your reviews of past visits.',
    itemsAr: ['الخدمات المفضلة', 'تقييم زيارة', 'تعديل التقييم', 'تقييماتك السابقة'],
    itemsEn: ['Favourite services', 'Rate a visit', 'Edit a review', 'Your past reviews'],
  },
  care: {
    ar: 'خطة الرعاية اليومية: الأدوية، مواعيد الزيارات، ومتابعة القياسات.',
    en: 'The daily care plan: medicines, visit schedule and measurements.',
    itemsAr: ['تقويم الزيارات', 'تذكير الأدوية', 'متابعة الضغط والسكر', 'خطة الرعاية'],
    itemsEn: ['Visit calendar', 'Medicine reminders', 'Blood pressure and sugar', 'Care plan'],
  },
}

function SoonSection({ section, ar }) {
  const L = (a, e) => (ar ? a : e)
  const plan = PLANS[section.slug]

  return (
    <section className="account-card">
      <h2>{ar ? section.ar : section.en}</h2>
      <span className="dash-soon-big">{L('قيد التنفيذ', 'In progress')}</span>
      <p className="account-note">{plan ? (ar ? plan.ar : plan.en) : section.descAr}</p>
      {plan && (
        <ul className="dash-plan">
          {(ar ? plan.itemsAr : plan.itemsEn).map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      )}
      <p className="account-note">
        {L('بنبنيه على مراحل. قول لي لو تحب نبدأ بالقسم ده قبل غيره.',
           'We are building this in stages. Tell me if you want this one first.')}
      </p>
    </section>
  )
}

export default SoonSection
