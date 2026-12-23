import { useEffect, useState } from 'react'
import { useLang } from '../i18n'
import { toast } from '../lib/toast'
import { useScrollLock } from '../lib/scrollLock'
import { activityLog, permissionsList, setPermission } from '../lib/team'

/* أدوات الفريق: سجل النشاطات (كل تعديل بيتسجل من الداتابيز نفسها)،
   وصلاحيات كل أدمن على حدة. */

const PERMS = [
  ['can_view_team', 'مشاهدة بيانات الفريق'],
  ['can_add', 'إضافة أعضاء'],
  ['can_edit', 'تعديل البيانات'],
  ['can_approve', 'اعتماد الأعضاء'],
  ['can_schedule', 'إدارة الجداول'],
  ['can_dues', 'إدارة المستحقات'],
  ['can_reports', 'مشاهدة التقارير والسجل'],
  ['can_archive', 'أرشفة الأعضاء'],
]

const ENTITY_LABEL = {
  nurses: 'بيانات عضو',
  nurse_documents: 'مستند',
  nurse_notes: 'ملاحظة/شكوى',
  nurse_dues: 'مستحقات',
  nurse_schedule: 'جدول/إجازة',
  nurse_attendance: 'حضور',
  bookings: 'حجز',
}

const ACTION_LABEL = { insert: 'إضافة', update: 'تعديل', delete: 'حذف' }

function when(value) {
  try {
    return new Date(value).toLocaleString('ar-EG', { dateStyle: 'short', timeStyle: 'short' })
  } catch (e) {
    return value
  }
}

export function AdminActivityLog({ entityId, title, onClose }) {
  const { t } = useLang()
  useScrollLock(true)
  const [rows, setRows] = useState(null)

  useEffect(() => {
    let alive = true
    activityLog(150, entityId || null)
      .then((data) => {
        if (alive) setRows(data)
      })
      .catch((e) => {
        if (alive) {
          setRows([])
          toast.error(t('مش قادر أجيب السجل'), String(e.message || e))
        }
      })
    return () => {
      alive = false
    }
  }, [entityId, t])

  return (
    <div className="nb-backdrop" role="dialog" aria-modal="true">
      <div className="nb-card nurse-file-card">
        <div className="nb-head">
          <h3>{title || t('سجل النشاطات')}</h3>
          <button type="button" className="nb-close" onClick={onClose} aria-label={t('إغلاق')}>
            ×
          </button>
        </div>

        {rows === null ? <p className="settings-note">{t('بيحمّل...')}</p> : null}
        {rows && rows.length === 0 ? <p className="settings-note">{t('مفيش حركات مسجلة.')}</p> : null}

        {rows && rows.length > 0 ? (
          <ul className="activity-list">
            {rows.map((row) => (
              <li key={row.id}>
                <span className="activity-when">{when(row.created_at)}</span>
                <span className="activity-what">
                  <strong>{t(ACTION_LABEL[row.action] || row.action)}</strong>{' '}
                  {t(ENTITY_LABEL[row.entity] || row.entity)}
                  {row.summary ? ` — ${row.summary}` : ''}
                </span>
                <span className="activity-who" dir="ltr">
                  {row.actor_email || '—'}
                </span>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </div>
  )
}

export function AdminPermissions({ onClose }) {
  const { t } = useLang()
  useScrollLock(true)
  const [rows, setRows] = useState(null)

  const load = () =>
    permissionsList()
      .then((data) => setRows(data))
      .catch((e) => {
        setRows([])
        toast.error(t('مش قادر أجيب الصلاحيات'), String(e.message || e))
      })

  useEffect(() => {
    load()
  }, [])

  async function toggle(userId, perm, value) {
    try {
      await setPermission(userId, perm, value)
      await load()
    } catch (e) {
      toast.error(t('مش قادر أغيّر الصلاحية'), String(e.message || e))
    }
  }

  return (
    <div className="nb-backdrop" role="dialog" aria-modal="true">
      <div className="nb-card nurse-file-card">
        <div className="nb-head">
          <h3>{t('صلاحيات الفريق')}</h3>
          <button type="button" className="nb-close" onClick={onClose} aria-label={t('إغلاق')}>
            ×
          </button>
        </div>

        <p className="settings-note">
          {t('الأدمن اللي من غير صف هنا بياخد كل الصلاحيات. أي تغيير بيتطبق على الداتابيز نفسها، مش على الواجهة بس.')}
        </p>

        {rows === null ? <p className="settings-note">{t('بيحمّل...')}</p> : null}

        {(rows || []).map((user) => (
          <div key={user.user_id} className="perm-block">
            <strong dir="ltr">{user.email}</strong>
            <div className="perm-grid">
              {PERMS.map(([key, label]) => (
                <label key={key} className="perm-item">
                  <input
                    type="checkbox"
                    checked={Boolean(user[key])}
                    onChange={(e) => toggle(user.user_id, key, e.target.checked)}
                  />
                  <span>{t(label)}</span>
                </label>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
