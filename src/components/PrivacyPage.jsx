import { useEffect } from 'react'
import { useLang } from '../i18n'
import { usePageMeta } from '../lib/pageMeta'
import { getSiteConfig, prettyPhone, waHref } from '../lib/siteSettings'
import Navbar from './Navbar'
import BackHome from './BackHome'
import Footer from './Footer'
import BottomBar from './BottomBar'
import ChatBot from './ChatBot'

const SECTIONS = [
  {
    title: ['البيانات اللي بنجمعها', 'What we collect'],
    items: [
      [
        'بيانات الحساب: الاسم بالكامل، رقم الموبايل، البريد الإلكتروني، وكلمة السر. كلمة السر بتتخزن مشفرة ومحدش يقدر يشوفها، ولا إحنا.',
        'Account details: full name, mobile number, email and password. Passwords are stored hashed, so nobody can read them, including us.',
      ],
      [
        'بيانات الحجز: الاسم، رقم الموبايل، العنوان والموقع اللي بتحدده على الخريطة، نوع الخدمة، المدة، الممرض المطلوب، التاريخ والوقت، وأي ملاحظات بتكتبها.',
        'Booking details: name, mobile number, the address and map location you pick, service type, duration, requested nurse, date and time, and any notes you write.',
      ],
      [
        'بيانات المتابعة: كود الطلب، حالة الطلب، وسجل التغييرات عليه.',
        'Tracking details: the request code, its status, and the history of changes.',
      ],
      [
        'التقييمات: الاسم والتقييم والرأي، لو اخترت تكتب تقييم بعد الخدمة.',
        'Reviews: the name, rating and comment, if you choose to leave a review after the visit.',
      ],
      [
        'الإشعارات: اشتراك المتصفح اللي بيعملنا نقدر نبعتلك تحديث حالة الطلب على جهازك.',
        'Notifications: the browser subscription that lets us send request updates to your device.',
      ],
      [
        'إعدادات جهازك: اللغة، المظهر، حجم الخط، وآخر الطلبات. دي متخزنة في المتصفح على جهازك مش على السيرفر.',
        'Your device settings: language, theme, text size and your recent requests. These stay in your browser, not on our servers.',
      ],
    ],
  },
  {
    title: ['بنستخدم البيانات ليه', 'Why we use it'],
    items: [
      [
        'تنفيذ الخدمة: الوصول للمريض، تحديد الميعاد، وتوصيل بيانات الزيارة للممرض المسؤول.',
        'To deliver the service: reaching the patient, setting the appointment, and giving the nurse the visit details.',
      ],
      [
        'المتابعة والتواصل: تأكيد الطلب، تبليغك بتغير حالة الطلب، والرد على استفساراتك.',
        'Follow-up and contact: confirming the request, telling you when the status changes, and answering your questions.',
      ],
      [
        'تنظيم الحساب: تسجيل الدخول، وعرض طلباتك وتاريخك في مكان واحد.',
        'Your account: signing in and keeping your requests and history in one place.',
      ],
      [
        'تحسين الخدمة: مراجعة التقييمات والملاحظات لتطوير مستوى الرعاية.',
        'Improving the service: reading reviews and feedback to raise the standard of care.',
      ],
      [
        'الأمان: حماية الموقع ومنع الاستخدام المسيء أو محاولات الوصول غير المصرح بها.',
        'Security: protecting the site and preventing misuse or unauthorised access.',
      ],
    ],
  },
  {
    title: ['مين يقدر يشوف بياناتك', 'Who can see it'],
    items: [
      [
        'فريق التمريض المسؤول عن طلبك بيشوف اللي محتاجه بس لتنفيذ الزيارة.',
        'The nurse handling your request sees only what the visit needs.',
      ],
      [
        'إدارة ميدكير بتشوف الطلبات من لوحة محمية بكلمة سر، والدخول عليها مقصور على الحسابات المصرح لها.',
        'The Medcare team sees requests in a password-protected dashboard, limited to authorised accounts.',
      ],
      [
        'مزوّدو الخدمات التقنية اللي بنستخدمها: Supabase لتخزين البيانات وقاعدة البيانات، وVercel لاستضافة الموقع. دورهم تشغيلي فقط، ومش بيستخدموا بياناتك لأي غرض تاني.',
        'The technical providers we run on: Supabase for the database and storage, and Vercel for hosting the site. Their role is operational only, and they do not use your data for anything else.',
      ],
      [
        'لو تواصلت معانا على واتساب، الرسائل بتخضع لسياسة واتساب نفسها.',
        'If you contact us on WhatsApp, those messages are also governed by WhatsApp own policies.',
      ],
      [
        'مفيش بيع أو تأجير للبيانات، ومفيش إعلانات، ومفيش مشاركة مع جهات تسويق.',
        'We never sell or rent your data, run no advertising, and share nothing with marketing companies.',
      ],
      [
        'ممكن نكشف بيانات لو القانون في مصر ألزمنا بكده، وبالحد اللي القانون بيسمح بيه بس.',
        'We may disclose data where Egyptian law obliges us to, and only to the extent the law allows.',
      ],
    ],
  },
  {
    title: ['قد إيه بنحتفظ بالبيانات', 'How long we keep it'],
    items: [
      [
        'بيانات الطلبات بنحتفظ بيها للمتابعة وللأغراض المحاسبية والمهنية، وبعدها بتتشال.',
        'Request data is kept for follow-up and for accounting and professional records, then removed.',
      ],
      [
        'بيانات حسابك بتفضل موجودة لحد ما تطلب حذفها.',
        'Your account stays until you ask us to delete it.',
      ],
      [
        'إعدادات جهازك بتفضل في المتصفح لحد ما تمسحها من إعدادات الموقع أو من المتصفح.',
        'Device settings stay in your browser until you clear them from the site settings or the browser.',
      ],
    ],
  },
  {
    title: ['حقوقك', 'Your rights'],
    items: [
      [
        'تعرف إيه البيانات اللي محفوظة عنك، وتاخد نسخة منها.',
        'Know what we hold about you, and get a copy of it.',
      ],
      [
        'تطلب تصحيح أي بيانات غلط أو قديمة.',
        'Ask us to correct anything wrong or out of date.',
      ],
      [
        'تطلب حذف حسابك وبياناتك، مع مراعاة أي التزامات قانونية علينا.',
        'Ask us to delete your account and data, subject to any legal obligations we have.',
      ],
      [
        'تسحب موافقتك على الإشعارات في أي وقت من إعدادات الموقع أو من المتصفح.',
        'Withdraw your notification consent at any time from the site settings or the browser.',
      ],
      [
        'لو عايز تمارس أي حق من دول، كلمنا على واتساب أو ابعت على medcare048@gmail.com وهنرد عليك.',
        'To exercise any of these, message us on WhatsApp or email medcare048@gmail.com and we will reply.',
      ],
    ],
  },
  {
    title: ['الأمان', 'Security'],
    items: [
      [
        'الاتصال بالموقع مشفر، وكلمات السر بتتخزن مشفرة.',
        'The connection to the site is encrypted, and passwords are stored hashed.',
      ],
      [
        'الوصول لبيانات الطلبات مقصور على الحسابات المصرح لها من الإدارة.',
        'Access to request data is limited to accounts the Medcare team has authorised.',
      ],
      [
        'مع ذلك، مفيش نظام على الإنترنت آمن 100%. لو حسيت إن حسابك اتكشف، غيّر كلمة السر وكلمنا فورًا.',
        'That said, no online system is 100% secure. If you think your account was exposed, change your password and tell us straight away.',
      ],
    ],
  },
  {
    title: ['الكوكيز والتخزين المحلي', 'Cookies and local storage'],
    items: [
      [
        'بنستخدم التخزين المحلي في المتصفح لتذكر اللغة والمظهر وحجم الخط وآخر الطلبات على جهازك.',
        'We use browser local storage to remember your language, theme, text size and recent requests on your device.',
      ],
      [
        'مفيش كوكيز إعلانية ولا أدوات تتبع للإعلانات.',
        'There are no advertising cookies and no ad tracking tools.',
      ],
    ],
  },
  {
    title: ['الأطفال والنيابة', 'Children and guardians'],
    items: [
      [
        'الخدمة بتقدم للمريض أو لمن ينوب عنه. لو البيانات بتتقدم عن مريض تاني، لازم يكون عندك حق تقديمها.',
        'The service is for the patient or whoever acts for them. If you are providing someone else details, you need the right to do so.',
      ],
    ],
  },
  {
    title: ['تحديثات السياسة', 'Changes to this policy'],
    items: [
      [
        'لو غيّرنا حاجة في السياسة، بنحدّث تاريخ آخر تعديل تحت، والتغييرات الجوهرية بنبلغك بيها.',
        'If anything changes, we update the date below, and we tell you about material changes.',
      ],
    ],
  },
]

