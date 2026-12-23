import { useCallback, useEffect, useState } from 'react'
import { useLang } from '../i18n'
import { toast } from '../lib/toast'
import PhotoCrop from './PhotoCrop'
import AdminNurseFile from './AdminNurseFile'
import { AdminActivityLog, AdminPermissions } from './AdminTeamTools'
import { exportRowsToExcel } from '../lib/teamExport'
import { useScrollLock } from '../lib/scrollLock'
import {
  adminNursesList,
  archiveNurse,
  deleteNurse,
  saveNurse,
  uploadTeamFile,
  removeTeamFile,
  teamFileOk,
  teamFileUrl,
  TEAM_CATEGORIES,
  TEAM_AVAILABILITY,
  availabilityLabel,
} from '../lib/team'

/* فريق التمريض في اللوحة: إضافة وتعديل وصورة ومؤهلات وسنوات خبرة، ومفتاح
   النشر اللي بيخلي الممرض/ة يبانوا في صفحة «الفريق» على الموقع. */

const EMPTY = {
  id: null,
  name: '',
  phone: '',
  photo_url: '',
  credentials: '',
  experience_years: '',
  bio: '',
  active: true,
  sort_order: 100,
  is_example: false,
  certificates: [],
  job_title: '',
  specialty: '',
  languages: [],
  areas: [],
  services: [],
  categories: [],
  approved: false,
  availability: 'available',
}

/* قايمة قيم بيضيفها ويشيلها كشرائح، عشان تفضل نضيفة للفلترة */
function ChipField({ label, hint, values, onChange, placeholder }) {
  const { t } = useLang()
  const [draft, setDraft] = useState('')
  const list = Array.isArray(values) ? values : []

  const add = () => {
    const value = draft.trim()
    if (!value) return
    if (!list.includes(value)) onChange([...list, value])
    setDraft('')
  }

  return (
    <div className="settings-field nb-wide chip-field">
      <span>{label}</span>
      {hint ? <small className="settings-note">{hint}</small> : null}
      {list.length > 0 ? (
        <div className="chip-row">
          {list.map((value) => (
            <span key={value} className="chip">
              {value}
              <button
                type="button"
                onClick={() => onChange(list.filter((item) => item !== value))}
                aria-label={t('حذف')}
              >
                ×
              </button>
            </span>
          ))}
        </div>
      ) : null}
      <div className="chip-add">
        <input
          type="text"
          value={draft}
          placeholder={placeholder}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              add()
            }
          }}
        />
        <button type="button" className="chip-add-btn" onClick={add}>
          + {t('إضافة')}
        </button>
      </div>
    </div>
  )
}

