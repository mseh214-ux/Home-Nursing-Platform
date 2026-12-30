import { useEffect, useRef, useState } from 'react'
import { useServices, getServices } from '../data/catalog'
import { useLang, translateToEnglish } from '../i18n'
import { getSiteConfig, prettyPhone, telHref, waNumber } from '../lib/siteSettings'

/* الرقمين بيتقروا من إعدادات الموقع، فالردود بتفضل متطابقة مع اللي في الفوتر */
const WA_LINK = (text) =>
  `https://wa.me/${waNumber(getSiteConfig())}?text=${encodeURIComponent(text)}`
const CALL_LINK = () => telHref(getSiteConfig())

/* ---------- normalising arabic so a typed question matches ---------- */
function normalize(raw) {
  return (raw || '')
    .toLowerCase()
    .replace(/[\u064B-\u0652\u0670\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

const has = (text, words) => words.some((w) => text.includes(normalize(w)))

/* short words need a boundary, or "hi" would match inside "shift" */
const hasWord = (text, words) =>
  words.some((w) => new RegExp(`(^|\\s)${normalize(w)}(\\s|$)`).test(text))

/* reply in the language the visitor actually wrote in */
function detectLang(raw) {
  const arabic = (raw.match(/[\u0600-\u06FF]/g) || []).length
  const latin = (raw.match(/[A-Za-z]/g) || []).length
  if (arabic === 0 && latin === 0) return 'ar'
  return arabic >= latin ? 'ar' : 'en'
}

const STORAGE_KEY = 'medcare-chat'

/* ---------- the knowledge base ---------- */
const serviceKeywords = {
  1: ['حقن', 'ابره', 'ابر', 'وريد', 'محلول وريدي', 'injection', 'iv'],
  2: ['ضغط', 'سكر', 'حراره', 'نبض', 'تشبع', 'قياس', 'pressure', 'sugar', 'vital'],
  3: ['محاليل', 'كانيولا', 'كانيوله', 'سيروم', 'drip', 'cannula'],
  4: ['قسطره', 'قسطرة', 'انبوبه', 'انبوب', 'معدة', 'مثانه', 'catheter', 'tube'],
  5: ['غيار', 'جرح', 'جروح', 'تحاليل', 'تحليل', 'سحب', 'عينة', 'wound', 'dressing', 'blood test'],
  6: ['غرز', 'عمليه', 'عملية', 'ما بعد العمليه', 'فك الغرز', 'surgery', 'stitches'],
  7: ['شيفت', 'شيفتات', 'رعايه مستمره', 'مستمر', '24 ساعه', '٢٤ ساعه', 'shift', 'shifts', 'continuous care'],
  8: ['تنفسي', 'تنفس', 'اكسجين', 'بخار', 'جهاز تنفس', 'respiratory', 'oxygen', 'nebulizer'],
  9: ['حديثي الولاده', 'حديث الولاده', 'مولود', 'رضيع', 'بيبي', 'newborn', 'baby', 'infant'],
  10: ['كبار السن', 'مسنين', 'مسن', 'عجوز', 'كبير السن', 'elderly', 'senior', 'older'],
}

function serviceById(id) {
  const services = getServices()
  return services.find((s) => s.id === id)
}

function buildReply(input, lang) {
  const q = normalize(input)
  const ar = lang === 'ar'
  /* اسم الخدمة ووصفها عربي في البيانات، فبيتترجموا مع الرد الإنجليزي */
  const tr = (value) => (ar ? value : translateToEnglish(value))

  const chips = (list) => list

  /* 1. anything that smells like an emergency goes to emergency services first */
  if (
    has(q, [
      'اسعاف', 'طوارئ', 'خطر على الحياه', 'حاله حرجه', 'غيبوبه', 'نزيف', 'تشنج',
      'جلطه', 'سكته', 'ضيق نفس', 'ضيق في التنفس', 'الم في الصدر', 'الم بالصدر',
      'وجع في الصدر', 'فقدان وعي', 'اغماء', 'اختناق', 'تسمم', 'حروق', 'حراره عاليه',
      'ambulance', 'emergency', 'chest pain', 'breathing', 'unconscious', 'seizure',
      'stroke', 'bleeding', 'choking', 'poisoning',
    ])
  ) {
    return {
      text: ar
        ? 'لو في أي علامة خطر زي ألم في الصدر، ضيق نفس، فقدان وعي، نزيف، أو تشنج: اتصل بالإسعاف 123 فورًا، وما تستناش رد من الشات.\nبعد ما الحالة تبقى آمنة، إحنا معاك في الرعاية المنزلية.'
        : 'If there is any danger sign such as chest pain, trouble breathing, loss of consciousness, bleeding or a seizure: call an ambulance (123) right away and do not wait for this chat.\nOnce the person is safe, we are here for home care.',
      actions: [
        { label: ar ? 'اتصل بالإسعاف 123' : 'Call an ambulance 123', href: 'tel:123' },
      ],
    }
  }

  /* 2. no diagnosis, no prescriptions, no treatment instructions */
  if (
    has(q, [
      'تشخيص', 'ايه المرض', 'عندي ايه', 'اعراض', 'علامات المرض',
      'diagnose', 'diagnosis', 'symptom', 'what disease', 'what do i have',
    ])
  ) {
    return {
      text: ar
        ? 'مش من دوري أقولك إيه المرض أو أعمل تشخيص، ده شغل الطبيب. لو في أعراض مقلقة، لازم كشف عند دكتور.\nأنا أقدر أساعدك في حاجة تانية: ممرض للقياسات أو الحقن الموصوفة أو الغيار في البيت.'
        : 'I do not diagnose or tell you what the illness is, that is for a doctor. If you have worrying symptoms, please get examined.\nWhat I can help with is home nursing: vitals, prescribed injections, dressings.',
      actions: [
        { label: ar ? 'الخدمات' : 'Services', href: '/#services' },
        { label: ar ? 'كلّمنا على واتساب' : 'Message us on WhatsApp', href: WA_LINK(ar ? 'مرحبًا، عندي استفسار' : 'Hello, I have a question') },
      ],
    }
  }

  if (
    has(q, [
      'دواء', 'دوا', 'ادويه', 'جرعه', 'جرعات', 'مضاد حيوي', 'مسكن', 'مسكنات',
      'بنادول', 'انسولين', 'حبوب', 'مرهم', 'روشته', 'وصفه',
      'medicine', 'medication', 'drug', 'dose', 'dosage', 'antibiotic',
      'painkiller', 'insulin', 'pill', 'prescription',
    ])
  ) {
    return {
      text: ar
        ? 'مش بوصف أدوية ولا جرعات، والقرار ده للطبيب المعالج. اللي بنعمله إن الممرض ينفّذ الحقن والأدوية الموصوفة من طبيبك في البيت.\nلو معاك روشتة، ابعتلنا على واتساب ونشوف إزاي نساعد.'
        : 'I do not prescribe medicines or doses, that is your doctor\'s decision. What we do is have a nurse give the injections and medicines your doctor prescribed, at home.\nIf you have a prescription, send it to us on WhatsApp.',
      actions: [
        { label: ar ? 'ابعت الروشتة على واتساب' : 'Send the prescription on WhatsApp', href: WA_LINK(ar ? 'مرحبًا، معايا روشتة وعايز ممرض' : 'Hello, I have a prescription and need a nurse') },
      ],
    }
  }

  /* 3. never promise a nurse or a confirmed booking */
  if (
    has(q, [
      'متاح', 'متوفر', 'فاضي', 'تأكيد', 'اتأكد', 'مؤكد', 'تم الحجز', 'محجوز',
      'available', 'availability', 'confirm', 'confirmed', 'is it booked',
    ])
  ) {
    return {
      text: ar
        ? 'مش بقدر أأكدلك توفر ممرض أو إن الحجز تم من هنا. اللي بيحصل إن طلبك بيوصلنا على واتساب، وفريقنا بيكلمك لتأكيد التوفر والميعاد، وبعدها بس يبقى الحجز مؤكد.'
        : 'I cannot confirm that a nurse is available or that a booking is done from here. Your request reaches us on WhatsApp, our team calls you to confirm availability and time, and only then is the booking confirmed.',
      actions: [
        { label: ar ? 'افتح صفحة الحجز' : 'Open the booking form', href: '/booking' },
        { label: ar ? 'واتساب' : 'WhatsApp', href: WA_LINK(ar ? 'مرحبًا، عايز أتأكد من توفر ممرض' : 'Hello, I would like to check nurse availability') },
      ],
    }
  }

  if (hasWord(q, ['سلام', 'اهلا', 'هاي', 'هلا', 'مرحبا', 'ازيك', 'صباح', 'مساء', 'hello', 'hi', 'hey'])) {
    return {
      text: ar
        ? 'أهلًا بيك في ميدكير أنا المساعد الآلي، أقدر أجاوبك عن الخدمات وطريقة الحجز. تحب نبدأ بإيه؟'
        : 'Welcome to Medcare I am the automated assistant. I can answer questions about our services and how to book. Where do you want to start?',
      chips: ar
        ? ['الخدمات', 'إزاي أحجز؟', 'الأسعار', 'التواصل']
        : ['Services', 'How do I book?', 'Prices', 'Contact'],
    }
  }

  if (has(q, ['شكرا', 'تسلم', 'مشكور', 'thanks', 'thank you'])) {
    return {
      text: ar
        ? 'العفو، تحت أمرك في أي وقت لو حابب تحجز من هنا على طول:'
        : 'You are welcome, anytime If you want to book right away:',
      actions: [{ label: ar ? 'افتح صفحة الحجز' : 'Open the booking form', href: '/booking' }],
    }
  }

  /* a specific service */
  const matchedService = Object.entries(serviceKeywords).find(([, words]) => has(q, words))

  /* a service that is not open yet says so instead of taking a booking */
  if (matchedService) {
    const soonSvc = serviceById(Number(matchedService[0]))
    if (soonSvc && soonSvc.soon) {
      return {
        text: ar
          ? `${tr(soonSvc.title)} لسه مش متاحة للحجز، بنجهزها وهنعلن عنها قريبًا.\nلو محتاجها قولنا على واتساب ونبلغك أول ما تفتح.`
          : `${tr(soonSvc.title)} is not open for booking yet, we are preparing it and will announce it soon.\nIf you need it, tell us on WhatsApp and we will let you know when it opens.`,
        actions: [
          { label: ar ? 'اسأل على واتساب' : 'Ask on WhatsApp', href: WA_LINK(ar ? 'مرحبًا، عايز أعرف إمتى ' + tr(soonSvc.title) + ' هتتوفر' : 'Hello, when will ' + tr(soonSvc.title) + ' be available?') },
          { label: ar ? 'كل الخدمات' : 'All services', href: '/#services' },
        ],
      }
    }
  }

  if (matchedService && has(q, ['سعر', 'كام', 'تكلفه', 'price', 'cost', 'how much', 'much'])) {
    const svc = serviceById(Number(matchedService[0]))
    return {
      text: ar
        ? `الخدمة دي متاحة: ${tr(svc.title)}.\nالسعر بيتحدد حسب المدة (زيارة ساعة، ٦، ١٢، أو ٢٤ ساعة) والمنطقة، الأسعار ظاهرة على صفحة الخدمة. السعر النهائي بنأكده معاك قبل الزيارة، ولو حابب تقدر تسألنا على واتساب.`
        : `Yes, we cover: ${tr(svc.title)}.\nThe price depends on the duration (1-hour visit, 6, 12 or 24 hours) and the area, so it is not listed on the site. Message us on WhatsApp and we will give you the exact price.`,
      actions: [{ label: ar ? 'اسأل على واتساب' : 'Ask on WhatsApp', href: WA_LINK(ar ? 'مرحبًا، عايز أعرف سعر خدمة ' + tr(svc.title) : 'Hello, I would like the price for ' + tr(svc.title)) }],
    }
  }
  if (matchedService) {
    const svc = serviceById(Number(matchedService[0]))
    return {
      text: ar
        ? `أيوه، بنقدم ${tr(svc.title)}.\n${tr(svc.desc)}\nتحب تحجز الخدمة دي؟`
        : `Yes, we provide ${tr(svc.title)}.\n${tr(svc.desc)}\nWould you like to book it?`,
      actions: [
        { label: ar ? 'احجز الخدمة دي' : 'Book this service', href: '/booking' },
        { label: ar ? 'اسأل على واتساب' : 'Ask on WhatsApp', href: WA_LINK(ar ? 'مرحبًا، عايز أستفسر عن ' + tr(svc.title) : 'Hello, I would like to ask about ' + tr(svc.title)) },
      ],
    }
  }

  if (has(q, ['سعر', 'اسعار', 'كام', 'تكلفه', 'فلوس', 'بكام', 'price', 'prices', 'cost', 'fees', 'how much', 'much'])) {
    return {
      text: ar
        ? 'السعر بيتحدد حسب نوع الخدمة ومدة الزيارة (ساعة، ٦، ١٢، أو ٢٤ ساعة) والمنطقة، الأسعار ظاهرة على صفحة كل خدمة. السعر النهائي بنأكده معاك قبل الزيارة، ولو حابب تقدر تسألنا على واتساب من غير التزام.'
        : 'The price depends on the service, the visit duration (1, 6, 12 or 24 hours) and the area, so it is not listed on the site. Message us on WhatsApp and we will give you an exact price with no obligation.',
      actions: [
        { label: ar ? 'اسأل على واتساب' : 'Ask on WhatsApp', href: WA_LINK(ar ? 'مرحبًا، عايز أعرف الأسعار' : 'Hello, I would like to know the prices') },
        { label: ar ? 'الخدمات' : 'Services', href: '/#services' },
      ],
    }
  }

  if (has(q, ['احجز', 'حجز', 'اطلب', 'طلب خدمه', 'book', 'booking', 'request'])) {
    return {
      text: ar
        ? 'الحجز بسيط: تفتح صفحة الحجز، تكتب اسمك ورقمك، تختار الخدمة والمدة (ساعة، ٦، ١٢، ٢٤)، وتحدد إذا كانت طارئة أو بموعد، وتحط عنوانك. بعدها بيتبعت الطلب على واتساب وبنكلمك لتأكيد الموعد.'
        : 'Booking is simple: open the booking form, add your name and phone, choose the service and duration (1, 6, 12 or 24 hours), pick urgent or scheduled, and add your address. The request goes to WhatsApp and we call you to confirm the appointment.',
      actions: [
        { label: ar ? 'افتح صفحة الحجز' : 'Open the booking form', href: '/booking' },
        { label: ar ? 'احجز على واتساب' : 'Book on WhatsApp', href: WA_LINK(ar ? 'مرحبًا، عايز أحجز خدمة تمريض منزلي' : 'Hello, I would like to book a home nursing service') },
      ],
    }
  }

  if (has(q, ['خدمات', 'بتقدموا', 'ايه عندكم', 'الخدمه', 'services', 'offer'])) {
    return {
      text:
        (ar ? 'دي الخدمات اللي بنقدمها في البيت:\n' : 'These are the services we provide at home:\n') +
        services
          .map((s, i) =>
            ar
              ? `• ${s.title}${s.soon ? ' (قريبًا)' : ''}`
              : `${i + 1}. ${s.title}${s.soon ? ' (coming soon)' : ''}`
          )
          .join('\n') +
        (ar ? '\nتحب تعرف تفاصيل خدمة معينة؟' : '\nWant details on any of them?'),
      actions: [
        { label: ar ? 'احجز الآن' : 'Book now', href: '/booking' },
        { label: ar ? 'كل الخدمات' : 'All services', href: '/#services' },
      ],
    }
  }

  if (has(q, ['مده', 'كام ساعه', 'ساعات', 'duration', 'hours', 'hour', 'shift'])) {
    return {
      text: ar
        ? 'المدد المتاحة: زيارة ساعة واحدة، ٦ ساعات، ١٢ ساعة، أو ٢٤ ساعة. تختارها في صفحة الحجز حسب احتياج الحالة.'
        : 'Available durations: a 1-hour visit, 6 hours, 12 hours, or 24 hours. You pick it in the booking form based on what the case needs.',
      actions: [{ label: ar ? 'افتح صفحة الحجز' : 'Open the booking form', href: '/booking' }],
    }
  }

  if (has(q, ['ممرضه', 'ممرض', 'راجل', 'nurse', 'male', 'female']) || hasWord(q, ['ست'])) {
    return {
      text: ar
        ? 'ينفع تختار ممرض أو ممرضة، أو تسيبها "مفيش تفضيل" وده أسرع في تلبية الطلب. الاختيار موجود في صفحة الحجز.'
        : 'You can choose a male or female nurse, or leave it as "any nurse, subject to availability" which is the fastest to arrange. The choice is in the booking form.',
      actions: [{ label: ar ? 'افتح صفحة الحجز' : 'Open the booking form', href: '/booking' }],
    }
  }

  if (has(q, ['مناطق', 'بتغطوا فين', 'فين بتخدموا', 'محافظه', 'القاهره', 'الجيزه', 'area', 'cover', 'cairo', 'giza'])) {
    return {
      text: ar
        ? 'إحنا في القاهرة، والتغطية بتختلف حسب المنطقة والموعد. اكتبلنا منطقتك على واتساب ونأكدلك إننا نقدر نوصل في نفس اليوم.'
        : 'We are based in Cairo, and coverage depends on the area and the time. Send us your area on WhatsApp and we will confirm whether we can reach you the same day.',
      actions: [{ label: ar ? 'اكتب منطقتك على واتساب' : 'Send your area on WhatsApp', href: WA_LINK(ar ? 'مرحبًا، منطقتي هي: ' : 'Hello, my area is: ') }],
    }
  }

  if (has(q, ['مواعيد', 'وقت العمل', 'بليل', '٢٤', '24', 'طول اليوم', 'hours of work', 'open', 'timing'])) {
    return {
      text: ar
        ? 'مواعيد العمل 24 ساعة: الموقع بيستقبل طلبات في أي وقت، وفريقنا بيكلمك لتأكيد الميعاد. لو الحالة مستعجلة اختار "طارئ الآن" في صفحة الحجز، ولو خطر على الحياة اتصل بالإسعاف أولًا.'
        : 'The site takes requests at any time and our team calls you to confirm the appointment. If it is urgent, choose "urgent now" in the booking form. If it is life-threatening, call an ambulance first.',
      actions: [{ label: ar ? 'احجز الآن' : 'Book now', href: '/booking' }],
    }
  }

  if (has(q, ['الفريق', 'الممرضين', 'مين هيمشي', 'team', 'nurses', 'who comes'])) {
    return {
      text: ar
        ? 'مفيش صفحة فريق منشورة على الموقع دلوقتي. اللي بيجي البيت ممرض أو ممرضة متخصصة حسب الخدمة، وبنأكد معاك التفاصيل قبل الزيارة. لو عايز تعرف أكتر عن الفريق كلّمنا على واتساب.'
        : 'There is no published team page on the site right now. A nurse specialising in your service comes to your home, and we confirm the details before the visit. Message us on WhatsApp if you want to know more about the team.',
      actions: [{ label: ar ? 'واتساب' : 'WhatsApp', href: WA_LINK(ar ? 'مرحبًا، عايز أعرف أكتر عن فريق التمريض' : 'Hello, I would like to know more about the nursing team') }],
    }
  }

  if (has(q, ['الدفع', 'ادفع', 'كاش', 'فيزا', 'payment', 'pay', 'cash', 'card'])) {
    return {
      text: ar
        ? 'الدفع كاش للممرض أو الممرضة وقت الزيارة. مفيش أي دفع أونلاين على الموقع، ومفيش خصم من غير موافقتك.'
        : 'You pay the nurse in cash at the visit. There is no online payment on the site, and nothing is charged without your approval.',
      actions: [{ label: ar ? 'احجز الآن' : 'Book now', href: '/booking' }],
    }
  }

  if (has(q, ['تواصل', 'رقم', 'تليفون', 'واتساب', 'ايميل', 'contact', 'phone', 'whatsapp', 'email'])) {
    return {
      text: ar
        ? `تقدر تكلمنا على ${prettyPhone(getSiteConfig().contact.phone)}، أو تبعت واتساب على نفس الرقم، أو تراسلنا على ${getSiteConfig().contact.email}.`
        : `You can call us on ${prettyPhone(getSiteConfig().contact.phone)}, send WhatsApp to the same number, or email ${getSiteConfig().contact.email}.`,
      actions: [
        { label: ar ? 'اتصل الآن' : 'Call now', href: CALL_LINK() },
        { label: ar ? 'واتساب' : 'WhatsApp', href: WA_LINK(ar ? 'مرحبًا، عايز أستفسر عن خدمة' : 'Hello, I would like to ask about a service') },
      ],
    }
  }

  if (has(q, ['الغاء', 'تعديل', 'اغير الموعد', 'cancel', 'change'])) {
    return {
      text: ar
        ? 'الإلغاء متاح قبل الموعد بـ48 ساعة على الأقل. تقدر تلغي من صفحة «تابع طلبك» بنفس كود الطلب، أو كلّمنا على واتساب وهنظبطه معاك.'
        : 'To change or cancel a request, message us on WhatsApp with the same number and we will sort it out quickly.',
      actions: [{ label: ar ? 'واتساب' : 'WhatsApp', href: WA_LINK(ar ? 'مرحبًا، عايز أعدل طلب حجز' : 'Hello, I would like to change a booking') }],
    }
  }

  if (
    has(q, [
      'حساب', 'حسابي', 'تسجيل', 'سجل', 'باسورد', 'كلمه السر', 'دخول',
      'account', 'sign up', 'sign in', 'login', 'password',
    ])
  ) {
    return {
      text: ar
        ? 'تعمل حساب من صفحة «حسابي» أو من زرار تسجيل الدخول فوق: اسمك، إيميلك، ورقمك، وكلمة سر.\nوبعد ما تدخل تقدر تحفظ بياناتك وصورتك وتتابع طلباتك من نفس المكان.\nولو نسيت كلمة السر، ابعتلنا على واتساب من نفس رقم الحساب ونظبطهالك.'
        : 'You can create an account from the account page or the sign-in button at the top: your name, email, phone and a password.\nOnce you are in, you can save your details and photo and follow your requests from the same place.\nIf you forget the password, message us on WhatsApp from the same number and we will sort it out.',
      actions: [
        { label: ar ? 'حسابي' : 'My account', href: '/account' },
        { label: ar ? 'واتساب' : 'WhatsApp', href: WA_LINK(ar ? 'مرحبًا، عندي مشكلة في الدخول لحسابي' : 'Hello, I have a problem signing in to my account') },
      ],
    }
  }

  if (has(q, ['مين انتوا', 'من نحن', 'عن الشركه', 'medcare', 'about', 'who are you'])) {
    return {
      text: ar
        ? 'ميدكير منصة للتمريض المنزلي: بنوصلك ممرض أو ممرضة للبيت للعلاجات والحقن والقياسات والغيار ومتابعة ما بعد العمليات، بهدف إن المريض ياخد رعايته في مكانه من غير تنقل.'
        : 'Medcare is a home nursing platform. We bring a nurse to your home for treatments, injections, vitals, dressings and post-surgery follow-up, so the patient gets care without travelling.',
      actions: [{ label: ar ? 'من نحن' : 'About us', href: '/#about' }],
    }
  }

  if (
    has(q, [
      'علاج', 'طريقه العلاج', 'ازاي اعالج', 'اعمل ايه', 'اخد ايه', 'بيتعالج ازاي',
      'treatment', 'how to treat', 'cure', 'what should i do',
    ])
  ) {
    return {
      text: ar
        ? 'مش بقدّم تعليمات علاجية ولا خطوات علاج، أي قرار زي ده يرجع لطبيبك.\nاللي بنقدمه تمريض منزلي: حقن وأدوية موصوفة، قياسات، غيار جروح، وسحب تحاليل، ومتابعة بعد العمليات.'
        : 'I do not give treatment instructions, that is for your doctor to decide.\nWhat we provide is home nursing: prescribed injections and medicines, vitals, wound dressings, blood samples and post-surgery follow-up.',
      actions: [{ label: ar ? 'الخدمات' : 'Services', href: '/#services' }],
    }
  }

  if (
    has(q, [
      'متابعه الطلب', 'تتبع', 'كود الطلب', 'حاله الطلب', 'فين طلبي', 'وصل فين', 'رقم الطلب',
      'track', 'tracking', 'order status', 'my order', 'order code', 'follow my request',
    ])
  ) {
    return {
      text: ar
        ? 'تقدر تتابع طلبك من صفحة «تابع طلبك»: اكتب كود الطلب اللي ظهرلك بعد الحجز وهتشوف حالته (تم استلام الطلب، تم تأكيد الموعد، الممرض في الطريق، تمت الخدمة).'
        : 'You can follow your request on the tracking page: enter the request code you got after booking and you will see where it stands (received, confirmed, nurse on the way, done).',
      actions: [{ label: ar ? 'تابع طلبك' : 'Track your request', href: '/track' }],
    }
  }

  if (
    has(q, [
      'تقييم', 'تقييمات', 'ريفيو', 'راي', 'تعليقات', 'تجارب العملاء',
      'review', 'reviews', 'feedback', 'rating', 'testimonial',
    ])
  ) {
    return {
      text: ar
        ? 'بعد ما الخدمة تخلص بنبعتلك لينك تقييم على واتساب، واللينك بيفتح صفحة التقييم على طول. وتقييمات العملاء كلها موجودة في آخر الصفحة الرئيسية.'
        : 'When the service is done we send you a review link on WhatsApp that opens the review page directly. All customer reviews sit at the bottom of the home page.',
      actions: [
        { label: ar ? 'شوف التقييمات' : 'See reviews', href: '/#reviews' },
        { label: ar ? 'صفحة التقييم' : 'Review page', href: '/review' },
      ],
    }
  }

  /* rights and responsibilities */
  if (
    has(q, [
      'حقوق', 'واجبات', 'حقوق المريض', 'واجبات المريض', 'سياسه الرعايه', 'اقرار',
      'rights', 'responsibilities', 'patient rights', 'care policy',
    ])
  ) {
    return {
      text: ar
        ? 'عندنا صفحة كاملة لحقوق وواجبات المريض: حقوقك (٨ بنود)، واجباتك (٨ بنود)، والتزاماتنا تجاهك وسياسة الشكاوى. وفي نموذج الحجز بتوافق إنك قرأتها قبل ما تبعت الطلب.'
        : 'We have a full patient rights and responsibilities page: your rights (8 points), your responsibilities (8), our commitments to you and the complaints policy. The booking form asks you to confirm you have read it before sending.',
      actions: [{ label: ar ? 'حقوق وواجبات المريض' : 'Patient rights and responsibilities', href: '/rights' }],
    }
  }

  /* complaints and suggestions */
  if (
    has(q, [
      'شكوى', 'شكاوى', 'شكاوي', 'اقتراح', 'اقتراحات', 'مش راضي', 'زعلان', 'اعتراض',
      'complaint', 'complain', 'suggestion', 'not happy',
    ])
  ) {
    return {
      text: ar
        ? 'أي شكوى أو اقتراح بيوصلنا على طول. من صفحة حقوق وواجبات المريض، تاب «سياسة الرعاية» فيه نموذج بسيط (الاسم، الرقم، رقم الحجز، والتفاصيل) وبيفتحلك واتساب برسالتك جاهزة. أو كلّمنا على واتساب مباشرة.'
        : 'Every complaint or suggestion reaches us. On the rights page, the care policy tab has a short form (name, phone, booking number, details) that opens WhatsApp with your message ready. You can also message us on WhatsApp directly.',
      actions: [
        { label: ar ? 'تقديم شكوى أو اقتراح' : 'Submit a complaint or suggestion', href: '/rights' },
        { label: ar ? 'واتساب' : 'WhatsApp', href: WA_LINK(ar ? 'مرحبًا، عندي شكوى أو اقتراح' : 'Hello, I have a complaint or suggestion') },
      ],
    }
  }

  /* nothing matched: the AI layer answers this one */
  return {
    fallback: true,
    text: ar
      ? 'مش متأكد إني فهمت السؤال ده صح. أقدر أساعدك في الخدمات، طريقة الحجز، المدة، أو التواصل. ولو السؤال تفصيلي، واتساب أسرع حل وهنرد عليك بنفسنا.'
      : 'I am not sure I got that one. I can help with our services, how to book, durations, or contact details. For anything detailed, WhatsApp is fastest and a person will reply.',
    chips: ar ? AI_TOPICS : ['Services', 'How do I book?', 'Shift care', 'Track request', 'Prices', 'Contact'],
    actions: [{ label: ar ? 'اسأل على واتساب' : 'Ask on WhatsApp', href: WA_LINK(ar ? 'مرحبًا، عندي سؤال' : 'Hello, I have a question') }],
  }
}

function ChatIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path
        d="M12 3.2c-4.9 0-8.8 3.5-8.8 7.9 0 2.4 1.2 4.5 3.1 5.9l-.8 3.3 3.6-1.6c.9.2 1.9.4 2.9.4 4.9 0 8.8-3.5 8.8-7.9S16.9 3.2 12 3.2z"
        fill="currentColor"
      />
    </svg>
  )
}

/* The AI never receives what the visitor typed: only one of these fixed topic
   labels reaches Google, and the answer is built from public site facts. Names,
   numbers, bookings and anything medical stay on our side. */
const AI_TOPICS = [
  'الخدمات',
  'إزاي أحجز',
  'مدة الخدمة',
  'الشيفتات',
  'متابعة الطلب',
  'الأسعار',
  'التواصل',
]

const TOPIC_MAP = {
  Services: 'الخدمات',
  'How do I book?': 'إزاي أحجز',
  'Shift care': 'الشيفتات',
  'Track request': 'متابعة الطلب',
  Prices: 'الأسعار',
  Contact: 'التواصل',
  Reviews: 'التقييمات',
}

/* the visitor's own words, answered by the model from the site's facts */
async function askChat(history, lang) {
  try {
    const controller = new AbortController()
    const timer = window.setTimeout(() => controller.abort(), 20000)

    const res = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ messages: history, lang }),
      signal: controller.signal,
    })

    window.clearTimeout(timer)

    const type = res.headers.get('content-type') || ''
    if (!res.ok || !type.includes('json')) return null

    const data = await res.json()
    const text = data && data.text ? String(data.text).trim() : ''
    return text || null
  } catch (e) {
    return null
  }
}