function PrivacyPage() {
  const { t, lang } = useLang()
  const ar = lang === 'ar'
  usePageMeta(ar ? 'ar' : 'en')
  const L = (pair) => (ar ? pair[0] : pair[1])

  useEffect(() => {
    document.title = `${t('سياسة الخصوصية')} | ميدكير`
  }, [ar])

  return (
    <div className="app" dir={ar ? 'rtl' : 'ltr'} lang={lang}>
      <Navbar />

      <main className="rights-page">
        <BackHome />
        <section className="rights-hero">
          <span className="rights-eyebrow">{t('سياسة الخصوصية')}</span>
          <h1>{L(['بياناتك في إيد أمينة', 'Your data, handled with care'])}</h1>
          <p>
            {L([
              'الصفحة دي بتوضح إيه البيانات اللي بنجمعها عنك، وبنستخدمها في إيه، ومين يقدر يشوفها، وإيه حقوقك. بنلتزم في ميدكير بقانون حماية البيانات الشخصية المصري رقم 151 لسنة 2020.',
              'This page explains what data we collect about you, what we use it for, who can see it, and what your rights are. Medcare follows Egypt Personal Data Protection Law No. 151 of 2020.',
            ])}
          </p>

          <div className="rights-meta">
            <span>{t('آخر تحديث: ديسمبر 2026')}</span>
            <button type="button" className="rights-meta-btn" onClick={() => window.print()}>
              {t('طباعة الصفحة')}
            </button>
          </div>
        </section>

        {SECTIONS.map((section, index) => (
          <section className="rights-section" key={section.title[1]}>
            <h2>
              {ar ? `${index + 1}. ` : `${index + 1}. `}
              {L(section.title)}
            </h2>
            <ul className="privacy-list">
              {section.items.map((item) => (
                <li key={item[1]}>{L(item)}</li>
              ))}
            </ul>
          </section>
        ))}

        <section className="rights-section">
          <h2>{L(['التواصل معانا', 'Contact us'])}</h2>
          <p>
            {L([
              'لأي سؤال عن بياناتك أو طلب يتعلق بيها:',
              'For any question about your data, or a request about it:',
            ])}
          </p>
          <ul className="privacy-list">
            <li>
              <a href={waHref(getSiteConfig())} target="_blank" rel="noreferrer">
                WhatsApp: {prettyPhone(getSiteConfig().contact.whatsapp)}
              </a>
            </li>
            <li>
              <a href={`mailto:${getSiteConfig().contact.email}`}>{getSiteConfig().contact.email}</a>
            </li>
          </ul>
        </section>
      </main>

      <Footer />
      <BottomBar />
      <ChatBot />
    </div>
  )
}

export default PrivacyPage
