import { useCallback, useEffect, useState } from 'react'
import { useLang } from '../i18n'
import { toast } from '../lib/toast'
import { adminNursesList, deleteNurse, saveNurse } from '../lib/team'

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
}

export default function AdminTeam() {
  const { t } = useLang()
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [failed, setFailed] = useState('')
  const [form, setForm] = useState(null)
  const [busy, setBusy] = useState(false)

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

  const set = (key, value) => setForm((prev) => ({ ...prev, [key]: value }))

  async function save() {
    if (!form || busy) return
    if (!form.name.trim()) {
      toast.error(t('الاسم مطلوب'))
      return
    }
    setBusy(true)
    try {
      await saveNurse(form)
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
                  {row.is_example ? <span className="team-example-chip">{t('مثال')}</span> : null}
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
                <button type="button" onClick={() => setForm({ ...EMPTY, ...row, experience_years: row.experience_years ?? '' })}>
                  {t('تعديل')}
                </button>
                <button type="button" onClick={() => toggleActive(row)} disabled={busy}>
                  {row.active ? t('اخفيه') : t('انشره')}
                </button>
                <button type="button" className="team-del" onClick={() => remove(row)} disabled={busy}>
                  {t('حذف')}
                </button>
              </div>
            </li>
          ))}
        </ul>
      </section>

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

              <label className="settings-field nb-wide">
                <span>{t('المؤهلات')}</span>
                <input
                  type="text"
                  value={form.credentials}
                  onChange={(e) => set('credentials', e.target.value)}
                  placeholder={t('مثال: بكالوريوس تمريض · ترخيص نقابة التمريض')}
                />
              </label>

              <label className="settings-field nb-wide">
                <span>{t('رابط الصورة')}</span>
                <input
                  type="url"
                  dir="ltr"
                  value={form.photo_url}
                  onChange={(e) => set('photo_url', e.target.value)}
                  placeholder="https://..."
                />
              </label>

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
    </div>
  )
}
