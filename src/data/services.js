// قائمة الخدمات: الخدمات اللي طلبها صاحب الموقع (ديسمبر ٢٠٢٦).
// العناوين باللفظ اللي بعته بالظبط، وبنفس الترتيب.
// الأوصاف منقولة من ملف معتمد: "كل خدمات التمريض المنزلي".
// الأسعار اتشالت من الموقع بطلب صاحب الموقع (ديسمبر ٢٠٢٦).
// المدة والمتطلبات لكل خدمة: بيانات تشغيلية للممرض، مكتوبة هنا بالعربي والإنجليزي.

export const services = [
  {
    id: 1,
    slug: 'iv-therapy-and-injections',
    icon: '💉',
    priceFrom: 150,
    title: 'جميع العلاجات الوريدية والحقن',
    desc: 'إعطاء الحقن والأدوية الوريدية في مواعيدها وبالجرعات المقررة.',
    titleEn: 'IV therapy and injections',
    descEn: 'Injections and IV medication given on schedule and at the prescribed dose.',
    duration: {
      ar: "زيارة ساعة، أو ٦ ساعات لو الحالة محتاجة متابعة",
      en: "A 1-hour visit, or 6 hours if the case needs watching",
    },
    requirements: {
      ar: ["روشتة الطبيب أو اسم الدواء والجرعة مكتوبين", "نتأكد من أي حساسية قبل الحقن", "مكان مريح للجلوس أو السرير"],
      en: ["The doctor prescription, or the medicine name and dose in writing", "We check for allergies before any injection", "A comfortable place to sit or lie down"],
    },
  },
  {
    id: 2,
    slug: 'blood-pressure-and-sugar',
    icon: '🩺',
    priceFrom: 200,
    title: 'قياس الضغط والسكر',
    desc: 'ضغط ونبض وحرارة وسكر ونسبة أكسجين، بأجهزة معايرة.',
    titleEn: 'Blood pressure and blood sugar monitoring',
    descEn: 'Blood pressure, pulse, temperature, blood sugar and oxygen saturation, measured with calibrated devices.',
    duration: {
      ar: "زيارة ساعة",
      en: "A 1-hour visit",
    },
    requirements: {
      ar: ["وقت القياس المناسب (قبل أو بعد الأكل للسكر)", "لو عندك جهازك الخاص نستخدمه، وإلا الممرض بيجي بجهازه", "تسجيل القراءات لمتابعة الفرق بين الزيارات"],
      en: ["The right timing for the reading (before or after food for sugar)", "We use your device if you have one, otherwise the nurse brings one", "Readings are recorded so the trend between visits is clear"],
    },
  },
  {
    id: 3,
    slug: 'iv-fluids-and-cannula',
    icon: '💧',
    priceFrom: 300,
    title: 'تركيب المحاليل والكانيولات',
    desc: 'تركيب الكانيولا وإعطاء المحاليل ومتابعتها من أول نقطة لآخرها.',
    titleEn: 'IV fluids and cannula',
    descEn: 'IV fluids and cannula insertion at home, with the nurse watching the drip and the site.',
    duration: {
      ar: "من ساعة لـ ٦ ساعات حسب عدد المحاليل",
      en: "From 1 to 6 hours depending on how many drips",
    },
    requirements: {
      ar: ["روشتة المحلول من الطبيب", "مكان فيه وصلة كهربا قريبة لو المحلول هياخد وقت", "عنوان واضح للممرض"],
      en: ["The doctor prescription for the drip", "A socket nearby if the drip takes a while", "A clear address for the nurse"],
    },
  },
  {
    id: 4,
    slug: 'catheter-and-ng-tube',
    icon: '🏥',
    priceFrom: 300,
    title: 'تركيب وإزالة القسطرة البولية وأنبوبة المعدة',
    desc: 'تركيب وإزالة القسطرة البولية وأنبوبة المعدة في البيت.',
    titleEn: 'Catheter and NG tube',
    descEn: 'Urinary catheter and nasogastric tube insertion and removal, with hygiene and follow-up.',
    duration: {
      ar: "زيارة ساعة",
      en: "A 1-hour visit",
    },
    requirements: {
      ar: ["طلب أو إحالة من الطبيب", "سرير مريح ومكان نظيف", "المستلزمات لو متوفرة، وإلا الممرض بيجيبها"],
      en: ["A doctor request or hospital referral", "A comfortable bed and a clean space", "Supplies if you have them, otherwise the nurse brings them"],
    },
  },
  {
    id: 5,
    slug: 'wound-care-and-blood-samples',
    icon: '🩹',
    priceFrom: 250,
    title: 'غيار الجروح وسحب التحاليل',
    desc: 'تغيير الغيار بانتظام وسحب عينات التحاليل من غير ما تتحرك من مكانك.',
    titleEn: 'Wound care and blood samples',
    descEn: 'Wound dressing and blood sample collection at home, with sterile supplies.',
    duration: {
      ar: "زيارة ساعة",
      en: "A 1-hour visit",
    },
    requirements: {
      ar: ["وصف الطبيب للغيار وعدد مراته", "لو سحب تحاليل: نعرف التحاليل المطلوبة والمعمل", "الممرض بيجيب أدوات الغيار والتعقيم"],
      en: ["The doctor note for the dressing and how often", "For blood samples: which tests and which lab", "The nurse brings the dressing and sterilisation supplies"],
    },
  },
  {
    id: 6,
    slug: 'post-surgery-care',
    icon: '♥',
    priceFrom: 250,
    title: 'متابعة ما بعد العمليات وفك الغرز',
    desc: 'عناية بجرح العملية وإزالة الغرز لما يجهز.',
    titleEn: 'Post-surgery care',
    descEn: 'Follow-up after surgery and stitch removal, with vitals and wound checks at every visit.',
    duration: {
      ar: "زيارة ساعة، وممكن ٦ ساعات في أول أيام بعد العملية",
      en: "A 1-hour visit, or 6 hours in the first days after surgery",
    },
    requirements: {
      ar: ["تقرير العملية وتعليمات الطبيب", "موعد فك الغرز", "متابعة العلامات الحيوية وحالة الجرح في كل زيارة"],
      en: ["The operation report and the doctor instructions", "The date the stitches come out", "Vitals and the wound are checked at every visit"],
    },
  },
  {
    id: 7,
    slug: 'shifts-and-continuous-care',
    icon: '🕒',
    priceFrom: 700,
    shiftOptions: [
      { key: '8h', ar: 'شيفت 8 ساعات', en: '8-hour shift', price: 700 },
      { key: '12d', ar: 'شيفت 12 ساعة نهاري', en: '12-hour day shift', price: 900 },
      { key: '12n', ar: 'شيفت 12 ساعة ليلي', en: '12-hour night shift', price: 1100 },
      { key: '24h', ar: 'شيفت 24 ساعة', en: '24-hour shift', price: 2000 },
      { key: 'month', ar: 'شهري، 12 ساعة', en: 'Monthly, 12 hours', price: 13000 },
    ],
    title: 'الشيفتات والرعاية المستمرة',
    desc: 'تمريض معاك ساعات طويلة أو باليوم، لمريض محتاج حد جمبه على طول.',
    titleEn: 'Shifts and continuous care',
    descEn: 'Nursing shifts at home from 8 to 24 hours, or a monthly arrangement for continuous care.',
    duration: {
      ar: "من ٨ ساعات لحد ٢٤ ساعة، أو ترتيب شهري",
      en: "From 8 to 24 hours, or a monthly arrangement",
    },
    requirements: {
      ar: ["متابعة الطبيب وخطة العلاج", "مكان يرتاح فيه الممرض في الشيفت الطويل", "أدوية المريض ومستلزماته اليومية"],
      en: ["The doctor follow-up and the treatment plan", "A place where the nurse can rest during a long shift", "The patient daily medicines and supplies"],
    },
  },
  {
    id: 8,
    slug: 'respiratory-therapy-and-oxygen',
    icon: '🫁',
    soon: true,
    title: 'جلسات العلاج التنفسي والأكسجين',
    desc: 'جلسات علاج تنفسي وأكسجين في البيت تحت إشراف ممرض.',
    titleEn: 'Respiratory therapy and oxygen',
    descEn: 'Respiratory therapy sessions, nebuliser and oxygen monitoring at home.',
    duration: {
      ar: "بتتحدد حسب حالة المريض",
      en: "Set by the patient's case",
    },
    requirements: {
      ar: ["تقرير الطبيب وخطة الجلسات", "جهاز الأكسجين أو المستلزمات لو موجودة", "مكان هادي للجلسة"],
      en: ["The doctor report and the session plan", "The oxygen device or supplies if available", "A quiet place for the session"],
    },
  },
  {
    id: 9,
    slug: 'newborn-care',
    icon: '👶',
    soon: true,
    title: 'رعاية حديثي الولادة',
    desc: 'متابعة المولود في أول أسابيعه: الوزن والرضاعة والحبل السري، وراحة الأم.',
    titleEn: 'Newborn care',
    descEn: 'Newborn care at home: feeding support, hygiene, cord care and follow-up of the baby and the mother.',
    duration: {
      ar: "زيارة ساعة، أو زيارات متكررة في أول أسابيع",
      en: "A 1-hour visit, or repeat visits through the first weeks",
    },
    requirements: {
      ar: ["تقرير المستشفى وتعليمات طبيب الأطفال", "مواعيد الرضاعة أو اللبن الصناعي", "مكان دافي وهادي للزيارة"],
      en: ["The hospital report and the pediatrician instructions", "The feeding schedule, breast or formula", "A warm quiet place for the visit"],
    },
  },
  {
    id: 10,
    slug: 'elderly-care',
    icon: '🧓',
    priceFrom: 800,
    title: 'رعاية كبار السن',
    titleEn: 'Elderly care',
    desc: 'رعاية واهتمام بكبار السن داخل المنزل: متابعة الأدوية والمواعيد، النظافة الشخصية، الحركة، والمرافقة اليومية.',
    descEn: 'Care and companionship for older adults at home: medicine and appointment reminders, personal hygiene, mobility support and daily company.',
    duration: {
      ar: "زيارة ساعة، أو شيفت ٨ أو ١٢ أو ٢٤ ساعة، أو شهر كامل",
      en: "A 1-hour visit, an 8, 12 or 24-hour shift, or a full month",
    },
    requirements: {
      ar: ["قائمة الأدوية ومواعيدها مكتوبة", "تقرير طبي أو ملاحظات عن الحالة والحركة", "غرفة مريحة ومكان للنوم في الشيفت الطويل"],
      en: ["A written list of medicines and their times", "A medical report or notes about the condition and mobility", "A comfortable room and a place to sleep on long shifts"],
    },
  },
]
