import { useLang } from '../i18n'

function Emergency() {
  const { t } = useLang()
  return (
    <section className="emergency">
      <div>
        <h2>{t('تحتاج إلى خدمة تمريضية عاجلة؟')}</h2>

        <p>{t('اطلب خدمة الحجز المستعجل للوصول إلى الخدمة في أسرع وقت متاح.')}</p>
      </div>

      <a href="#booking">{t('اطلب خدمة عاجلة')}</a>
    </section>
  )
}

export default Emergency