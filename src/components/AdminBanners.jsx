import { useCallback, useEffect, useRef, useState } from 'react'
import { useLang } from '../i18n'
import { toast } from '../lib/toast'
import {
  listAllBanners,
  createBanner,
  updateBanner,
  setBannerActive,
  deleteBanner,
  uploadBannerImage,
  bannerImageOk,
  bannerStatus,
  whenText,
  toLocalInput,
} from '../lib/banners'

/* الإعلانات في لوحة الإدارة: بانر جديد، تعديل، إيقاف وتشغيل، ومسح.
   المدة اختيارية: لو سبتها فاضية الإعلان يفضل شغال لحد ما توقفه. */

const EMPTY = {
  id: null,
  title: '',
  message: '',
  image_url: '',
  link_url: '',
  link_label: '',
  active: true,
  sort_order: 0,
  starts_at: '',
  ends_at: '',
}

const STATUS_LABEL = {
  live: 'ظاهر دلوقتي',
  scheduled: 'مجدول',
  ended: 'انتهت مدته',
  off: 'موقوف',
}

function windowText(banner, t) {
  const from = banner.starts_at ? whenText(banner.starts_at) : ''
  const to = banner.ends_at ? whenText(banner.ends_at) : ''
  if (from && to) return `${t('من')} ${from} ${t('لحد')} ${to}`
  if (from) return `${t('من')} ${from}`
  if (to) return `${t('لحد')} ${to}`
  return t('من غير مدة — شغال لحد ما توقفه')
}

