/* One list drives the sidebar, the overview cards and the routes.
   `group` decides which titled block of the account menu a section sits in. */
export const GROUPS = [
  { id: 'account', ar: 'حسابي الشخصي', en: 'My account' },
  { id: 'medical', ar: 'خدماتي الطبية', en: 'My medical services' },
  { id: 'activity', ar: 'حجوزاتي ومدفوعاتي', en: 'Bookings & payments' },
  { id: 'more', ar: 'التنبيهات والمساعدة', en: 'Alerts & help' },
]

export const SECTIONS = [
  { slug: 'personal', ar: 'بياناتي الشخصية', en: 'My details', descAr: 'البيانات الشخصية ومعلومات التواصل', icon: 'user', group: 'account' },
  { slug: 'settings', ar: 'الإعدادات والأمان', en: 'Settings & security', descAr: 'كلمة السر والخصوصية واللغة', icon: 'shield', group: 'account' },
  { slug: 'medical', ar: 'ملفي الطبي', en: 'Medical file', descAr: 'البيانات الصحية والأدوية والتحاليل والعلامات الحيوية', icon: 'pulse', group: 'medical' },
  { slug: 'care', ar: 'الرعاية الصحية', en: 'Care plan', descAr: 'الأدوية والمواعيد وخطة الرعاية', icon: 'heart', group: 'medical', soon: true },
  { slug: 'family', ar: 'أفراد عائلتي', en: 'Family', descAr: 'إضافة وإدارة ملفات أفراد الأسرة', icon: 'family', group: 'medical', soon: true },
  { slug: 'bookings', ar: 'حجوزاتي', en: 'My bookings', descAr: 'الحالية والقادمة والسابقة', icon: 'calendar', group: 'activity' },
  { slug: 'wallet', ar: 'المحفظة والفواتير', en: 'Wallet & invoices', descAr: 'الرصيد والمدفوعات والفواتير', icon: 'wallet', group: 'activity', soon: true },
  { slug: 'notifications', ar: 'الإشعارات', en: 'Notifications', descAr: 'كل التنبيهات والتحديثات', icon: 'bell', group: 'more' },
  { slug: 'favorites', ar: 'المفضلة والتقييمات', en: 'Favorites & reviews', descAr: 'الخدمات المحفوظة والتجارب السابقة', icon: 'star', group: 'more', soon: true },
  { slug: 'support', ar: 'الدعم الفني', en: 'Support', descAr: 'التذاكر والشكاوى والمساعدة', icon: 'help', group: 'more' },
]

export const sectionBySlug = (slug) => SECTIONS.find((s) => s.slug === slug) || null

export const sectionsOfGroup = (id) => SECTIONS.filter((s) => s.group === id)

const PATHS = {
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
  home: 'M12 3 2 12h3v9h6v-6h2v6h6v-9h3z',
  logout: 'M10 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h4v-2H6V5h4V3zm4.3 3.3-1.4 1.4 2.3 2.3H9v2h6.2l-2.3 2.3 1.4 1.4L19 12l-4.7-4.7z',
  chevron: 'M9.3 6.3 8 7.6l4.4 4.4L8 16.4l1.3 1.3L15 12z',
  trash: 'M9 3h6l1 2h4v2H4V5h4l1-2zm-3 6h12l-1 12H7L6 9zm4 2v8h2v-8h-2zm4 0v8h2v-8h-2z',
}

export function SectionIcon({ name, className }) {
  return (
    <svg className={className || 'dash-icon'} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d={PATHS[name] || PATHS.user} fill="currentColor" />
    </svg>
  )
}
