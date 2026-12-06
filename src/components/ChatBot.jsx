import { useEffect, useRef, useState } from 'react'
import { services } from '../data/services'
import { useLang } from '../i18n'

const PHONE_NUMBER = '+201021323348'
const WHATSAPP_NUMBER = '201021323348'

const WA_LINK = (text) =>
  `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(text)}`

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

/* ---------- the knowledge base ---------- */
const serviceKeywords = {
  1: ['حقن', 'ابره', 'ابر', 'وريد', 'محلول وريدي', 'injection', 'iv'],
  2: ['ضغط', 'سكر', 'حراره', 'نبض', 'اكسجين', 'قياس', 'pressure', 'sugar', 'vital'],
  3: ['محاليل', 'كانيولا', 'كانيوله', 'سيروم', 'drip', 'cannula'],
  4: ['قسطره', 'قسطرة', 'انبوبه', 'انبوب', 'معدة', 'مثانه', 'catheter', 'tube'],
  5: ['غيار', 'جرح', 'جروح', 'تحاليل', 'تحليل', 'سحب', 'عينة', 'wound', 'dressing', 'blood test'],
  6: ['غرز', 'عمليه', 'عملية', 'ما بعد العمليه', 'فك الغرز', 'surgery', 'stitches'],
}

function serviceById(id) {
  return services.find((s) => s.id === id)
}