async function askTopic(topic, lang) {
  try {
    const controller = new AbortController()
    const timer = window.setTimeout(() => controller.abort(), 14000)

    const res = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ topic, lang }),
      signal: controller.signal,
    })

    window.clearTimeout(timer)

    const type = res.headers.get('content-type') || ''
    if (!res.ok || !type.includes('json')) return null

    const data = await res.json()
    const text = data && data.text ? String(data.text).trim() : ''
    return text || null
  } catch (e) {
    return null
  }
}

function ChatBot() {
  const { lang } = useLang()

  /* لغة الموقع هي الأساس: لو الواجهة إنجليزي، الردود إنجليزي مهما كتب الزائر */
  const replyLang = (raw) => (lang === 'en' ? 'en' : detectLang(raw))
  const ar = lang === 'ar'

  const [open, setOpen] = useState(false)
  const [input, setInput] = useState('')
  const [typing, setTyping] = useState(false)
  const [messages, setMessages] = useState(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem(STORAGE_KEY) || '[]')
      if (Array.isArray(saved) && saved.length) return saved
    } catch (e) {
      /* storage blocked or bad data, start fresh */
    }
    return []
  })

  /* الترحيب لوحده مش محادثة: الشيت بيكبر أول ما المستخدم يكتب أو المساعد يرد */
  const expanded = typing || messages.some((m) => m.from === 'user')
  const bodyRef = useRef(null)
  const panelRef = useRef(null)
  const launcherRef = useRef(null)
  const greeted = useRef(false)

  /* الزرار العايم كان بيقعد فوق «العودة للأعلى» ولينكات الفوتر على الموبايل،
     فأول ما الفوتر يبان بنخفيه زي ما عملنا في المتجر والإعدادات */
  const [overFooter, setOverFooter] = useState(false)

  useEffect(() => {
    const footer = document.querySelector('footer')
    if (!footer || typeof IntersectionObserver === 'undefined') return undefined

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => setOverFooter(entry.isIntersecting))
      },
      { rootMargin: '0px', threshold: 0 }
    )

    observer.observe(footer)
    return () => observer.disconnect()
  }, [])

  const welcome = ar
    ? 'أهلًا بيك في ميدكير، أنا المساعد الآلي. أقدر أجاوبك عن الخدمات وطريقة الحجز والمدة والتواصل.\nمش بديل عن الطبيب أو الإسعاف، ومش بوصف أدوية ولا بحدد تشخيص.'
    : 'Welcome to Medcare, I am the automated assistant. I can answer about services, booking, durations and contact.\nI am not a substitute for a doctor or emergency services, and I do not prescribe medicines or diagnose.'

  const welcomeChips = ar
    ? ['الخدمات', 'إزاي أحجز؟', 'متابعة الطلب', 'التقييمات', 'التواصل']
    : ['Services', 'How do I book?', 'Track request', 'Reviews', 'Contact']

  useEffect(() => {
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(messages))
    } catch (e) {
      /* storage blocked, the chat still works for this page */
    }
  }, [messages])

  /* الترحيب بيتبع لغة الواجهة: لو المحادثة لسه مجرد ترحيب (حتى لو محفوظ من
     جلسة قديمة بلغة تانية) بنستبدله بترحيب اللغة الحالية على طول */
  useEffect(() => {
    setMessages((prev) => {
      if (prev.length !== 1 || prev[0].from !== 'bot') return prev
      return [{ from: 'bot', text: welcome, chips: welcomeChips }]
    })
  }, [lang])

  useEffect(() => {
    if (open && !greeted.current) {
      greeted.current = true
      setMessages((prev) =>
        prev.length ? prev : [{ from: 'bot', text: welcome, chips: welcomeChips }],
      )
    }
  }, [open])

  useEffect(() => {
    const body = bodyRef.current
    if (!body) return
    /* أول ما يفتح مفيش غير الترحيب: بنسيب الرسالة من أولها بدل ما تتزحلق لفوق */
    if (messages.length <= 1 && !typing) {
      body.scrollTop = 0
      return
    }
    body.scrollTop = body.scrollHeight
  }, [messages, typing])

  /* الصفحات اللي بتخفي الدايرة العايمة (زي المتجر على الموبايل) بتفتح المساعد
     من زرار جوه الصفحة نفسها */
  useEffect(() => {
    const openIt = () => setOpen(true)
    window.addEventListener('medcare-chat-open', openIt)
    return () => window.removeEventListener('medcare-chat-open', openIt)
  }, [])

  /* a tap anywhere outside the panel closes it */
  useEffect(() => {
    if (!open) return undefined

    const onDown = (event) => {
      const insidePanel = panelRef.current && panelRef.current.contains(event.target)
      const onLauncher = launcherRef.current && launcherRef.current.contains(event.target)
      if (!insidePanel && !onLauncher) setOpen(false)
    }

    document.addEventListener('pointerdown', onDown, true)
    return () => document.removeEventListener('pointerdown', onDown, true)
  }, [open])

  /* while the assistant is open the page behind it stays still: scrolling
     belongs to the conversation, not to what is under it */
  useEffect(() => {
    if (!open) return undefined

    const root = document.documentElement
    const previous = root.style.overflow
    root.style.overflow = 'hidden'

    return () => {
      root.style.overflow = previous
    }
  }, [open])

  function ask(question) {
    const text = (question || '').trim()
    if (!text) return
    setInput('')
    setMessages((prev) => [...prev, { from: 'user', text }])
    setTyping(true)

    const history = messages
      .filter((m) => m.text)
      .slice(-6)
      .map((m) => ({ role: m.from === 'bot' ? 'model' : 'user', text: m.text }))
      .concat([{ role: 'user', text }])

    askChat(history, replyLang(text)).then((answer) => {
      setTyping(false)

      if (answer) {
        setMessages((prev) => [...prev, { from: 'bot', text: answer }])
        return
      }

      /* the model is unreachable: the prepared answer still helps */
      const reply = buildReply(text, replyLang(text))
      setMessages((prev) => [
        ...prev,
        reply.fallback ? { ...reply, aiTopics: true } : { from: 'bot', ...reply },
      ])
    })
  }

  function askTopicAnswer(topic) {
    const key = TOPIC_MAP[topic] || topic

    setMessages((prev) => [...prev, { from: 'user', text: topic }])
    setTyping(true)

    const scripted = buildReply(key, replyLang(topic))

    askTopic(key, replyLang(topic)).then((answer) => {
      setTyping(false)
      setMessages((prev) => [
        ...prev,
        {
          from: 'bot',
          ...(answer ? { text: answer, actions: scripted.actions } : scripted),
        },
      ])
    })
  }

  /* the assistant sits on every page the visitor can reach, except the admin
     panel */
  const path = window.location.pathname
  if (path === '/admin') return null

  /* على صفحات المتجر على الموبايل الدايرة العايمة كانت بتغطي زرار «أضف للسلة»،
     فبنتسخدم زرار المساعد اللي جوه الصفحة بدلها */
  const onStore = path === '/store' || path.startsWith('/store/')

  /* نفس الحكاية في الإعدادات: الدايرة العايمة كانت بتقعد فوق شرائح الاختيار،
     فالصفحة فيها زرار مساعد جوه المحتوى */
  const onSettings = path === '/settings'

  return (
    <>
      <button
        type="button"
        ref={launcherRef}
        className={`${open ? 'chat-launcher open' : 'chat-launcher'}${onStore ? ' chat-launcher--store' : ''}${onSettings ? ' chat-launcher--settings' : ''}${overFooter && !open ? ' chat-launcher--over-footer' : ''}`}
        onClick={() => setOpen(!open)}
        aria-hidden={overFooter && !open ? 'true' : undefined}
        tabIndex={overFooter && !open ? -1 : 0}
        aria-label={open ? (ar ? 'إغلاق المساعد' : 'Close the assistant') : (ar ? 'افتح المساعد' : 'Open the assistant')}
        aria-expanded={open}
      >
        {open ? <span className="chat-launcher-x">✕</span> : <ChatIcon />}
        {!open && <span className="chat-launcher-label">{ar ? 'مساعد' : 'Help'}</span>}
      </button>

      {open && (
        <div
          className={expanded ? 'chat-panel chat-panel--tall' : 'chat-panel'}
          ref={panelRef}
          role="dialog"
          aria-label={ar ? 'مساعد ميدكير' : 'Medcare assistant'}
        >
          <div className="chat-head">
            <div className="chat-head-avatar" aria-hidden="true">
              <ChatIcon />
            </div>
            <div className="chat-head-text">
              <strong>{ar ? 'مساعد ميدكير' : 'Medcare assistant'}</strong>
              <span>{ar ? 'ردود فورية • مش بديل عن الطبيب' : 'Instant answers • not a substitute for a doctor'}</span>
            </div>

            <div className="chat-head-actions">
              <a
                className="chat-head-btn"
                href={WA_LINK(ar ? 'مرحبًا، عايز أستفسر عن خدمة' : 'Hello, I would like to ask about a service')}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={ar ? 'تواصل على واتساب' : 'Contact on WhatsApp'}
                title={ar ? 'واتساب' : 'WhatsApp'}
              >
                <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                  <path
                    d="M19.05 4.91A9.82 9.82 0 0 0 12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2 22l5.25-1.38a9.9 9.9 0 0 0 4.79 1.22h.01c5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.91-7.02zm-7.01 15.24h-.01a8.2 8.2 0 0 1-4.18-1.15l-.3-.18-3.11.82.83-3.04-.2-.31a8.18 8.18 0 0 1-1.26-4.38c0-4.54 3.7-8.23 8.24-8.23 2.2 0 4.27.86 5.82 2.42a8.18 8.18 0 0 1 2.41 5.82c0 4.54-3.7 8.23-8.24 8.23zm4.52-6.16c-.25-.12-1.47-.72-1.69-.81-.23-.08-.39-.12-.56.12-.17.25-.64.81-.79.97-.14.17-.29.19-.54.06-.25-.12-1.05-.39-2-1.23-.74-.66-1.23-1.47-1.38-1.72-.14-.25-.02-.38.11-.51.11-.11.25-.29.37-.43.12-.14.17-.25.25-.41.08-.17.04-.31-.02-.43-.06-.12-.56-1.34-.76-1.84-.2-.48-.4-.42-.56-.43h-.48c-.17 0-.43.06-.66.31-.22.25-.86.85-.86 2.07 0 1.22.89 2.4 1.01 2.56.12.17 1.75 2.67 4.23 3.74.59.26 1.05.41 1.41.52.59.19 1.13.16 1.56.1.48-.07 1.47-.6 1.68-1.18.21-.58.21-1.07.14-1.18-.06-.11-.22-.17-.47-.29z"
                    fill="currentColor"
                  />
                </svg>
              </a>

              <a
                className="chat-head-btn"
                href="/booking"
                onClick={() => setOpen(false)}
                aria-label={ar ? 'الانتقال للحجز' : 'Go to booking'}
                title={ar ? 'احجز الآن' : 'Book now'}
              >
                <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                  <path
                    d="M7 2.5v2M17 2.5v2M3.5 9h17M5.5 4.5h13a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2v-13a2 2 0 0 1 2-2z"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                  />
                  <path d="M8 13h3v3H8z" fill="currentColor" />
                </svg>
              </a>
            </div>
          </div>

          <div className="chat-body" ref={bodyRef}>
            {messages.map((m, i) => (
              <div key={i} className={m.from === 'user' ? 'chat-row user' : 'chat-row bot'}>
                <div className="chat-bubble" dir="auto">
                  {m.text.split('\n').map((line, j) => (
                    <span key={j} className="chat-line">{line}</span>
                  ))}

                  {m.actions && (
                    <div className="chat-actions">
                      {m.actions.map((a, j) => (
                        <a
                          key={j}
                          className="chat-action"
                          href={a.href}
                          target={a.href.startsWith('http') ? '_blank' : undefined}
                          rel={a.href.startsWith('http') ? 'noopener noreferrer' : undefined}
                          onClick={a.href.startsWith('#') ? () => setOpen(false) : undefined}
                        >
                          {a.label}
                        </a>
                      ))}
                    </div>
                  )}
                </div>

                {m.chips && (
                  <div className="chat-chips">
                    {m.chips.map((c, j) => (
                      <button
                        key={j}
                        type="button"
                        className="chat-chip"
                        onClick={() => (m.aiTopics ? askTopicAnswer(c) : ask(c))}
                      >
                        {c}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))}

            {typing && (
              <div className="chat-row bot">
                <div className="chat-bubble chat-typing" aria-label={ar ? 'بيكتب' : 'typing'}>
                  <span /><span /><span />
                </div>
              </div>
            )}
          </div>

          <form
            className="chat-input-row"
            onSubmit={(e) => {
              e.preventDefault()
              ask(input)
            }}
          >
            <input
              className="chat-input"
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={ar ? 'اكتب سؤالك هنا...' : 'Type your question...'}
              aria-label={ar ? 'سؤالك' : 'Your question'}
            />
            <button type="submit" className="chat-send" aria-label={ar ? 'إرسال' : 'Send'}>
              <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                <path d="M3.6 11.2 20.4 4l-7.2 16.8-2.2-6.4-7.4-3.2z" fill="currentColor" />
              </svg>
            </button>

          </form>

        </div>
      )}
    </>
  )
}

export default ChatBot