export default function AdminTeam() {
  const { t } = useLang()
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [failed, setFailed] = useState('')
  const [form, setForm] = useState(null)
  const [busy, setBusy] = useState(false)
  const [fileFor, setFileFor] = useState(null)
  const [logOpen, setLogOpen] = useState(false)
  const [permOpen, setPermOpen] = useState(false)

  useScrollLock(Boolean(form) || Boolean(fileFor) || logOpen || permOpen)

  const load = useCallback(async () => {
    setLoading(true)
    setFailed('')
    try {
      setRows(await adminNursesList())
    } catch (e) {
      setFailed(String(e.message || ''))
    }
    setLoading(false)
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const [uploading, setUploading] = useState('')
  const [crop, setCrop] = useState(null) /* { file, target: 'photo' | number } */

  const set = (key, value) => setForm((prev) => ({ ...prev, [key]: value }))

  const setCert = (index, key, value) =>
    setForm((prev) => ({
      ...prev,
      certificates: prev.certificates.map((c, i) => (i === index ? { ...c, [key]: value } : c)),
    }))

  function pickPhoto(file) {
    if (!file) return
    if (!teamFileOk(file)) {
      toast.error(t('الملف كبير أو نوعه مش مدعوم'), t('الحد الأقصى ٥ ميجا، وصور JPG أو PNG أو WebP.'))
      return
    }
    /* الصورة بتتفتح في خطوة قص الأول، ومبتترفعش غير بعد ما يتأكد */
    setCrop({ file, target: 'photo' })
  }

  async function uploadPhoto(cropped) {
    setUploading('photo')
    try {
      const uploaded = await uploadTeamFile(cropped)
      set('photo_url', uploaded.url)
      setCrop(null)
      toast.success(t('الصورة اتقصت واترفعت'))
    } catch (e) {
      toast.error(t('مش قادر أرفع الصورة'), t('جرب صورة تانية أو أصغر.'))
    }
    setUploading('')
  }

  async function clearPhoto() {
    const path = form.photo_url
    set('photo_url', '')
    await removeTeamFile(path)
  }

  function pickCert(index, file) {
    if (!file) return
    if (!teamFileOk(file)) {
      toast.error(t('الملف كبير أو نوعه مش مدعوم'), t('الحد الأقصى ٥ ميجا، وصور أو PDF.'))
      return
    }
    if (file.type === 'application/pdf') {
      uploadCertFile(index, file)
      return
    }
    setCrop({ file, target: index })
  }

  async function uploadCertFile(index, file) {
    setUploading(`cert-${index}`)
    try {
      const uploaded = await uploadTeamFile(file)
      setForm((prev) => ({
        ...prev,
        certificates: prev.certificates.map((c, i) =>
          i === index ? { ...c, path: uploaded.path, type: uploaded.type } : c,
        ),
      }))
      toast.success(t('الشهادة اترفعت'))
    } catch (e) {
      toast.error(t('مش قادر أرفع الشهادة'), t('جرب ملف تاني أو أصغر.'))
    }
    setUploading('')
  }

  async function uploadCertCropped(index, cropped) {
    setCrop(null)
    await uploadCertFile(index, cropped)
  }

  async function removeCert(index) {
    const cert = form.certificates[index]
    setForm((prev) => ({ ...prev, certificates: prev.certificates.filter((_, i) => i !== index) }))
    if (cert && cert.path) await removeTeamFile(cert.path)
  }

  async function save() {
    if (!form || busy) return
    if (!form.name.trim()) {
      toast.error(t('الاسم مطلوب'))
      return
    }
    setBusy(true)
    try {
      await saveNurse({
        ...form,
        certificates: (form.certificates || []).filter((c) => (c.title || '').trim() || c.path),
      })
      toast.success(form.id ? t('اتحفظت البيانات') : t('اتضاف للفريق'))
      setForm(null)
      await load()
    } catch (e) {
      toast.error(t('مش قادر أحفظ'))
    }
    setBusy(false)
  }

  async function toggleActive(row) {
    setBusy(true)
    try {
      await saveNurse({ ...row, active: !row.active })
      setRows((prev) => prev.map((r) => (r.id === row.id ? { ...r, active: !row.active } : r)))
      toast.success(!row.active ? t('بقى ظاهر على الموقع') : t('اتخبى من الموقع'))
    } catch (e) {
      toast.error(t('مش قادر أغيّر الحالة'))
    }
    setBusy(false)
  }

  async function toggleArchive(row) {
    setBusy(true)
    try {
      await archiveNurse(row.id, !row.archived_at)
      toast.success(row.archived_at ? t('رجع للفريق') : t('اتأرشف واتشال من الموقع'))
      await load()
    } catch (e) {
      toast.error(t('مش قادر أغيّر حالة الأرشفة'))
    }
    setBusy(false)
  }

  async function remove(row) {
    const sure = window.confirm(t('تحذف العضو ده من الفريق؟'))
    if (!sure) return
    setBusy(true)
    try {
      await deleteNurse(row.id)
      setRows((prev) => prev.filter((r) => r.id !== row.id))
      toast.success(t('اتحذف من الفريق'))
    } catch (e) {
      toast.error(t('مش قادر أحذف'))
    }
    setBusy(false)
  }

  return (
    <div className="mon-page">
      <section className="settings-card">
        <div className="mon-head">
          <div>
            <h2>{t('فريق التمريض')}</h2>
            <p className="mon-sub">
              {t('اللي بتضيفه هنا وبتخليه ظاهر بيظهر في صفحة «الفريق» على الموقع بالصورة والمؤهلات وسنوات الخبرة.')}
            </p>
          </div>
          <button type="button" className="admin-new-booking" onClick={() => setForm({ ...EMPTY })}>
            + {t('عضو جديد')}
          </button>
          <button type="button" className="team-tool-btn" onClick={() => setLogOpen(true)}>
            {t('سجل النشاطات')}
          </button>
          <button type="button" className="team-tool-btn" onClick={() => setPermOpen(true)}>
            {t('الصلاحيات')}
          </button>
          <button
            type="button"
            className="team-tool-btn"
            onClick={() =>
              exportRowsToExcel(
                `فريق-ميدكير-${new Date().toISOString().slice(0, 10)}.xlsx`,
                t('الفريق'),
                [t('الاسم'), t('المسمى الوظيفي'), t('التخصص التمريضي'), t('المؤهلات'), t('سنوات الخبرة'),
                 t('التوفر'), t('معتمد'), t('ظاهر'), t('المناطق'), t('التصنيفات')],
                rows.map((r) => [
                  r.name,
                  r.job_title || '',
                  r.specialty || '',
                  r.credentials || '',
                  r.experience_years ?? '',
                  availabilityLabel(r.availability, true),
                  r.approved ? t('نعم') : t('لا'),
                  r.active ? t('نعم') : t('لا'),
                  (r.areas || []).join(' · '),
                  (r.categories || []).join(' · '),
                ]),
                [24, 18, 18, 28, 12, 12, 10, 10, 24, 24]
              )
            }
          >
            {t('تصدير Excel')}
          </button>
        </div>

        {failed ? (
          <p className="mon-note bad">
            {failed === 'not-admin' ? t('الحساب ده مش إداري') : `${t('مقدرناش نجيب الفريق')}: ${failed}`}
          </p>
        ) : null}

        {loading ? <p className="mon-empty">{t('بيحمّل...')}</p> : null}

        {!loading && !failed && rows.length === 0 ? (
          <p className="mon-empty">{t('مفيش حد في الفريق لسه.')}</p>
        ) : null}

        <ul className="team-admin-list">
          {rows.map((row) => (
            <li key={row.id} className={`team-admin-row ${row.active ? '' : 'is-off'}`}>
              {row.photo_url ? (
                <img className="team-admin-photo" src={row.photo_url} alt="" />
              ) : (
                <span className="team-admin-photo team-photo-empty" aria-hidden="true">
                  {(row.name || '?').slice(0, 1)}
                </span>
              )}

              <div className="team-admin-main">
                <strong>
                  {row.name}
                  {row.is_example ? <span className="team-example-chip">{t('قالب')}</span> : null}
                  {row.archived_at ? <span className="team-archived-chip">{t('مؤرشف')}</span> : null}
                  <span className={row.approved ? 'team-approved-chip' : 'team-unapproved-chip'}>
                    {row.approved ? t('معتمد') : t('مش معتمد')}
                  </span>
                  <span className={`team-avail-chip is-${row.availability || 'available'}`}>
                    {availabilityLabel(row.availability, true)}
                  </span>
                </strong>
                <span className="team-admin-meta" dir="auto">
                  {[row.credentials, row.experience_years ? `${row.experience_years} ${t('سنة خبرة')}` : '']
                    .filter(Boolean)
                    .join(' · ') || '—'}
                </span>
              </div>

              <span className={`acc-chip ${row.active ? 'active' : 'stopped'}`}>
                {row.active ? t('ظاهر') : t('مخفي')}
              </span>

              <div className="team-admin-actions">
                <button type="button" onClick={() =>
                    setForm({
                      ...EMPTY,
                      ...row,
                      experience_years: row.experience_years ?? '',
                      certificates: Array.isArray(row.certificates) ? row.certificates : [],
                    })
                  }>
                  {t('تعديل')}
                </button>
                <button type="button" onClick={() => toggleActive(row)} disabled={busy}>
                  {row.active ? t('اخفيه') : t('انشره')}
                </button>
                <button type="button" onClick={() => setFileFor(row.id)}>
                  {t('ملف العضو')}
                </button>
                {row.archived_at ? (
                  <button type="button" onClick={() => toggleArchive(row)} disabled={busy}>
                    {t('استرجاع')}
                  </button>
                ) : row.has_bookings ? (
                  <button type="button" onClick={() => toggleArchive(row)} disabled={busy}>
                    {t('أرشفة')}
                  </button>
                ) : (
                  <button type="button" className="team-del" onClick={() => remove(row)} disabled={busy}>
                    {t('حذف')}
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      </section>

      {logOpen ? <AdminActivityLog onClose={() => setLogOpen(false)} /> : null}
      {permOpen ? <AdminPermissions onClose={() => setPermOpen(false)} /> : null}

      {fileFor ? (
        <AdminNurseFile
          nurseId={fileFor}
          onClose={() => setFileFor(null)}
          onChanged={load}
        />
      ) : null}

      {form && (
        <div className="nb-backdrop" role="dialog" aria-modal="true">
          <div className="nb-card">
            <div className="nb-head">
              <h3>{form.id ? t('تعديل عضو') : t('عضو جديد')}</h3>
              <button type="button" className="nb-close" onClick={() => setForm(null)} aria-label={t('إغلاق')}>
                ×
              </button>
            </div>

            <div className="nb-grid">
              <label className="settings-field">
                <span>{t('الاسم')}</span>
                <input type="text" value={form.name} onChange={(e) => set('name', e.target.value)} />
              </label>

              <label className="settings-field">
                <span>{t('سنوات الخبرة')}</span>
                <input
                  type="number"
                  inputMode="numeric"
                  value={form.experience_years}
                  onChange={(e) => set('experience_years', e.target.value)}
                />
              </label>

              <label className="settings-field">
                <span>{t('المسمى الوظيفي')}</span>
                <input
                  type="text"
                  value={form.job_title || ''}
                  onChange={(e) => set('job_title', e.target.value)}
                  placeholder={t('مثال: ممرض منزلي')}
                />
              </label>

              <label className="settings-field">
                <span>{t('التخصص التمريضي')}</span>
                <input
                  type="text"
                  value={form.specialty || ''}
                  onChange={(e) => set('specialty', e.target.value)}
                  placeholder={t('مثال: رعاية كبار السن')}
                />
              </label>

              <label className="settings-field">
                <span>{t('التوفر')}</span>
                <select
                  value={form.availability || 'available'}
                  onChange={(e) => set('availability', e.target.value)}
                >
                  {TEAM_AVAILABILITY.map((item) => (
                    <option key={item.value} value={item.value}>
                      {t(item.ar)}
                    </option>
                  ))}
                </select>
              </label>

              <div className="settings-field team-approve">
                <span>{t('الاعتماد')}</span>
                <label className="team-approve-row">
                  <input
                    type="checkbox"
                    checked={Boolean(form.approved)}
                    onChange={(e) => set('approved', e.target.checked)}
                  />
                  <span>{form.approved ? t('معتمد') : t('مش معتمد')}</span>
                </label>
                <small className="settings-note">
                  {t('العضو مش بيظهر على الموقع غير لما يكون معتمد ومنشور.')}
                </small>
              </div>

              <label className="settings-field nb-wide">
                <span>{t('المؤهلات')}</span>
                <input
                  type="text"
                  value={form.credentials}
                  onChange={(e) => set('credentials', e.target.value)}
                  placeholder={t('مثال: بكالوريوس تمريض · ترخيص نقابة التمريض')}
                />
              </label>

              <div className="settings-field nb-wide team-cats">
                <span>{t('تصنيفات الفريق')}</span>
                <small className="settings-note">
                  {t('اختار تصنيف أو أكتر، والزائر بيفلتر بيهم في صفحة الفريق.')}
                </small>
                <div className="cat-row">
                  {TEAM_CATEGORIES.map((cat) => {
                    const on = (form.categories || []).includes(cat)
                    return (
                      <button
                        type="button"
                        key={cat}
                        className={`cat-chip${on ? ' is-on' : ''}`}
                        aria-pressed={on}
                        onClick={() =>
                          set(
                            'categories',
                            on
                              ? (form.categories || []).filter((item) => item !== cat)
                              : [...(form.categories || []), cat]
                          )
                        }
                      >
                        {t(cat)}
                      </button>
                    )
                  })}
                </div>
              </div>

              <ChipField
                label={t('اللغات')}
                hint={t('مثال: العربية، الإنجليزية.')}
                values={form.languages}
                onChange={(next) => set('languages', next)}
                placeholder={t('اكتب لغة واضغط إضافة')}
              />

              <ChipField
                label={t('مناطق العمل المتاحة')}
                hint={t('المناطق اللي العضو بيغطيها؛ الزائر بيفلتر بيها في صفحة الفريق.')}
                values={form.areas}
                onChange={(next) => set('areas', next)}
                placeholder={t('مثال: مدينة نصر')}
              />

              <ChipField
                label={t('الخدمات التي يستطيع تقديمها')}
                hint={t('مثال: حقن ومحاليل، غيار جروح.')}
                values={form.services}
                onChange={(next) => set('services', next)}
                placeholder={t('اكتب خدمة واضغط إضافة')}
              />

              <div className="settings-field nb-wide team-upload">
                <span>{t('الصورة')}</span>
                <div className="team-upload-row">
                  {form.photo_url ? (
                    <img className="team-upload-preview" src={teamFileUrl(form.photo_url)} alt="" />
                  ) : (
                    <span className="team-upload-preview team-photo-empty" aria-hidden="true">
                      {(form.name || '?').slice(0, 1)}
                    </span>
                  )}

                  <div className="team-upload-actions">
                    <label className="team-upload-pick">
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        onChange={(e) => pickPhoto(e.target.files && e.target.files[0])}
                        disabled={uploading === 'photo'}
                      />
                      {uploading === 'photo'
                        ? t('بيرفع...')
                        : form.photo_url
                          ? t('استبدال الصورة')
                          : t('اختار صورة من جهازك')}
                    </label>

                    {form.photo_url ? (
                      <button type="button" className="team-upload-remove" onClick={clearPhoto}>
                        {t('مسح الصورة')}
                      </button>
                    ) : null}
                  </div>
                </div>
                <small className="settings-note">{t('صورة واحدة، بحد أقصى ٥ ميجا (JPG أو PNG أو WebP).')}</small>
              </div>

              <div className="settings-field nb-wide team-certs">
                <span>{t('الشهادات')}</span>
                <small className="settings-note">
                  {t('كل شهادة باسمها وصورتها أو ملفها، وبتظهر على كارت الفريق في الموقع.')}
                </small>

                {form.certificates.length === 0 ? (
                  <p className="team-certs-empty">{t('مفيش شهادات مضافة.')}</p>
                ) : (
                  <ul className="team-certs-list">
                    {form.certificates.map((cert, index) => (
                      <li key={`${cert.path || 'new'}-${index}`} className="team-cert-row">
                        <input
                          type="text"
                          className="team-cert-title"
                          value={cert.title || ''}
                          placeholder={t('اسم الشهادة')}
                          onChange={(e) => setCert(index, 'title', e.target.value)}
                        />

                        <input
                          type="text"
                          className="team-cert-issuer"
                          value={cert.issuer || ''}
                          placeholder={t('الجهة المانحة')}
                          onChange={(e) => setCert(index, 'issuer', e.target.value)}
                        />

                        {cert.path ? (
                          <a
                            className="team-cert-file"
                            href={teamFileUrl(cert.path)}
                            target="_blank"
                            rel="noreferrer"
                          >
                            {cert.type === 'pdf' ? t('ملف PDF') : t('صورة')}
                          </a>
                        ) : null}

                        <label className="team-upload-pick team-cert-pick">
                          <input
                            type="file"
                            accept="image/jpeg,image/png,image/webp,application/pdf"
                            onChange={(e) => pickCert(index, e.target.files && e.target.files[0])}
                            disabled={uploading === `cert-${index}`}
                          />
                          {uploading === `cert-${index}`
                            ? t('بيرفع...')
                            : cert.path
                              ? t('استبدال')
                              : t('ارفع صورة أو PDF')}
                        </label>

                        <button
                          type="button"
                          className="team-upload-remove"
                          onClick={() => removeCert(index)}
                        >
                          {t('حذف')}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}

                <button
                  type="button"
                  className="team-cert-add"
                  onClick={() =>
                    setForm((prev) => ({
                      ...prev,
                      certificates: [...prev.certificates, { title: '', issuer: '', path: '', type: 'image' }],
                    }))
                  }
                >
                  + {t('شهادة جديدة')}
                </button>
              </div>

              <label className="settings-field nb-wide">
                <span>{t('نبذة قصيرة')}</span>
                <textarea rows={2} value={form.bio} onChange={(e) => set('bio', e.target.value)} />
              </label>

              <label className="settings-field">
                <span>{t('الترتيب')}</span>
                <input
                  type="number"
                  inputMode="numeric"
                  value={form.sort_order}
                  onChange={(e) => set('sort_order', e.target.value)}
                />
              </label>

              <label className="nb-override">
                <input type="checkbox" checked={form.active} onChange={(e) => set('active', e.target.checked)} />
                <span>{t('ظاهر في صفحة الفريق')}</span>
              </label>
            </div>

            <div className="nb-actions">
              <button type="button" className="nb-save" onClick={save} disabled={busy}>
                {busy ? t('بيحفظ...') : t('حفظ')}
              </button>
              <button type="button" className="nb-ghost" onClick={() => setForm(null)}>
                {t('إلغاء')}
              </button>
            </div>
          </div>
        </div>
      )}

      {crop ? (
        <PhotoCrop
          file={crop.file}
          busy={Boolean(uploading)}
          onCancel={() => setCrop(null)}
          onDone={(cropped) =>
            crop.target === 'photo' ? uploadPhoto(cropped) : uploadCertCropped(crop.target, cropped)
          }
        />
      ) : null}

    </div>
  )
}
