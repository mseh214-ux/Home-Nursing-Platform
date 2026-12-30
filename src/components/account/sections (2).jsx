/* One list drives the sidebar, the mobile menu and the routes.
   `group` decides which titled block of the account menu a section sits in. */

export const GROUPS = [
  { id: 'main', ar: 'نظرة عامة', en: 'Overview' },
  { id: 'account', ar: 'حسابي', en: 'My account' },
  { id: 'services', ar: 'خدماتي', en: 'My services' },
  { id: 'more', ar: 'التواصل والسجل', en: 'Messages & history' },
]

export const SECTIONS = [
  {
    slug: '',
    ar: 'لوحة الملخص',
    en: 'Overview',
    descAr: 'ملخص حسابك وحجوزاتك وإشعاراتك',
    descEn: 'Your account, bookings and notifications at a glance',
    icon: 'home',
    group: 'main',
  },
  {
    slug: 'personal',
    ar: 'بياناتي الشخصية',
    en: 'Personal details',
    descAr: 'الاسم والتواصل والعنوان الأساسي',
    descEn: 'Name, contact and main address',
    icon: 'user',
    group: 'account',
  },
  {
    slug: 'addresses',
    ar: 'العناوين المحفوظة',
    en: 'Saved addresses',
    descAr: 'عناوين البيت والعمل وأي مكان بتحجز فيه',
    descEn: 'Home, work and anywhere you book for',
    icon: 'pin',
    group: 'account',
  },
  {
    slug: 'family',
    ar: 'أفراد الأسرة',
    en: 'Family members',
    descAr: 'المرضى التابعين وملفاتهم',
    descEn: 'Dependants and their details',
    icon: 'family',
    group: 'account',
  },
  {
    slug: 'security',
    ar: 'الخصوصية والأمان',
    en: 'Privacy & security',
    descAr: 'كلمة السر والأجهزة وبياناتك',
    descEn: 'Password, devices and your data',
    icon: 'shield',
    group: 'account',
  },
  {
    slug: 'medical',
    ar: 'ملفي الطبي',
    en: 'Medical file',
    descAr: 'التاريخ المرضي والأدوية والتحاليل والعلامات الحيوية',
    descEn: 'History, medicines, labs and vital signs',
    icon: 'pulse',
    group: 'services',
  },
  {
    slug: 'bookings',
    ar: 'حجوزاتي',
    en: 'My bookings',
    descAr: 'الحالية والقادمة والسابقة',
    descEn: 'Current, upcoming and past',
    icon: 'calendar',
    group: 'services',
  },
  {
    slug: 'invoices',
    ar: 'الفواتير والمدفوعات',
    en: 'Invoices & payments',
    descAr: 'سجل الفواتير والمبالغ المدفوعة والمتبقية',
    descEn: 'Invoices, paid and remaining amounts',
    icon: 'wallet',
    group: 'services',
  },
  {
    slug: 'notifications',
    ar: 'الإشعارات',
    en: 'Notifications',
    descAr: 'كل التنبيهات والتحديثات',
    descEn: 'Every alert and update',
    icon: 'bell',
    group: 'more',
  },
  {
    slug: 'favorites',
    ar: 'المفضلة والتقييمات',
    en: 'Favorites & reviews',
    descAr: 'الخدمات المحفوظة وتقييماتك',
    descEn: 'Saved services and your reviews',
    icon: 'star',
    group: 'more',
  },
  {
    slug: 'support',
    ar: 'الدعم والشكاوى',
    en: 'Support & complaints',
    descAr: 'تذاكر الدعم والشكاوى والمساعدة',
    descEn: 'Tickets, complaints and help',
    icon: 'help',
    group: 'more',
  },
  {
    slug: 'activity',
    ar: 'سجل الأنشطة',
    en: 'Activity log',
    descAr: 'كل حركة حصلت في حسابك',
    descEn: 'Everything that happened on your account',
    icon: 'clock',
    group: 'more',
  },
]

export const sectionBySlug = (slug) =>
  SECTIONS.find((s) => s.slug === (slug || '')) || null

export const sectionsOfGroup = (id) => SECTIONS.filter((s) => s.group === id)

export const sectionHref = (slug) => (slug ? `/account/${slug}` : '/account')

