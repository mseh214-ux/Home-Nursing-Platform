import { useState } from 'react'
import { services } from '../data/services'
import LocationPicker from './LocationPicker'
import logo from '../assets/logo-medcare-light.png'

const durationOptions = [
  { value: 'زيارة 1 ساعة', label: 'زيارة 1 ساعة' },
  { value: '6 ساعات', label: '6 ساعات' },
  { value: '12 ساعة', label: '12 ساعة' },
  { value: '24 ساعة', label: '24 ساعة' },
]

const nurseOptions = [
  { value: 'ممرض', label: 'ممرض' },
  { value: 'ممرضة', label: 'ممرضة' },
  {
    value: 'أي ممرض/ممرضة حسب التفرغ',
    label: 'أي ممرض/ممرضة حسب التفرغ',
  },
]

function Booking() {

  const WHATSAPP_NUMBER = '201021323348'

  const [loading, setLoading] = useState(false)
  const [nurse, setNurse] = useState('أي ممرض/ممرضة حسب التفرغ')
  const [position, setPosition] = useState(null)
  const [duration, setDuration] = useState('')
  const [address, setAddress] = useState('')

  function handleBooking(e) {
    e.preventDefault()

    if (loading) return

    const form = e.currentTarget
    const data = new FormData(form)

    const name = data.get('name')
    const phone = data.get('phone')
    const service = data.get('service')
    const durationValue = data.get('duration')
    const nurseChoice = data.get('nurse')
    const addressValue = data.get('address')
    const lat = data.get('lat')
    const lng = data.get('lng')
    const date = data.get('date')
    const time = data.get('time')
    const notes = data.get('notes')

    setLoading(true)

    const message = `طلب حجز خدمة تمريض منزلي
------------------------

الاسم: ${name}
رقم الهاتف: ${phone}
الخدمة المطلوبة: ${service}
مدة الخدمة: ${durationValue}
نوع الممرض المطلوب: ${nurseChoice}
العنوان: ${addressValue}
${lat && lng ? `الموقع على الخريطة: https://maps.google.com/?q=${lat},${lng}` : ''}التاريخ: ${date}
الوقت: ${time}

تفاصيل إضافية:
${notes || 'لا توجد تفاصيل إضافية'}
`

    const whatsappURL =
  `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`

    window.location.href = whatsappURL
  }

  return (
    <section className="booking section" id="booking">

      <div className="section-title">
        <span>احجز الآن</span>

        <h2>اطلب خدمتك التمريضية</h2>

        <p>
          املأ بياناتك وسنتواصل معك لتأكيد تفاصيل الخدمة
        </p>
      </div>

      <div className="booking-container">

        <div className="booking-info">

          <img
            className="booking-info-logo"
            src={logo}
            alt="Medcare Home Healthcare"
          />

          <h3>نحن هنا لمساعدتك</h3>

          <p>
            احصل على الرعاية التمريضية التي تحتاجها
            داخل منزلك. أرسل طلبك وسنتواصل معك
            لمناقشة التفاصيل وتأكيد الموعد.
          </p>

          <div className="booking-info-item">
            <span>✓</span>
            سهولة طلب الخدمة
          </div>

          <div className="booking-info-item">
            <span>✓</span>
            تحديد الموعد المناسب
          </div>

          <div className="booking-info-item">
            <span>✓</span>
            تأكيد تفاصيل الطلب
          </div>

        </div>

        <form
          className="booking-form"
          onSubmit={handleBooking}
        >

          <h3>بيانات طلب الحجز</h3>

          <div className="booking-field">
            <label htmlFor="booking-name">
              الاسم بالكامل
            </label>

            <input
              id="booking-name"
              type="text"
              name="name"
              placeholder="اكتب اسمك بالكامل"
              required
            />
          </div>

          <div className="booking-field">
            <label htmlFor="booking-phone">
              رقم الهاتف
            </label>

            <input
              id="booking-phone"
              type="tel"
              name="phone"
              placeholder="01xxxxxxxxx"
              pattern="01[0125][0-9]{8}"
              title="اكتب رقم هاتف مصري صحيح مكون من 11 رقمًا"
              required
            />
          </div>

          <div className="booking-field">
            <label htmlFor="booking-service">
              الخدمة المطلوبة
            </label>

            <select
              id="booking-service"
              name="service"
              required
              defaultValue=""
            >
              <option value="" disabled>
                اختر الخدمة المطلوبة
              </option>

              {services.map((service) => (
                <option key={service.id} value={service.title}>
                  {service.title}
                </option>
              ))}

            </select>
          </div>

          <div className="booking-field">
            <span
              className="booking-field-label"
              id="booking-duration-label"
            >
              مدة الخدمة
            </span>

            <div
              className="nurse-choice duration-choice"
              role="radiogroup"
              aria-labelledby="booking-duration-label"
            >
              {durationOptions.map((option) => (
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
                  </span>
                </label>
              ))}
            </div>
          </div>

          <div className="booking-field">
            <span
              className="booking-field-label"
              id="booking-nurse-label"
            >
              نوع الممرض المطلوب
            </span>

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
                  </span>
                </label>
              ))}
            </div>
          </div>

          <div className="booking-field">
            <label htmlFor="booking-address">
              عنوان المريض
            </label>

            <input
              id="booking-address"
              type="text"
              name="address"
              placeholder="المحافظة - المنطقة - العنوان بالتفصيل"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              required={!position}
            />
          </div>

          <div className="booking-field">
            <span className="booking-field-label">
              موقعك على الخريطة (اختياري، وبيسهّل على الممرض يوصلك)
            </span>

            <LocationPicker
              position={position}
              onPick={setPosition}
              onAddress={setAddress}
            />
          </div>

          <div className="booking-row">

            <div className="booking-field">
              <label htmlFor="booking-date">
                تاريخ الخدمة
              </label><input
                id="booking-date"
                type="date"
                name="date"
                min={new Date().toLocaleDateString('en-CA')}
                required
              />
            </div>

            <div className="booking-field">
              <label htmlFor="booking-time">
                الوقت المناسب
              </label>

              <input
                id="booking-time"
                type="time"
                name="time"
                required
              />
            </div>

          </div>

          <div className="booking-field">
            <label htmlFor="booking-notes">
              تفاصيل إضافية (اختياري)
            </label>

            <textarea
              id="booking-notes"
              name="notes"
              rows="4"
              placeholder="اكتب أي تفاصيل إضافية عن الخدمة المطلوبة..."
            />
          </div>

          <button
            type="submit"
            className="main-button booking-submit"
            disabled={loading}
          >
            {loading
              ? 'جاري فتح واتساب...'
              : 'إرسال طلب الحجز عبر واتساب'}

            <span> ← </span>
          </button>

          <p className="booking-note">
            سيتم فتح واتساب لإرسال تفاصيل طلبك.
          </p>

        </form>

      </div>

    </section>
  )
}

export default Booking