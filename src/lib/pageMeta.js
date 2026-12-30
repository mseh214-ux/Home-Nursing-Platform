import { useEffect } from 'react'
import { usePathname } from './router'
import { STORE_ENABLED } from './features'

/* عنوان الصفحة ووصف الميتا بيتبعوا اللغة المختارة على كل صفحة */
const PAGE_META = {
  '/': {
    ar: ['ميدكير | تمريض منزلي في مصر', 'تمريض منزلي في القاهرة والجيزة: غيار جروح، محاليل، حقن، رعاية كبار السن، ومتابعة ما بعد العمليات. احجز خدمتك التمريضية في البيت.'],
    en: ['Medcare | Home nursing in Egypt', 'Home nursing in Cairo and Giza: wound care, IV fluids, injections, elderly care and post-surgery follow-up. Book your nursing visit at home.'],
  },
  '/booking': {
    ar: ['احجز خدمتك التمريضية | ميدكير', 'اطلب خدمة تمريض منزلي: اختار الخدمة والموعد وسيب بياناتك، وإحنا بنأكد معاك التفاصيل.'],
    en: ['Book your nursing service | Medcare', 'Request a home nursing visit: choose the service and the time, leave your details, and we confirm with you.'],
  },
  '/track': {
    ar: ['تابع حالة طلبك | ميدكير', 'اكتب كود الطلب وهتشوف حالة طلبك خطوة بخطوة.'],
    en: ['Track your request | Medcare', 'Enter your request code to follow your request step by step.'],
  },
  '/support': {
    ar: ['الشكاوى والدعم | ميدكير', 'ابعت شكوتك أو استفسارك وهنرد عليك في أقرب وقت، وهتاخد كود متابعة تشوف بيه الرد.'],
    en: ['Complaints and support | Medcare', 'Send your complaint or question and we will reply as soon as we can, with a tracking code to follow the answer.'],
  },
  '/reviews': {
    ar: ['تقييمات العملاء | ميدكير', 'تقييمات العملاء لخدمات التمريض المنزلي من ميدكير.'],
    en: ['Patient reviews | Medcare', 'Patient reviews of Medcare home nursing services.'],
  },
  '/review': {
    ar: ['قيّم خدمتك | ميدكير', 'قولنا تجربتك مع خدمة التمريض المنزلي، ورأيك بيساعدنا نقدّم رعاية أحسن.'],
    en: ['Rate your service | Medcare', 'Tell us about your home nursing experience; your feedback helps us care better.'],
  },
  '/store': {
    ar: ['متجر ميدكير الطبي | مستلزمات وأجهزة طبية', 'مستلزمات وأدوات وأجهزة طبية للرعاية المنزلية، بأسعار واضحة وتوصيل لعنوانك.'],
    en: ['Medcare Medical Store | Medical supplies', 'Home-care medical supplies, tools and devices, with clear prices and delivery to your address.'],
  },
  '/store/cart': {
    ar: ['سلة المشتريات | متجر ميدكير', 'راجع طلبك، واختار عنوان التوصيل، وشوف الإجمالي قبل التأكيد.'],
    en: ['Your cart | Medcare Store', 'Review your order, choose the delivery address, and see the total before confirming.'],
  },
  '/privacy': {
    ar: ['سياسة الخصوصية | ميدكير', 'إزاي بنجمع بياناتك ونستخدمها ونحميها في ميدكير.'],
    en: ['Privacy policy | Medcare', 'How Medcare collects, uses and protects your data.'],
  },
  '/rights': {
    ar: ['حقوق وواجبات المريض | ميدكير', 'حقوق المريض وواجباته والتزاماتنا تجاهه وسياسة الشكاوى في ميدكير.'],
    en: ['Patient rights and duties | Medcare', 'Patient rights and duties, our commitments, and the complaints policy at Medcare.'],
  },
}

export function usePageMeta(lang) {
  const path = usePathname()

  /* المتجر مقفول: مساراته بتعرض الرئيسية، فبتاخد عنوان الرئيسية */
  const key = !STORE_ENABLED && (path === '/store' || path.startsWith('/store/')) ? '/' : path

  useEffect(() => {
    const entry = PAGE_META[key]
    if (!entry) return
    const [title, description] = entry[lang === 'en' ? 'en' : 'ar']
    document.title = title
    let tag = document.querySelector('meta[name="description"]')
    if (!tag) {
      tag = document.createElement('meta')
      tag.setAttribute('name', 'description')
      document.head.appendChild(tag)
    }
    tag.setAttribute('content', description)
  }, [lang, key])
}