export default function AdminBanners() {
  const { t } = useLang()
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [form, setForm] = useState(null)
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [busy, setBusy] = useState(null)
  const fileRef = useRef(null)

  const load = useCallback(async () => {
    setLoading(true)

    try {
      setRows(await listAllBanners())
    } catch (e) {
      toast.error(t('الإعلانات'), t('مش قادر أجيب الإعلانات. جرب تحدّث الصفحة.'))
    }

    setLoading(false)
  }, [t])

  useEffect(() => {
    load()
  }, [load])

  function openNew() {
    setForm({ ...EMPTY })
  }

  function openEdit(row) {
    setForm({
      ...EMPTY,
      ...row,
      title: row.title || '',
      message: row.message || '',
      image_url: row.image_url || '',
      link_url: row.link_url || '',
      link_label: row.link_label || '',
      starts_at: toLocalInput(row.starts_at),
      ends_at: toLocalInput(row.ends_at),
    })
  }

  function closeForm() {
    setForm(null)
    if (fileRef.current) fileRef.current.value = ''
  }

  function setField(key, value) {
    setForm((current) => (current ? { ...current, [key]: value } : current))
  }

  async function pickImage(event) {
    const file = event.target.files && event.target.files[0]
    if (!file) return

    if (!bannerImageOk(file)) {
      toast.error(t('الصورة مش مناسبة'), t('اختار صورة JPG أو PNG أو WebP أصغر من 3 ميجا.'))
      event.target.value = ''
      return
    }

    setUploading(true)

    try {
      setField('image_url', await uploadBannerImage(file))
      toast.success(t('الصورة اترفعت'))
    } catch (e) {
      toast.error(t('مش قادر أرفع الصورة'), t('جرب صورة تانية.'))
    }

    setUploading(false)
  }

  async function save(event) {
    event.preventDefault()
    if (!form) return

    if (!form.title.trim() && !form.message.trim()) {
      toast.error(t('اكتب عنوان أو نص للإعلان'))
      return
    }

    setSaving(true)

    try {
      if (form.id) {
        await updateBanner(form.id, form)
        toast.success(t('الإعلان اتحدّث'))
      } else {
        await createBanner(form)
        toast.success(t('الإعلان اتنشر'))
      }

      closeForm()
      await load()
    } catch (e) {
      toast.error(t('مش قادر أحفظ الإعلان'), t('جرب تاني بعد شوية.'))
    }

    setSaving(false)
  }

  async function toggle(row) {
    setBusy(row.id)

    try {
      await setBannerActive(row.id, !row.active)
      setRows((list) => list.map((item) => (item.id === row.id ? { ...item, active: !row.active } : item)))
      toast.success(row.active ? t('الإعلان اتوقف') : t('الإعلان اشتغل'))
    } catch (e) {
      toast.error(t('مش قادر أعدّل الإعلان'))
    }

    setBusy(null)
  }

  async function remove(row) {
    if (!window.confirm(t('تحذف الإعلان ده نهائي؟'))) return

    setBusy(row.id)

    try {
      await deleteBanner(row.id)
      setRows((list) => list.filter((item) => item.id !== row.id))
      toast.success(t('الإعلان اتحذف'))
    } catch (e) {
      toast.error(t('مش قادر أحذف الإعلان'))
    }

    setBusy(null)
  }

  return (
    <section className="admin-banners">
      <header className="admin-banners-head">
        <div>
          <h3>{t('الإعلانات')}</h3>
          <p>{t('بانر بيظهر للزوار تحت القائمة في الصفحة الرئيسية. تقدر تحدد نص وصورة ولينك ومدة.')}</p>
        </div>

        {!form && (
          <button type="button" className="admin-banner-new" onClick={openNew}>
            {t('إعلان جديد')}
          </button>
        )}
      </header>

      {form && (
        <form className="admin-banner-form" onSubmit={save}>
          <div className="admin-banner-fields">
            <label>
              <span>{t('العنوان (اختياري)')}</span>
              <input
                type="text"
                value={form.title}
                maxLength={90}
                onChange={(e) => setField('title', e.target.value)}
                placeholder={t('مثال: خصم على خدمة الحضانات')}
              />
            </label>

            <label className="wide">
              <span>{t('نص الإعلان')}</span>
              <textarea
                value={form.message}
                maxLength={400}
                rows={3}
                onChange={(e) => setField('message', e.target.value)}
                placeholder={t('اكتب اللي عايز تقوله للزوار في سطرين.')}
              />
            </label>

            <label className="wide">
              <span>{t('صورة (اختياري)')}</span>
              <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" onChange={pickImage} disabled={uploading} />
              {uploading && <small>{t('بنرفع الصورة...')}</small>}
              {form.image_url && (
                <span className="admin-banner-thumb">
                  <img src={form.image_url} alt="" />
                  <button type="button" onClick={() => setField('image_url', '')}>
                    {t('شيل الصورة')}
                  </button>
                </span>
              )}
            </label>

            <label>
              <span>{t('لينك (اختياري)')}</span>
              <input
                type="url"
                dir="ltr"
                value={form.link_url}
                onChange={(e) => setField('link_url', e.target.value)}
                placeholder="https://wa.me/201012345678"
              />
            </label>

            <label>
              <span>{t('نص زرار اللينك')}</span>
              <input
                type="text"
                value={form.link_label}
                maxLength={40}
                onChange={(e) => setField('link_label', e.target.value)}
                placeholder={t('احجز الآن')}
              />
            </label>

            <label>
              <span>{t('يبدأ من (اختياري)')}</span>
              <input
                type="datetime-local"
                value={form.starts_at}
                onChange={(e) => setField('starts_at', e.target.value)}
              />
            </label>

            <label>
              <span>{t('لحد (اختياري)')}</span>
              <input
                type="datetime-local"
                value={form.ends_at}
                onChange={(e) => setField('ends_at', e.target.value)}
              />
            </label>

            <label>
              <span>{t('الترتيب')}</span>
              <input
                type="number"
                value={form.sort_order}
                onChange={(e) => setField('sort_order', e.target.value)}
              />
            </label>

            <label className="admin-banner-check">
              <input
                type="checkbox"
                checked={form.active}
                onChange={(e) => setField('active', e.target.checked)}
              />
              <span>{t('شغال')}</span>
            </label>
          </div>

          <div className="admin-banner-preview">
            <small>{t('شكله عند الزائر')}</small>

            <div className={form.image_url ? 'banner-strip with-image' : 'banner-strip'}>
              {form.image_url && (
                <span className="banner-strip-media" aria-hidden="true">
                  <img src={form.image_url} alt="" />
                </span>
              )}
              <div className="banner-strip-body">
                {form.title && <strong>{form.title}</strong>}
                {form.message && <p>{form.message}</p>}
              </div>
              {form.link_url && <span className="banner-strip-cta">{form.link_label || t('اعرف أكتر')}</span>}
            </div>
          </div>

          <div className="admin-banner-actions">
            <button type="submit" disabled={saving || uploading}>
              {saving ? t('بنحفظ...') : form.id ? t('حفظ التعديل') : t('انشر الإعلان')}
            </button>
            <button type="button" className="admin-out" onClick={closeForm}>
              {t('إلغاء')}
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <p className="admin-empty">{t('بنجيب الإعلانات...')}</p>
      ) : rows.length === 0 ? (
        <p className="admin-empty">{t('مفيش إعلانات لسه. اضغط "إعلان جديد" واكتب أول واحد.')}</p>
      ) : (
        <div className="admin-banner-list">
          {rows.map((row) => {
            const status = bannerStatus(row)

            return (
              <article key={row.id} className={`admin-banner ${status}`}>
                {row.image_url && (
                  <span className="admin-banner-img">
                    <img src={row.image_url} alt="" loading="lazy" />
                  </span>
                )}

                <div className="admin-banner-body">
                  <header>
                    {row.title && <strong>{row.title}</strong>}
                    <span className={`banner-chip ${status}`}>{t(STATUS_LABEL[status])}</span>
                  </header>

                  {row.message && <p>{row.message}</p>}

                  <small>{windowText(row, t)}</small>

                  {row.link_url && (
                    <a href={row.link_url} target="_blank" rel="noreferrer" dir="ltr">
                      {row.link_url}
                    </a>
                  )}
                </div>

                <div className="admin-banner-tools">
                  <button type="button" onClick={() => openEdit(row)} disabled={busy === row.id}>
                    {t('تعديل')}
                  </button>
                  <button type="button" onClick={() => toggle(row)} disabled={busy === row.id}>
                    {row.active ? t('إيقاف') : t('تشغيل')}
                  </button>
                  <button type="button" className="admin-out" onClick={() => remove(row)} disabled={busy === row.id}>
                    {t('حذف')}
                  </button>
                </div>
              </article>
            )
          })}
        </div>
      )}
    </section>
  )
}
