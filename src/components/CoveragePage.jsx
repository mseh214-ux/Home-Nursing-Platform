import { useLang } from '../i18n'
import Navbar from './Navbar'
import Footer from './Footer'
import BottomBar from './BottomBar'
import ChatBot from './ChatBot'

const AREAS = [
  {
    name: ['مدينة نصر', 'Nasr City'],
    city: ['القاهرة', 'Cairo'],
    body: [
      'زيارات تمريضية منزلية ومواعيد مسبقة في كل أحياء مدينة نصر، والطلبات الطارئة بنظبطها حسب التوفّر في نفس اليوم.',
      'Home nursing visits and scheduled appointments across Nasr City, with urgent requests arranged the same day when a nurse is available.',
    ],
  },
  {
    name: ['مركز كوم حمادة', 'Kom Hamada'],
    city: ['البحيرة', 'Beheira'],
    body: [
      'تغطية لمركز كوم حمادة والقرى اللي حواليه، بنجهز الزيارة والمواعيد المسبقة، والطلبات الطارئة حسب التوفّر.',
      'Coverage for Kom Hamada and the villages around it: visits and scheduled appointments, with urgent requests when a nurse is available.',
    ],
  },
]

function CoveragePage() {
  const { lang, t } = useLang()
  const ar = lang !== 'en'
  const L = (pair) => (ar ? pair[0] : pair[1])

  return (
    <div className="app" dir={ar ? 'rtl' : 'ltr'} lang={lang}>
      <Navbar />

      <main className="coverage-page">
        <section className="coverage-hero">
          <span className="coverage-eyebrow">{t('المناطق')}</span>
          <h1>{L(['بنوصل لحد باب البيت', 'We come to your door'])}</h1>
          <p>
            {L([
              'دي المناطق اللي بنغطيها دلوقتي. لو منطقتك مش موجودة، كلمنا على واتساب وبنشوف نقدر نوصلها إمتى.',
              'These are the areas we cover today. If yours is not listed, message us on WhatsApp and we will tell you when we can reach it.',
            ])}
          </p>
        </section>

        <div className="coverage-grid">
          {AREAS.map((area) => (
            <article className="coverage-card" key={area.name[1]}>
              <h2>{L(area.name)}</h2>
              <span className="coverage-city">{L(area.city)}</span>
              <p>{L(area.body)}</p>
              <a className="coverage-cta" href="/booking">
                {t('احجز في المنطقة دي')}
              </a>
            </article>
          ))}
        </div>

        <section className="coverage-ask">
          <h2>{L(['منطقتك مش في اللستة؟', 'Your area is not listed?'])}</h2>
          <p>
            {L([
              'ابعتلنا اسم المنطقة على واتساب، ولو نقدر نغطيها هنقولك على طول.',
              'Send us the area name on WhatsApp and we will tell you straight away if we can cover it.',
            ])}
          </p>
          <a
            className="coverage-wa"
            href="https://wa.me/201021323348"
            target="_blank"
            rel="noreferrer"
          >
            {t('كلمنا على واتساب')}
          </a>
        </section>
      </main>

      <Footer />
      <BottomBar />
      <ChatBot />
    </div>
  )
}

export default CoveragePage