const PATHS = {
  home: 'M12 3 2 12h3v9h6v-6h2v6h6v-9h3z',
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm0 2c-4.42 0-8 2.24-8 5v1h16v-1c0-2.76-3.58-5-8-5z',
  calendar: 'M7 2v2H5a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2h-2V2h-2v2H9V2H7zm12 7v10H5V9h14z',
  pulse: 'M2 12h4l2-5 3 10 2.5-7 1.5 2h7v2h-8l-1.6-2.1L10 19 7 8 6.2 12H2z',
  family: 'M8 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zm8 0a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM2 19v-1c0-2.8 2.7-5 6-5s6 2.2 6 5v1H2zm13.5 0v-1c0-1.5-.6-2.8-1.6-3.8.7-.2 1.4-.2 2.1-.2 3.3 0 6 2.2 6 5v1h-6.5z',
  wallet: 'M3 6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v1h-2V6H5v12h14v-1h2v1a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6zm14 5h5v4h-5a2 2 0 0 1 0-4z',
  bell: 'M12 22a2.5 2.5 0 0 0 2.45-2h-4.9A2.5 2.5 0 0 0 12 22zm7-5-1.5-2V10a5.5 5.5 0 0 0-4.5-5.4V3.5a1 1 0 1 0-2 0v1.1A5.5 5.5 0 0 0 6.5 10v5L5 17v1h14v-1z',
  help: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm1 15h-2v-2h2v2zm1.8-6.2-.9.9c-.6.6-.9 1.1-.9 2.3h-2v-.5c0-.9.4-1.7 1-2.3l1.2-1.2c.4-.4.6-.9.6-1.5a2 2 0 1 0-4 0H8a4 4 0 1 1 8 0c0 .8-.3 1.5-.9 2.1z',
  star: 'M12 2l3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1z',
  heart: 'M12 21s-8-4.9-8-10.2A4.8 4.8 0 0 1 12 7a4.8 4.8 0 0 1 8 3.8C20 16.1 12 21 12 21z',
  shield: 'M12 2 4 5v6c0 5 3.4 9.3 8 11 4.6-1.7 8-6 8-11V5l-8-3zm0 5a2.5 2.5 0 0 1 2.5 2.5V11H15v5H9v-5h-.5V9.5A2.5 2.5 0 0 1 11 7z',
  pin: 'M12 2a7 7 0 0 0-7 7c0 5 7 13 7 13s7-8 7-13a7 7 0 0 0-7-7zm0 9.5A2.5 2.5 0 1 1 12 6.5a2.5 2.5 0 0 1 0 5z',
  clock: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm1 5v5.4l4.2 2.5-1 1.7-5.2-3.1V7h2z',
  logout: 'M10 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h4v-2H6V5h4V3zm4.3 3.3-1.4 1.4 2.3 2.3H9v2h6.2l-2.3 2.3 1.4 1.4L19 12l-4.7-4.7z',
  chevron: 'M9.3 6.3 8 7.6l4.4 4.4L8 16.4l1.3 1.3L15 12z',
  trash: 'M9 3h6l1 2h4v2H4V5h4l1-2zm-3 6h12l-1 12H7L6 9zm4 2v8h2v-8h-2zm4 0v8h2v-8h-2z',
  menu: 'M3 6h18v2H3V6zm0 5h18v2H3v-2zm0 5h18v2H3v-2z',
  close: 'M6.4 5 5 6.4 10.6 12 5 17.6 6.4 19 12 13.4 17.6 19 19 17.6 13.4 12 19 6.4 17.6 5 12 10.6z',
  plus: 'M11 5h2v6h6v2h-6v6h-2v-6H5v-2h6z',
  edit: 'M4 17.2 15.4 5.8l2.8 2.8L6.8 20H4v-2.8zM17 3.4 20.6 7l-1.6 1.6-3.6-3.6L17 3.4z',
  check: 'M9 16.2 4.8 12l-1.4 1.4L9 19 21 7l-1.4-1.4z',
  download: 'M11 3h2v9.2l3.6-3.6 1.4 1.4-6 6-6-6 1.4-1.4L11 12.2zM4 19h16v2H4z',
}

export function SectionIcon({ name, className }) {
  return (
    <svg className={className || 'dash-icon'} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d={PATHS[name] || PATHS.user} fill="currentColor" />
    </svg>
  )
}
