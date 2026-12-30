import { useEffect, useRef, useState } from 'react'
import { useServices, getServices } from '../data/catalog'
import LocationPicker from './LocationPicker'
import logo from '../assets/logo-medcare-light.webp'
import { useLang } from '../i18n'
import { toast } from '../lib/toast'
import { createBooking, setBookingAge, setBookingGender, setBookingRequestedNurse, trackUrl } from '../lib/bookings'
import { takeBookingPick } from '../lib/bookingPick'
import { saveLastRequest } from '../lib/lastRequest'
import { enablePatientPush, pushSupported } from '../lib/push'
import { currentSession, accountName, accountPhone } from '../lib/auth'
import { fetchProfile } from '../lib/profile'
import DocUpload from './DocUpload'
import { publicTeamMember } from '../lib/team'
import {
  addDays,
  bookingDayInfo,
  bookingErrorText,
  checkDiscountCode,
  publicServicePrices,
  useServiceAvailability,
  scheduleProblem,
  todayISO,
  useSiteConfig,
  waHref,
  waNumber,
  workDaysOf,
  DAY_NAMES_AR,
  DAY_NAMES_EN,
} from '../lib/siteSettings'
import Select from './Select'


function Booking() {
  const services = useServices()
  const { t, lang } = useLang()
  const siteConfig = useSiteConfig()
  const [pushState, setPushState] = useState('idle')
  const [dateValue, setDateValue] = useState('')
  const [dayInfo, setDayInfo] = useState(null)
  const [priceRows, setPriceRows] = useState([])
  const [gender, setGender] = useState('')
  const [promo, setPromo] = useState('')
  const [promoInfo, setPromoInfo] = useState(null)
  const [promoBusy, setPromoBusy] = useState(false)
  const isSoonService = useServiceAvailability()

const durationOptions = [
  { value: t('زيارة'), label: t('زيارة') },
  { value: t('إقامة'), label: t('شيفت') },
]

const DURATION_KEYS = ['زيارة', 'إقامة']
const SHIFT_KEYS = ['8 ساعات', '12 ساعة', '24 ساعة', 'شهر كامل']

const SHIFTS_SERVICE_ID = 7

const shiftOptions = [
  { value: t('8 ساعات'), label: t('8 ساعات') },
  { value: t('12 ساعة'), label: t('12 ساعة') },
  { value: t('24 ساعة'), label: t('24 ساعة') },
  { value: t('شهر كامل'), label: t('شهر كامل') },
]

const nurseOptions = [
  { value: t('ممرض'), label: t('ممرض') },
  { value: t('ممرضة'), label: t('ممرضة') },
  { value: t('مفيش تفضيل'), label: t('مفيش تفضيل') },
]

  const whatsappNumber = waNumber(siteConfig)

  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState(null)
  const successRef = useRef(null)
  const [copied, setCopied] = useState(false)
  const [serviceId, setServiceId] = useState(() => takeBookingPick().serviceId)
  /* الاختيار اللي جاي من صفحة الخدمة في اللينك: /booking?service=<slug>&duration=<key> */
  const [urlPick] = useState(() => {
    try {
      const params = new URLSearchParams(window.location.search)
      return { slug: params.get('service') || '', duration: params.get('duration') || '', used: false }
    } catch (e) {
      return { slug: '', duration: '', used: false }
    }
  })
  const [nurse, setNurse] = useState('')
  /* العضو اللي الزائر جاي من صفحته: بيتبعت مع الحجز كطلب، مش تكليف */
  const [wantedMember, setWantedMember] = useState(null)
  const [position, setPosition] = useState(null)
  const [duration, setDuration] = useState('')
  const [shift, setShift] = useState('')
  const [docs, setDocs] = useState(() => takeBookingPick().docs || [])
  const [urgency, setUrgency] = useState('')
  const [address, setAddress] = useState('')
  const [agreed, setAgreed] = useState(false)
  const [payStep, setPayStep] = useState(false)
  const [draft, setDraft] = useState(null)
  const [payMethod, setPayMethod] = useState('cash')

  useEffect(() => {
    const slug = new URLSearchParams(window.location.search).get('member')
    if (!slug) return undefined
    let alive = true
    publicTeamMember(slug).then((row) => {
      if (alive && row) setWantedMember(row)
    })
    return () => {
      alive = false
    }
  }, [])

  const payOptions = [
    {
      value: 'cash',
      label: t('كاش عند الزيارة'),
      desc: t('بتدفع للممرض أو الممرضة وقت الزيارة'),
    },
    {
      value: 'wallet',
      label: t('فودافون كاش أو إنستاباي'),
      desc: t('بنبعتلك الرقم على واتساب بعد تأكيد الطلب'),
    },
    {
      value: 'card',
      label: t('بطاقة ائتمان'),
      desc: t('قريبًا'),
      soon: true,
    },
  ]
  const payLabel = (payOptions.find((o) => o.value === payMethod) || payOptions[0]).label
  const [notes, setNotes] = useState(() => {
    const shift = takeBookingPick().shift
    return shift ? `${t('الشيفت المطلوب')}: ${shift}` : ''
  })
  const dirtyRef = useRef(false)
  const leavingRef = useRef(false)

  /* a signed-in patient gets their own name and phone filled in, so the
     booking lands on their account. Typing wins over the fill. */
  const [accountFill, setAccountFill] = useState(null)
  const [fillKey, setFillKey] = useState(0)
  const typedRef = useRef(false)

  useEffect(() => {
    let alive = true
    ;(async () => {
      try {
        const session = await currentSession()
        const user = session && session.user
        if (!user) return
        const profile = await fetchProfile(user.id).catch(() => null)
        if (!alive || typedRef.current) return
        const filled = {
          name: (profile && profile.full_name) || accountName(user) || '',
          phone: (profile && profile.phone) || accountPhone(user) || '',
        }
        if (!filled.name && !filled.phone) return
        setAccountFill(filled)
        setFillKey((key) => key + 1)
      } catch (err) {
        /* filling is a convenience: the form still works without it */
      }
    })()
    return () => {
      alive = false
    }
  }, [])

  /* a service picked in the services section lands here */
  useEffect(() => {
    const onPick = (e) => setServiceId(e.detail)
    window.addEventListener('medcare:book-service', onPick)
    return () => window.removeEventListener('medcare:book-service', onPick)
  }, [])

  /* shifts are long by nature, so the duration settles itself and the
     patient only picks the length of the shift */
  const isShifts = serviceId === SHIFTS_SERVICE_ID

  useEffect(() => {
    if (serviceId !== SHIFTS_SERVICE_ID) setShift('')
  }, [serviceId, t])

  /* a refresh wipes the form, so the browser asks first when the form is dirty.
     leaving on a link or sending the request is not a refresh, so it stays quiet */
  useEffect(() => {
    const onBeforeUnload = (e) => {
      if (!dirtyRef.current || leavingRef.current) return
      e.preventDefault()
      e.returnValue = ''
      return ''
    }

    const onClick = (e) => {
      const target = e.target
      if (target instanceof Element && target.closest('a[href]')) {
        leavingRef.current = true
      }
    }

    window.addEventListener('beforeunload', onBeforeUnload)
    document.addEventListener('click', onClick, true)

    return () => {
      window.removeEventListener('beforeunload', onBeforeUnload)
      document.removeEventListener('click', onClick, true)
    }
  }, [])

  /* الأسعار بقت من إعدادات الموقع، والكود ده احتياطي لو القاعدة ما ردّتش */
  useEffect(() => {
    let alive = true
    publicServicePrices().then((rows) => {
      if (alive) setPriceRows(Array.isArray(rows) ? rows : [])
    })
    return () => {
      alive = false
    }
  }, [])

  /* رسائل التحقق بالعربي بدل رسائل المتصفح الإنجليزي */
  const formRef = useRef(null)

  useEffect(() => {
    const form = formRef.current
    if (!form || form.dataset.arValidity === 'on') return
    form.dataset.arValidity = 'on'
    const message = t('من فضلك اكمل الحقل ده')
    const onInvalid = (event) => {
      const field = event.target
      if (field && typeof field.setCustomValidity === 'function') field.setCustomValidity(message)
    }
    const onInput = (event) => {
      form.querySelectorAll('input,select,textarea').forEach((f) => f.setCustomValidity?.(''))
      const field = event.target
      if (field && typeof field.setCustomValidity === 'function') field.setCustomValidity('')
    }
    form.addEventListener('invalid', onInvalid, true)
    form.addEventListener('input', onInput, true)
    form.addEventListener('change', onInput, true)
  })

  /* الخدمة اللي جاية في اللينك: لو مش موجودة أو «قريبًا» بنتجاهلها والفورم بيفضل عادي */
  useEffect(() => {
    if (!urlPick.slug || !Array.isArray(services) || !services.length) return
    const found = services.find((item) => item.slug === urlPick.slug)
    if (!found || isSoonService(found)) return
    setServiceId((current) => (current === found.id ? current : found.id))
  }, [urlPick.slug, services])

  const serviceValue = serviceId ? String(serviceId) : ''

  /* أيام ومواعيد الحجز بتيجي من إعدادات الموقع، والقواعد دي بتتنفذ هنا
     للتوضيح وفي قاعدة البيانات للحسم */
  const bookingRules = siteConfig.booking
  const openDays = workDaysOf(siteConfig)
  const dayNames = lang === 'ar' ? DAY_NAMES_AR : DAY_NAMES_EN
  const openDaysText =
    openDays.length === 7
      ? t('كل أيام الأسبوع')
      : openDays.map((d) => dayNames[d]).join('، ')
  const minBookingDate = todayISO()
  const maxBookingDate = addDays(minBookingDate, bookingRules.horizon_days)

  async function applyPromo() {
    const code = promo.trim()
    if (!code || promoBusy) return
    setPromoBusy(true)
    const result = await checkDiscountCode(code, totalNow || 0)
    setPromoInfo(result)
    setPromoBusy(false)

    if (result && result.ok) {
      toast.success(
        t('تم تطبيق الخصم'),
        `${t('الخصم')} ${result.discount} ${t('ج.م')}`,
      )
    } else {
      const reason = String((result && result.reason) || '')
      toast.error(
        t('الكود مش صالح'),
        reason === 'expired'
          ? t('الكود ده انتهت صلاحيته.')
          : reason === 'used-up'
            ? t('الكود ده وصل لأقصى عدد استخدامات.')
            : t('اتأكد من الكود وجرب تاني.'),
      )
    }
  }

  async function onDateChange(value) {
    setDateValue(value)
    setDayInfo(null)
    if (!value) return

    const problem = scheduleProblem(siteConfig, value, '', lang === 'ar')
    if (problem) {
      toast.error(t('الموعد مش متاح'), problem)
      return
    }

    const info = await bookingDayInfo(value)
    setDayInfo(info)
    if (info && info.ok === false && info.reason === 'full') {
      toast.error(
        t('اليوم ده كامل'),
        t('اختار يوم تاني، أو كلمنا على واتساب ونشوف بديل.'),
      )
    }
  }

  const pickedService = services.find((s) => s.id === serviceId) || null
  const isShiftService = serviceId === SHIFTS_SERVICE_ID

  /* مصدر السعر الوحيد: جدول الأسعار في الإدارة (service_prices) للخدمة المختارة.
     مفيش أي سعر مكتوب في الكود، وكل مدة ليها سعرها. */
  const DURATION_ORDER = ['زيارة', '8 ساعات', '12 ساعة', '24 ساعة', 'شهر كامل']
  const servicePriceRows = (() => {
    if (!pickedService) return []
    return priceRows
      .filter((row) => row.service === pickedService.title && Number(row.price) > 0)
      .map((row) => ({ duration: String(row.duration), price: Number(row.price) }))
      .sort((a, b) => {
        const ia = DURATION_ORDER.indexOf(a.duration)
        const ib = DURATION_ORDER.indexOf(b.duration)
        return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib) || a.price - b.price
      })
  })()
  const priceRowKey = servicePriceRows.map((row) => row.duration).join('|')
  const activePriceRow =
    servicePriceRows.find((row) => row.duration === duration) || servicePriceRows[0] || null
  const priceNow = activePriceRow ? activePriceRow.price : null
  const visibleDurations = durationOptions
  const visibleShifts = shiftOptions

  /* أول مدة مسعّرة هي الافتراضية، وأي اختيار مش مسعّر بيتشال */
  useEffect(() => {
    if (!servicePriceRows.length) return

    /* المدة اللي جاية في اللينك بتتاخد مرة واحدة وبس، وبس لو من مدد الخدمة دي */
    if (!urlPick.used && urlPick.duration) {
      urlPick.used = true
      const wanted = servicePriceRows.find((row) => row.duration === urlPick.duration)
      if (wanted) {
        setDuration(wanted.duration)
        setShift('')
        return
      }
    }

    if (!servicePriceRows.some((row) => row.duration === duration)) {
      setDuration(servicePriceRows[0].duration)
    }
    setShift('')
  }, [serviceId, priceRowKey])

  /* رسوم الطلب الطارئ: النسبة من إعدادات الإدارة (urgent_fee_pct) */
  const urgentPct = Number(siteConfig?.urgent_fee_pct ?? 50) || 0
  const urgentFee =
    urgency === 'urgent' && priceNow ? Math.round((priceNow * urgentPct) / 100) : 0
  const totalNow = priceNow ? priceNow + urgentFee : null

  async function handleBooking(e) {
    e.preventDefault()

    if (loading) return

    if (!agreed) {
      toast.error(
        t('حقوق وواجبات المريض'),
        t('لازم تأكد إنك قرأت حقوق وواجبات المريض قبل ما تبعت الطلب.')
      )
      return
    }

    /* the request is on its way out, so no leave prompt on the way to WhatsApp */
    leavingRef.current = true

    const form = e.currentTarget
    const data = new FormData(form)

    const name = data.get('name')
    const phone = data.get('phone')
    const patientAge = String(data.get('patient_age') || '').trim()
    const service = pickedService
      ? t(pickedService.title)
      : String(data.get('service') || '')
    /* القاعدة بتطابق السعر باسم الخدمة العربي، فالاسم اللي بيتبعت ليها عربي
       مهما كانت لغة الزائر */
    const serviceKey = pickedService ? pickedService.title : service
    const durationValue = data.get('duration')
    const nurseChoice = data.get('nurse')
    const addressValue = data.get('address')
    const lat = data.get('lat')
    const lng = data.get('lng')
    const date = data.get('date')
    const time = data.get('time')
    const notesValue = data.get('notes')
    const shiftValue = data.get('shift')
    const urgencyValue = data.get('urgency')

    setLoading(true)

    const L = {
      ar: {
        head: 'طلب حجز خدمة تمريض منزلي',
        name: 'الاسم',
        phone: 'رقم الهاتف',
        age: 'عمر المريض',
        years: 'سنة',
        service: 'الخدمة المطلوبة',
        type: 'نوع الطلب',
        urgent: 'طارئة',
        scheduled: 'موعد مسبق',
        duration: 'مدة الخدمة',
        shift: 'مدة الشيفت',
        nurse: 'نوع الممرض المطلوب',
        address: 'العنوان',
        map: 'الموقع على الخريطة',
        date: 'التاريخ',
        time: 'الوقت',
        notes: 'تفاصيل إضافية',
        pay: 'طريقة الدفع',
        code: 'كود الطلب',
        track: 'متابعة الطلب',
      },
      en: {
        head: 'Home nursing booking request',
        name: 'Name',
        phone: 'Phone',
        age: 'Patient age',
        years: 'years',
        service: 'Service',
        type: 'Request type',
        urgent: 'Urgent',
        scheduled: 'Scheduled appointment',
        duration: 'Duration',
        shift: 'Shift length',
        nurse: 'Nurse type',
        address: 'Address',
        map: 'Location on map',
        date: 'Date',
        time: 'Time',
        notes: 'Extra details',
        pay: 'Payment method',
        code: 'Request code',
        track: 'Track request',
      },
    }[lang === 'ar' ? 'ar' : 'en']

    /* the shift length is its own line in the message, so the saved booking
       keeps it in the notes instead of losing it */
    const savedNotes = [
      `${t('طريقة الدفع')}: ${payLabel}`,
      shiftValue ? `${t('مدة الشيفت')}: ${shiftValue}` : '',
      notesValue || '',
    ]
      .filter(Boolean)
      .join('\n')

    const shiftLine = shiftValue ? `${L.shift}: ${shiftValue}\n` : ''
    const docsLine = docs.length
      ? `${lang === 'ar' ? 'مرفقات' : 'Attachments'}: ${docs.length}\n`
      : ''

    const message = `${L.head}
------------------------

${L.name}: ${name}
${L.phone}: ${phone}
${L.age}: ${patientAge} ${L.years}
${L.service}: ${service}
${L.type}: ${urgencyValue === 'scheduled' ? L.scheduled : L.urgent}
${L.duration}: ${durationValue}
${L.pay}: ${payLabel}
${shiftLine}${docsLine}${L.nurse}: ${nurseChoice}
${L.address}: ${addressValue}
${lat && lng ? `${L.map}: https://maps.google.com/?q=${lat},${lng}\n` : ''}${urgencyValue === 'scheduled' ? `${L.date}: ${date}
${L.time}: ${time}` : ''}

${L.notes}:
${notesValue || t('لا توجد تفاصيل إضافية')}
`

    let savedCode = null

    try {
      savedCode = await createBooking({
        name,
        phone,
        service: serviceKey,
        requestType: urgencyValue,
        duration: durationValue,
        nurse: nurseChoice,
        address: addressValue,
        lat: lat ? Number(lat) : null,
        lng: lng ? Number(lng) : null,
        date: urgencyValue === 'scheduled' ? date : null,
        time: urgencyValue === 'scheduled' ? time : null,
        notes: savedNotes,
        documents: docs,
        discountCode: promoInfo && promoInfo.ok ? promo.trim() : null,
      })
      /* the age lives in its own column, so it is written once the booking
         exists; an older database without the column simply ignores it */
      if (savedCode) await setBookingAge(savedCode, patientAge)
      if (savedCode) await setBookingGender(savedCode, gender)
      if (savedCode && wantedMember) {
        await setBookingRequestedNurse(savedCode, wantedMember.id, wantedMember.name)
      }
    } catch (err) {
      /* a booking the site rules reject is not sent on to WhatsApp: the person
         picks another slot instead */
      const rule = bookingErrorText(err, lang === 'ar')
      if (rule) {
        setLoading(false)
        toast.error(t('الموعد مش متاح'), rule)
        return
      }

      /* any other failure still goes to WhatsApp */
      savedCode = null
    }

    const fullMessage = savedCode
      ? `${message}\n${L.code}: ${savedCode}\n${L.track}: ${trackUrl(savedCode)}\n`
      : message

    const whatsappURL =
  `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(fullMessage)}`

    setLoading(false)
    setCopied(false)
    setResult({ code: savedCode, whatsappURL, name })
    saveLastRequest(savedCode, name)

    if (savedCode) {
      toast.success(
        lang === 'ar' ? 'تم استلام طلبك' : 'Request received',
        lang === 'ar'
          ? 'احتفظ بالكود ده لمتابعة حالة الطلب'
          : 'Keep this code to follow your request'
      )
    } else {
      toast.info(
        lang === 'ar' ? 'بنفتح واتساب' : 'Opening WhatsApp',
        lang === 'ar'
          ? 'ابعت الرسالة هناك وطلبك يوصلنا على طول'
          : 'Send the message there and your request reaches us right away'
      )
      window.location.href = whatsappURL
    }
  }

  /* notifications for this request switch themselves on: once the code is on
     screen the device is subscribed quietly and the row is keyed to the code.
     If the person has notifications switched off for this site, all that is
     left is one quiet line saying so. */
  useEffect(() => {
    if (!result || !result.code) return
    if (!pushSupported()) return
    let alive = true

    const run = async () => {
      try {
        await enablePatientPush(result.code)
        if (alive) setPushState('on')
      } catch (e) {
        const denied = String((e && e.message) || '') === 'permission-denied'
        if (alive && denied) setPushState('denied')
      }
    }

    run()
    return () => {
      alive = false
    }
  }, [result])

  /* after the request is saved, bring the code card into view so it is the
     first thing the patient sees, instead of leaving them at the form */
  useEffect(() => {
    if (!result || !successRef.current) return
    successRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [result])

  return (
    <section
      className={'booking section' + (payStep ? ' is-checkout' : '')}
      id="booking"
    >

      <div className="section-title">
        <span>{t('احجز الآن')}</span>

        <h2>{t('اطلب خدمتك التمريضية')}</h2>

        <p>{t('املأ بياناتك وسنتواصل معك لتأكيد تفاصيل الخدمة')}</p>
      </div>

      <div className="booking-container">

        <div className="booking-info">

          <img
            className="booking-info-logo"
            src={logo}
            alt="Medcare Home Healthcare"
          />

          <h3>{t('نحن هنا لمساعدتك')}</h3>

          <p>{t('احصل على الرعاية التمريضية التي تحتاجها داخل منزلك. أرسل طلبك وسنتواصل معك لمناقشة التفاصيل وتأكيد الموعد.')}</p>

          <div className="booking-info-item">
            <span>✓</span>{t('سهولة طلب الخدمة')}</div>

          <div className="booking-info-item">
            <span>✓</span>{t('تحديد الموعد المناسب')}</div>

          <div className="booking-info-item">
            <span>✓</span>{t('تأكيد تفاصيل الطلب')}</div>

          <ol className="booking-info-steps">
            <li><b>1</b><span>{t('تبعت الطلب، وبيوصلك كود الطلب على طول.')}</span></li>
            <li><b>2</b><span>{t('بنكلمك على واتساب لتأكيد الموعد والسعر النهائي.')}</span></li>
            <li><b>3</b><span>{t('الممرض يوصلك في الميعاد، وتقدر تتابع الطلب في أي وقت بالكود.')}</span></li>
          </ol>

          <a
            className="booking-info-wa"
            href={waHref(siteConfig, t('مرحبًا، محتاج مساعدة في حجز خدمة تمريض منزلي.'))}
            target="_blank"
            rel="noreferrer"
          >
            {t('محتاج مساعدة؟ كلمنا على واتساب')}
          </a>

          <p className="booking-info-note">
            {t('السعر بيتأكد معاك قبل الزيارة، ومفيش أي مبلغ بيتخصم من غير موافقتك.')}
          </p>

        </div>

        {result ? (
          <div className="booking-form booking-success" ref={successRef}>
            <div className="success-mark" aria-hidden="true">✓</div>

            <h3>{t('تم استلام طلبك')}</h3>
            <p>{t('احتفظ بالكود ده، وتقدر تتابع بيه حالة الطلب في أي وقت.')}</p>

            {result.code ? (
              <>
                <button
                  type="button"
                  className="success-code"
                  dir="ltr"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(result.code)
                      setCopied(true)
                    } catch (e) {
                      /* clipboard blocked, the code is on screen anyway */
                    }
                  }}
                >
                  {result.code}
                  <span>{copied ? t('تم النسخ') : t('انسخ الكود')}</span>
                </button>

                <a className="success-track" href={`/track?code=${result.code}`}>
                  {t('تابع حالة الطلب')} ←
                </a>

                {pushSupported() && pushState === 'denied' && (
                  <p className="success-notify-off">
                    {t('الإشعارات مقفولة من إعدادات المتصفح. تقدر تتابع الطلب بالكود في أي وقت.')}
                  </p>
                )}

                {pushState === 'on' && (
                  <p className="success-notify-on">
                    {t('هنبلغك على الجهاز ده أول ما حالة الطلب تتغير.')}
                  </p>
                )}

                <a
                  className="main-button success-whatsapp"
                  href={result.whatsappURL}
                  target="_blank"
                  rel="noreferrer"
                >
                  {t('ابعت التفاصيل على واتساب')}
                </a>
              </>
            ) : (
              <a
                className="main-button success-whatsapp"
                href={result.whatsappURL}
                target="_blank"
                rel="noreferrer"
              >
                {t('كمّل الطلب على واتساب')}
              </a>
            )}

            <button
              type="button"
              className="success-again"
              onClick={() => {
                setAgreed(false)
                setResult(null)
              }}
            >
              {t('طلب جديد')}
            </button>
          </div>
        ) : (
        <form
          ref={formRef}
          className="booking-form"
          onSubmit={handleBooking}
          autoComplete="off"
          onChange={() => {
            dirtyRef.current = true
            typedRef.current = true
          }}
        >
          {wantedMember ? (
            <div className="booking-member-note">
              <span className="booking-member-avatar" aria-hidden="true">
                {String(wantedMember.name || '').trim().charAt(0)}
              </span>
              <span>
                {t('الطلب مع')} <strong>{wantedMember.name}</strong>
                {wantedMember.job_title ? ` · ${wantedMember.job_title}` : ''}
                <small>{t('الفريق النهائي بيتأكد حسب التوفر، ولو مش متاح بنقترح بديل مناسب.')}</small>
              </span>
            </div>
          ) : null}

        <div className={payStep ? 'booking-step is-hidden' : 'booking-step'}>

          <h3>{t('بيانات الحجز')}</h3>

          <div className="booking-field">
            <label htmlFor="booking-name">{t('الاسم بالكامل')}</label>

            <input
              key={`booking-name-${fillKey}`}
              id="booking-name"
              type="text"
              name="name"
              defaultValue={accountFill ? accountFill.name : ''}
              placeholder={t('اكتب اسمك بالكامل')}
              required
            />
          </div>

          <div className="booking-field">
            <label htmlFor="booking-phone">{t('رقم الهاتف')}</label>

            <input
              key={`booking-phone-${fillKey}`}
              id="booking-phone"
              type="tel"
              name="phone"
              defaultValue={accountFill ? accountFill.phone : ''}
              placeholder="01xxxxxxxxx"
              pattern="01[0125][0-9]{8}"
              title={t('اكتب رقم هاتف مصري صحيح مكون من 11 رقمًا')}
              required
            />
          </div>

          <div className="booking-field">
            <label htmlFor="booking-age">{t('عمر المريض')}</label>

            <input
              id="booking-age"
              type="number"
              name="patient_age"
              inputMode="numeric"
              min="0"
              max="120"
              step="1"
              placeholder={t('مثال: 45')}
              required
            />
          </div>

          <div className="booking-field">
            <span className="booking-field-label" id="booking-gender-label">{t('النوع')}</span>

            <div className="nurse-choice duration-choice" role="radiogroup" aria-labelledby="booking-gender-label">
              {[{ value: 'male', label: t('ذكر') }, { value: 'female', label: t('أنثى') }].map((option) => (
                <label key={option.value} className={gender === option.value ? 'nurse-option selected' : 'nurse-option'}>
                  <input
                    type="radio"
                    name="patient_gender"
                    value={option.value}
                    checked={gender === option.value}
                    onChange={() => setGender(option.value)}
                  />
                  <span className="nurse-option-text">{option.label}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="booking-field">
            <label htmlFor="booking-service">{t('الخدمة المطلوبة')}</label>

            <Select
              value={serviceValue}
              ariaLabel={t('الخدمة المطلوبة')}
              placeholder={t('اختر الخدمة المطلوبة')}
              onChange={(next) => setServiceId(Number(next) || null)}
            >
              <option value="" disabled>{t('اختر الخدمة المطلوبة')}</option>

              {services.filter((service) => !isSoonService(service)).map((service) => (
                <option key={service.id} value={String(service.id)}>
                  {lang === 'ar' ? t(service.title) : service.titleEn || t(service.title)}
                </option>
              ))}

            </Select>
          </div>

          {(servicePriceRows.length > 0 || visibleDurations.length > 0) && (
          <div className="booking-field">
            <span
              className="booking-field-label"
              id="booking-duration-label"
            >{servicePriceRows.length > 0 ? t('مدة الخدمة والسعر') : t('مدة الخدمة')}</span>

            <div
              className="nurse-choice duration-choice"
              role="radiogroup"
              aria-labelledby="booking-duration-label"
            >
              {(servicePriceRows.length > 0
                ? servicePriceRows.map((row) => ({
                    value: row.duration,
                    label: t(row.duration),
                  }))
                : visibleDurations
              ).map((option) => (
                <label
                  key={option.value}
                  className={
                    duration === option.value
                      ? 'nurse-option selected'
                      : 'nurse-option'
                  }
                >
                  <input
                    type="radio"
                    name="duration"
                    value={option.value}
                    checked={duration === option.value}
                    onChange={() => setDuration(option.value)}
                    required
                  />

                  <span className="nurse-option-text">
                    {option.label}
                    {option.desc ? (
                      <small className="nurse-option-desc">{option.desc}</small>
                    ) : null}
                  </span>
                </label>
              ))}
            </div>
          </div>
          )}

          {isShifts && servicePriceRows.length === 0 ? (
            <div className="booking-field">
              <span
                className="booking-field-label"
                id="booking-shift-label"
              >{t('مدة الشيفت')}</span>

              <div
                className="nurse-choice duration-choice"
                role="radiogroup"
                aria-labelledby="booking-shift-label"
              >
                {visibleShifts.map((option) => (
                  <label
                    key={option.value}
                    className={
                      shift === option.value
                        ? 'nurse-option selected'
                        : 'nurse-option'
                    }
                  >
                    <input
                      type="radio"
                      name="shift"
                      value={option.value}
                      checked={shift === option.value}
                      onChange={() => setShift(option.value)}
                      required
                    />

                    <span className="nurse-option-text">{option.label}</span>
                  </label>
                ))}
              </div>
            </div>
          ) : null}

          <div className="booking-field">
            <span
              className="booking-field-label"
              id="booking-nurse-label"
            >{t('نوع الممرض المطلوب')}</span>

            <div
              className="nurse-choice"
              role="radiogroup"
              aria-labelledby="booking-nurse-label"
            >
              {nurseOptions.map((option) => (
                <label
                  key={option.value}
                  className={
                    nurse === option.value
                      ? 'nurse-option selected'
                      : 'nurse-option'
                  }
                >
                  <input
                    type="radio"
                    name="nurse"
                    value={option.value}
                    checked={nurse === option.value}
                    onChange={() => setNurse(option.value)}
                    required
                  />

                  <span className="nurse-option-text">
                    {option.label}
                    {option.desc ? (
                      <small className="nurse-option-desc">{option.desc}</small>
                    ) : null}
                  </span>
                </label>
              ))}
            </div>
          </div>

          <div className="booking-field">
            <label htmlFor="booking-address">{t('عنوان المريض')}</label>

            <input
              id="booking-address"
              type="text"
              name="address"
              placeholder={t('المحافظة - المنطقة - العنوان بالتفصيل')}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              required={!position}
            />
          </div>


          <div className="booking-field">
            <span className="booking-field-label">{t('موقعك على الخريطة (اختياري، وبيسهّل على الممرض يوصلك)')}</span>

            <LocationPicker
              position={position}
              address={address}
              onPick={(picked) => {
                dirtyRef.current = true
                setPosition(picked)
              }}
              onAddress={(text) => {
                dirtyRef.current = true
                setAddress(text)
              }}
            />
          </div>

          <div className="booking-field">
            <span
              className="booking-field-label"
              id="booking-urgency-label"
            >{t('نوع الخدمة')}</span>

            <div
              className="urgency-choice"
              role="radiogroup"
              aria-labelledby="booking-urgency-label"
            >
              {[
                {
                  value: 'urgent',
                  label: t('طارئ الآن'),
                  hint: t('محتاج الخدمة دلوقتي'),
                },
                {
                  value: 'scheduled',
                  label: t('موعد مسبق'),
                  hint: t('اختار ميعاد يناسبك'),
                },
              ].map((option) => (
                <label
                  key={option.value}
                  className={
                    urgency === option.value
                      ? 'urgency-option selected'
                      : 'urgency-option'
                  }
                >
                  <span className="urgency-text">
                    <strong>{option.label}</strong>
                    <small>{option.hint}</small>
                  </span>

                  <input
                    type="radio"
                    name="urgency"
                    value={option.value}
                    checked={urgency === option.value}
                    onChange={() => setUrgency(option.value)}
                    required
                  />
                </label>
              ))}
            </div>

            {urgency === 'urgent' && (
              <div className="urgency-alert" role="alert">
                <svg
                  viewBox="0 0 24 24"
                  width="20"
                  height="20"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  aria-hidden="true"
                >
                  <path d="M12 3.5 2.8 20h18.4z" />
                  <path d="M12 9.5v4.5M12 17.2v.2" />
                </svg>

                <span>{t('الخدمة ليست بديلًا عن الإسعاف. لو الحالة خطر على الحياة، اتصل بالإسعاف فورًا.')}</span>
              </div>
            )}
          </div>

          {urgency === 'scheduled' && (
            <div className="booking-schedule">

              <div className="booking-field">
                <label htmlFor="booking-date">{t('التاريخ')}</label>

                <input
                  id="booking-date"
                  type="date"
                  name="date"
                  min={minBookingDate}
                  max={maxBookingDate}
                  value={dateValue}
                  onChange={(e) => onDateChange(e.target.value)}
                  required
                />
              </div>

              <div className="booking-field">
                <label htmlFor="booking-time">{t('الوقت')}</label>

                <input
                  id="booking-time"
                  type="time"
                  name="time"
                  min={(dayInfo && dayInfo.open) || bookingRules.open}
                  max={(dayInfo && dayInfo.close) || bookingRules.close}
                  required
                />
              </div>

              <p
                className={
                  dayInfo && dayInfo.ok === false && dayInfo.reason === 'full'
                    ? 'booking-schedule-note is-full'
                    : 'booking-schedule-note'
                }
              >
                {t('بنستقبل الحجوزات')} {openDaysText} {t('من')}{' '}
                {(dayInfo && dayInfo.open) || bookingRules.open} {t('لـ')}{' '}
                {(dayInfo && dayInfo.close) || bookingRules.close}.
                {bookingRules.min_notice_hours > 0
                  ? ` ${t('وأقل مدة قبل الموعد')} ${bookingRules.min_notice_hours} ${t('ساعة.')}`
                  : ''}
                {dayInfo && dayInfo.ok === false && dayInfo.reason === 'full'
                  ? ` ${t('اليوم ده كامل — اختار يوم تاني.')}`
                  : dayInfo && dayInfo.remaining !== null && dayInfo.remaining !== undefined
                    ? ` ${t('فاضل')} ${dayInfo.remaining} ${t('أماكن في اليوم ده.')}`
                    : ''}
              </p>

            </div>
          )}

          <div className="booking-field">
            <span className="booking-field-label">{t('روشتة أو تحاليل')}</span>
            <DocUpload ar={lang === 'ar'} docs={docs} setDocs={setDocs} compact />
          </div>

          <div className="booking-field">
            <label htmlFor="booking-notes">{t('تفاصيل إضافية (اختياري)')}</label>

            <textarea
              id="booking-notes"
              name="notes"
              rows="4"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={t('اكتب أي تفاصيل إضافية عن الخدمة المطلوبة...')}
            />
          </div>

          <div className="booking-consent">
            <input
              id="booking-consent"
              type="checkbox"
              name="consent"
              checked={agreed}
              onChange={(e) => {
                dirtyRef.current = true
                setAgreed(e.target.checked)
              }}
              required
            />

            <label htmlFor="booking-consent">{t('أقر بأني قرأت')}</label>

            <a
              className="booking-consent-link"
              href="/rights"
              target="_blank"
              rel="noreferrer"
            >
              {t('حقوق وواجبات المريض')}
            </a>

            <label htmlFor="booking-consent">{t('وأفهم اللي فيها.')}</label>
          </div>

        </div>

          {!payStep && (
            <button
              type="button"
              className="main-button booking-submit"
              onClick={(event) => {
                const form = event.currentTarget.closest('form')
                if (!form || !form.reportValidity()) return
                const data = new FormData(form)

                if (String(data.get('urgency') || '') === 'scheduled') {
                  const problem = scheduleProblem(
                    siteConfig,
                    String(data.get('date') || ''),
                    String(data.get('time') || ''),
                    lang === 'ar',
                  )
                  if (problem) {
                    toast.error(t('الموعد مش متاح'), problem)
                    return
                  }
                }
                setDraft({
                  name: String(data.get('name') || ''),
                  phone: String(data.get('phone') || ''),
                  age: String(data.get('patient_age') || ''),
                  address: String(data.get('address') || ''),
                  date: String(data.get('date') || ''),
                  time: String(data.get('time') || ''),
                  nurse: String(data.get('nurse') || ''),
                  notes: String(data.get('notes') || ''),
                })
                setPayStep(true)
                window.scrollTo({ top: 0, behavior: 'smooth' })
              }}
            >
              {t('أرسل طلب الحجز')}

              <span> ← </span>
            </button>
          )}

          {payStep && (
            <div className="checkout">
              <div className="checkout-head">
                <h3>{t('إتمام الطلب')}</h3>
                <p>{t('راجع بياناتك واختار طريقة الدفع.')}</p>
              </div>

              <div className="booking-summary">
                <span className="booking-summary-head">{t('ملخص الطلب')}</span>

                {[
                  [t('الاسم'), draft?.name],
                  [t('الموبايل'), draft?.phone, 'ltr'],
                  draft?.age ? [t('العمر'), `${draft.age} ${t('سنة')}`] : null,
                  [t('العنوان'), draft?.address],
                  draft?.notes ? [t('ملاحظات'), draft.notes] : null,
                  docs.length ? [t('مرفقات'), String(docs.length)] : null,
                ]
                  .filter(Boolean)
                  .map(([key, value, dir]) => (
                    <div className="booking-summary-row" key={key}>
                      <span>{key}</span>
                      <strong className={dir === 'ltr' ? 'is-ltr' : undefined}>
                        {value || '—'}
                      </strong>
                    </div>
                  ))}

                {pickedService && (
                  <div className="booking-summary-row">
                    <span>{t('الخدمة')}</span>
                    <strong>{t(pickedService.title)}</strong>
                  </div>
                )}

                {(duration || (isShiftService && shift)) && (
                  <div className="booking-summary-row">
                    <span>{t('المدة')}</span>
                    <strong>
                      {[duration ? t(duration) : '', isShiftService && shift ? t(shift) : ''].filter(Boolean).join(' · ')}
                    </strong>
                  </div>
                )}

                <div className="booking-summary-row">
                  <span>{t('الممرض')}</span>
                  <strong>{draft?.nurse || '—'}</strong>
                </div>

                {urgency === 'scheduled' ? (
                  <>
                    <div className="booking-summary-row">
                      <span>{t('التاريخ')}</span>
                      <strong dir="ltr">{draft?.date || '—'}</strong>
                    </div>

                    {draft?.time && (
                      <div className="booking-summary-row">
                        <span>{t('الوقت')}</span>
                        <strong dir="ltr">{draft.time}</strong>
                      </div>
                    )}
                  </>
                ) : (
                  <div className="booking-summary-row">
                    <span>{t('الموعد')}</span>
                    <strong>{t('طارئ الآن')}</strong>
                  </div>
                )}

                <div className="booking-summary-total">
                  <span>{t('السعر')}</span>

                  {totalNow ? (
                    <span className="booking-summary-price">
                      <b>{totalNow}</b>
                      <small>{t('ج.م')}</small>
                    </span>
                  ) : (
                    <span className="booking-summary-price booking-summary-price--empty">
                      {t('السعر بيتحدد لما تختار الخدمة')}
                    </span>
                  )}
                </div>

                {urgentFee > 0 && priceNow && (
                  <p className="booking-summary-fee-line">
                    <span>
                      {priceNow} {t('ج.م')}
                    </span>
                    <span className="fee-plus">
                      + {`${urgentPct}%`} {t('رسوم طارئ')}
                    </span>
                    <span className="fee-eq">
                      = {totalNow} {t('ج.م')}
                    </span>
                  </p>
                )}

                <p className="booking-summary-note">
                  {t('المواصلات حسب المنطقة، والسعر النهائي بنأكده معاك قبل الزيارة.')}
                </p>
              </div>

                <div className="booking-promo">
                  <label htmlFor="booking-promo">{t('كود خصم (اختياري)')}</label>
                  <div className="booking-promo-row">
                    <input
                      id="booking-promo"
                      type="text"
                      dir="ltr"
                      value={promo}
                      placeholder="EID25"
                      onChange={(e) => {
                        setPromo(e.target.value.toUpperCase())
                        setPromoInfo(null)
                      }}
                    />
                    <button type="button" onClick={applyPromo} disabled={promoBusy || !promo.trim()}>
                      {promoBusy ? t('بنتأكد...') : t('تطبيق')}
                    </button>
                  </div>
                  {promoInfo && promoInfo.ok && (
                    <p className="booking-promo-ok">
                      {t('الخصم')} {promoInfo.discount} {t('ج.م')} · {t('الإجمالي بعد الخصم')} {promoInfo.total} {t('ج.م')}
                    </p>
                  )}
                  {promoInfo && !promoInfo.ok && (
                    <p className="booking-promo-bad">{t('الكود مش صالح')}</p>
                  )}
                </div>

                <div className="booking-pay">
                  <span className="booking-pay-head">{t('طريقة الدفع')}</span>

                  <div
                    className="nurse-choice pay-choice"
                    role="radiogroup"
                    aria-label={t('طريقة الدفع')}
                  >
                    {payOptions.map((option) => (
                      <label
                        key={option.value}
                        className={
                          (payMethod === option.value
                            ? 'nurse-option selected'
                            : 'nurse-option') + (option.soon ? ' is-soon' : '')
                        }
                      >
                        <input
                          type="radio"
                          name="pay"
                          value={option.value}
                          checked={payMethod === option.value}
                          disabled={option.soon}
                          onChange={() => {
                            if (!option.soon) setPayMethod(option.value)
                          }}
                        />

                        <span className="nurse-option-text">
                          {option.label}
                          {option.desc ? (
                            <small className="nurse-option-desc">{option.desc}</small>
                          ) : null}
                        </span>
                      </label>
                    ))}
                  </div>

                  <p className="booking-pay-note">
                    {t('الدفع بيتأكد معاك قبل الزيارة، ومفيش أي خصم من غير موافقتك.')}
                  </p>

                  <button
                    type="submit"
                    className="main-button booking-submit"
                    disabled={loading}
                  >
                    {loading ? t('جاري إرسال الطلب...') : t('إكمال الطلب')}

                    <span> ← </span>
                  </button>
                </div>

              <button
                type="button"
                className="checkout-back"
                onClick={() => {
                  setPayStep(false)
                  window.scrollTo({ top: 0, behavior: 'smooth' })
                }}
              >
                {t('رجوع للتعديل')}
              </button>
            </div>
          )}

          <p className="booking-note">{t('هيظهرلك كود الطلب تقدر تتابع بيه حالة الطلب، وبعدها بنبعتلك التفاصيل على واتساب.')}</p>

        </form>
        )}

      </div>

    </section>
  )
}

export default Booking
