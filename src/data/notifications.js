// إشعارات الموقع. كل إشعار ليه id ثابت، وحالة "مقروء" بتتحفظ في المتصفح.
// لو عايز تضيف إشعار جديد: زوّد عنصر هنا وخلّي الـ id جديد.

export const notifications = [
  {
    id: 'app-2026-12',
    date: '2026-12-07',
    title: { ar: 'الموقع بقى تطبيق', en: 'The site is now an app' },
    body: {
      ar: 'تقدر تثبّت Medcare على شاشة موبايلك وتفتحه بضغطة، من غير ما تدور على اللينك.',
      en: 'You can install Medcare on your phone and open it in one tap, without looking for the link.',
    },
  },
  {
    id: 'assistant-2026-12',
    date: '2026-12-07',
    title: { ar: 'مساعد Medcare متاح', en: 'The Medcare assistant is live' },
    body: {
      ar: 'زرار المساعد تحت على الشمال، تسأله عن الخدمات أو الحجز أو التواصل ويرد عليك فورًا.',
      en: 'The assistant button sits at the bottom, ask it about services, booking or contact and it answers right away.',
    },
  },
  {
    id: 'service-details-2026-12',
    date: '2026-12-07',
    title: { ar: 'تفاصيل كل خدمة بقت ظاهرة', en: 'Every service now shows its details' },
    body: {
      ar: 'دوس على أي خدمة في قسم خدماتنا، هتلاقي المدة والمتطلبات والسعر وزرار حجز مباشر.',
      en: 'Tap any service in our services section to see the duration, what we need, the price and a direct booking button.',
    },
  },
]