function buildReply(input, lang) {
  const q = normalize(input)
  const ar = lang === 'ar'

  const chips = (list) => list

  /* emergency comes first, before anything else */
  if (has(q, ['اسعاف', 'طوارئ', 'خطر على الحياه', 'حاله حرجه', 'غيبوبه', 'نزيف شديد', 'ambulance', 'emergency'])) {
    return {
      text: ar
        ? 'لو الحالة خطر على الحياة، اتصل بالإسعاف فورًا (123) قبل أي حاجة. خدمتنا للرعاية المنزلية مش بديل عن الإسعاف، وبعد ما تطمن على الحالة إحنا معاك.'
        : 'If the situation is life-threatening, call an ambulance first (123). Our service is home care, not an emergency service. Once the person is safe, we are here for you.',
      actions: [
        { label: ar ? 'اتصل بالإسعاف 123' : 'Call an ambulance 123', href: 'tel:123' },
      ],
    }
  }

  if (has(q, ['سلام', 'اهلا', 'هاي', 'هلا', 'مرحبا', 'ازيك', 'صباح', 'مساء', 'hello', 'hi ', 'hey'])) {
    return {
      text: ar
        ? 'أهلًا بيك في Medcare أنا المساعد الآلي، أقدر أجاوبك عن الخدمات وطريقة الحجز. تحب نبدأ بإيه؟'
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
      actions: [{ label: ar ? 'افتح صفحة الحجز' : 'Open the booking form', href: '#booking' }],
    }
  }

  /* a specific service */
  const matchedService = Object.entries(serviceKeywords).find(([, words]) => has(q, words))
  if (matchedService && has(q, ['سعر', 'كام', 'تكلفه', 'price', 'cost'])) {
    const svc = serviceById(Number(matchedService[0]))
    return {
      text: ar
        ? `الخدمة دي متاحة: ${svc.title}.\nالسعر بيتحدد حسب المدة (زيارة ساعة، ٦، ١٢، أو ٢٤ ساعة) والمنطقة، عشان كده مش منشور على الموقع. ابعتلنا على واتساب وهنقولك السعر بالظبط.`
        : `Yes, we cover: ${svc.title}.\nThe price depends on the duration (1-hour visit, 6, 12 or 24 hours) and the area, so it is not listed on the site. Message us on WhatsApp and we will give you the exact price.`,
      actions: [{ label: ar ? 'اسأل على واتساب' : 'Ask on WhatsApp', href: WA_LINK(ar ? 'مرحبًا، عايز أعرف سعر خدمة ' + svc.title : 'Hello, I would like the price for ' + svc.title) }],
    }
  }
  if (matchedService) {
    const svc = serviceById(Number(matchedService[0]))
    return {
      text: ar
        ? `أيوه، بنقدم ${svc.title}.\n${svc.desc}\nتحب تحجز الخدمة دي؟`
        : `Yes, we provide ${svc.title}.\n${svc.desc}\nWould you like to book it?`,
      actions: [
        { label: ar ? 'احجز الخدمة دي' : 'Book this service', href: '#booking' },
        { label: ar ? 'اسأل على واتساب' : 'Ask on WhatsApp', href: WA_LINK(ar ? 'مرحبًا، عايز أستفسر عن ' + svc.title : 'Hello, I would like to ask about ' + svc.title) },
      ],
    }
  }

  if (has(q, ['سعر', 'اسعار', 'كام', 'تكلفه', 'فلوس', 'price', 'cost', 'fees'])) {
    return {
      text: ar
        ? 'السعر بيتحدد حسب نوع الخدمة ومدة الزيارة (ساعة، ٦، ١٢، أو ٢٤ ساعة) والمنطقة، عشان كده مش منشور على الموقع. كلّمنا على واتساب وهنقولك السعر بالظبط من غير التزام.'
        : 'The price depends on the service, the visit duration (1, 6, 12 or 24 hours) and the area, so it is not listed on the site. Message us on WhatsApp and we will give you an exact price with no obligation.',
      actions: [
        { label: ar ? 'اسأل على واتساب' : 'Ask on WhatsApp', href: WA_LINK(ar ? 'مرحبًا، عايز أعرف الأسعار' : 'Hello, I would like to know the prices') },
        { label: ar ? 'الخدمات' : 'Services', href: '#services' },
      ],
    }
  }

  if (has(q, ['احجز', 'حجز', 'اطلب', 'طلب خدمه', 'book', 'booking', 'request'])) {
    return {
      text: ar
        ? 'الحجز بسيط: تفتح صفحة الحجز، تكتب اسمك ورقمك، تختار الخدمة والمدة (ساعة، ٦، ١٢، ٢٤)، وتحدد إذا كانت طارئة أو بموعد، وتحط عنوانك. بعدها بيتبعت الطلب على واتساب وبنكلمك لتأكيد الموعد.'
        : 'Booking is simple: open the booking form, add your name and phone, choose the service and duration (1, 6, 12 or 24 hours), pick urgent or scheduled, and add your address. The request goes to WhatsApp and we call you to confirm the appointment.',
      actions: [
        { label: ar ? 'افتح صفحة الحجز' : 'Open the booking form', href: '#booking' },
        { label: ar ? 'احجز على واتساب' : 'Book on WhatsApp', href: WA_LINK(ar ? 'مرحبًا، عايز أحجز خدمة تمريض منزلي' : 'Hello, I would like to book a home nursing service') },
      ],
    }
  }

  if (has(q, ['خدمات', 'بتقدموا', 'ايه عندكم', 'الخدمه', 'services', 'offer'])) {
    return {
      text:
        (ar ? 'دي الخدمات اللي بنقدمها في البيت:\n' : 'These are the services we provide at home:\n') +
        services.map((s, i) => `${i + 1}. ${s.title}`).join('\n') +
        (ar ? '\nتحب تعرف تفاصيل خدمة معينة؟' : '\nWant details on any of them?'),
      actions: [
        { label: ar ? 'احجز الآن' : 'Book now', href: '#booking' },
        { label: ar ? 'كل الخدمات' : 'All services', href: '#services' },
      ],
    }
  }

  if (has(q, ['مده', 'كام ساعه', 'ساعات', 'duration', 'hours'])) {
    return {
      text: ar
        ? 'المدد المتاحة: زيارة ساعة واحدة، ٦ ساعات، ١٢ ساعة، أو ٢٤ ساعة. تختارها في صفحة الحجز حسب احتياج الحالة.'
        : 'Available durations: a 1-hour visit, 6 hours, 12 hours, or 24 hours. You pick it in the booking form based on what the case needs.',
      actions: [{ label: ar ? 'افتح صفحة الحجز' : 'Open the booking form', href: '#booking' }],
    }
  }

  if (has(q, ['ممرضه', 'ممرض', 'ست', 'راجل', 'nurse', 'male', 'female'])) {
    return {
      text: ar
        ? 'ينفع تختار ممرض أو ممرضة، أو تسيبها "أي ممرض/ممرضة حسب التفرغ" وده أسرع في تلبية الطلب. الاختيار موجود في صفحة الحجز.'
        : 'You can choose a male or female nurse, or leave it as "any nurse, subject to availability" which is the fastest to arrange. The choice is in the booking form.',
      actions: [{ label: ar ? 'افتح صفحة الحجز' : 'Open the booking form', href: '#booking' }],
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
        ? 'الموقع بيستقبل طلبات في أي وقت، وفريقنا بيكلمك لتأكيد الميعاد. لو الحالة مستعجلة اختار "طارئ الآن" في صفحة الحجز، ولو خطر على الحياة اتصل بالإسعاف أولًا.'
        : 'The site takes requests at any time and our team calls you to confirm the appointment. If it is urgent, choose "urgent now" in the booking form. If it is life-threatening, call an ambulance first.',
      actions: [{ label: ar ? 'احجز الآن' : 'Book now', href: '#booking' }],
    }
  }

  if (has(q, ['تواصل', 'رقم', 'تليفون', 'واتساب', 'ايميل', 'contact', 'phone', 'whatsapp', 'email'])) {
    return {
      text: ar
        ? 'تقدر تكلمنا على 01021323348، أو تبعت واتساب على نفس الرقم، أو تراسلنا على Mseh214@gmail.com.'
        : 'You can call us on 01021323348, send WhatsApp to the same number, or email Mseh214@gmail.com.',
      actions: [
        { label: ar ? 'اتصل الآن' : 'Call now', href: `tel:${PHONE_NUMBER}` },
        { label: ar ? 'واتساب' : 'WhatsApp', href: WA_LINK(ar ? 'مرحبًا، عايز أستفسر عن خدمة' : 'Hello, I would like to ask about a service') },
      ],
    }
  }

  if (has(q, ['الغاء', 'تعديل', 'اغير الموعد', 'cancel', 'change'])) {
    return {
      text: ar
        ? 'لتعديل أو إلغاء طلب، كلّمنا على واتساب بنفس رقم الطلب وهنظبطه معاك في أسرع وقت.'
        : 'To change or cancel a request, message us on WhatsApp with the same number and we will sort it out quickly.',
      actions: [{ label: ar ? 'واتساب' : 'WhatsApp', href: WA_LINK(ar ? 'مرحبًا، عايز أعدل طلب حجز' : 'Hello, I would like to change a booking') }],
    }
  }

  if (has(q, ['مين انتوا', 'من نحن', 'عن الشركه', 'medcare', 'about', 'who are you'])) {
    return {
      text: ar
        ? 'Medcare منصة للتمريض المنزلي: بنوصلك ممرض أو ممرضة للبيت للعلاجات والحقن والقياسات والغيار ومتابعة ما بعد العمليات، بهدف إن المريض ياخد رعايته في مكانه من غير تنقل.'
        : 'Medcare is a home nursing platform. We bring a nurse to your home for treatments, injections, vitals, dressings and post-surgery follow-up, so the patient gets care without travelling.',
      actions: [{ label: ar ? 'من نحن' : 'About us', href: '#about' }],
    }
  }

  /* nothing matched */
  return {
    text: ar
      ? 'مش متأكد إني فهمت السؤال ده صح. أقدر أساعدك في الخدمات، طريقة الحجز، المدة، أو التواصل. ولو السؤال تفصيلي، واتساب أسرع حل وهنرد عليك بنفسنا.'
      : 'I am not sure I got that one. I can help with our services, how to book, durations, or contact details. For anything detailed, WhatsApp is fastest and a person will reply.',
    chips: ar
      ? ['الخدمات', 'إزاي أحجز؟', 'الأسعار', 'التواصل']
      : ['Services', 'How do I book?', 'Prices', 'Contact'],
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

function ChatBot() {
  const { lang } = useLang()
  const ar = lang === 'ar'

  const [open, setOpen] = useState(false)
  const [input, setInput] = useState('')
  const [typing, setTyping] = useState(false)
  const [messages, setMessages] = useState([])
  const bodyRef = useRef(null)
  const greeted = useRef(false)

  const welcome = ar
    ? 'أهلًا بيك في Medcare أنا المساعد الآلي. اسألني عن الخدمات أو طريقة الحجز، ولو محتاج تفاصيل أكتر أحوّلك على واتساب.'
    : 'Welcome to Medcare I am the automated assistant. Ask me about our services or how to book, and I will point you to WhatsApp if you need more detail.'

  const welcomeChips = ar
    ? ['الخدمات', 'إزاي أحجز؟', 'الأسعار', 'التواصل']
    : ['Services', 'How do I book?', 'Prices', 'Contact']

  useEffect(() => {
    if (open && !greeted.current) {
      greeted.current = true
      setMessages([{ from: 'bot', text: welcome, chips: welcomeChips }])
    }
  }, [open])

  useEffect(() => {
    if (bodyRef.current) bodyRef.current.scrollTop = bodyRef.current.scrollHeight
  }, [messages, typing])

  function ask(question) {
    const text = (question || '').trim()
    if (!text) return
    setInput('')
    setMessages((prev) => [...prev, { from: 'user', text }])
    setTyping(true)
    const reply = buildReply(text, lang)
    window.setTimeout(() => {
      setTyping(false)
      setMessages((prev) => [...prev, { from: 'bot', ...reply }])
    }, 450)
  }

  return (
    <>
      <button
        type="button"
        className={open ? 'chat-launcher open' : 'chat-launcher'}
        onClick={() => setOpen(!open)}
        aria-label={open ? (ar ? 'إغلاق المساعد' : 'Close the assistant') : (ar ? 'افتح المساعد' : 'Open the assistant')}
        aria-expanded={open}
      >
        {open ? <span className="chat-launcher-x">✕</span> : <ChatIcon />}
        {!open && <span className="chat-launcher-label">{ar ? 'مساعد' : 'Help'}</span>}
      </button>

      {open && (
        <div className="chat-panel" role="dialog" aria-label={ar ? 'مساعد Medcare' : 'Medcare assistant'}>
          <div className="chat-head">
            <div className="chat-head-avatar" aria-hidden="true">
              <ChatIcon />
            </div>
            <div className="chat-head-text">
              <strong>{ar ? 'مساعد Medcare' : 'Medcare assistant'}</strong>
              <span>{ar ? 'ردود فورية على أسئلتك' : 'Instant answers to your questions'}</span>
            </div>
          </div>

          <div className="chat-body" ref={bodyRef}>
            {messages.map((m, i) => (
              <div key={i} className={m.from === 'user' ? 'chat-row user' : 'chat-row bot'}>
                <div className="chat-bubble">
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
                      <button key={j} type="button" className="chat-chip" onClick={() => ask(c)}>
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
