import { useEffect, useState } from 'react'
import { useLang } from '../i18n'
import { toast } from '../lib/toast'
import { services } from '../data/services'
import {
  getSettings,
  listNurses,
  listServicePrices,
  saveNurse,
  saveServicePrice,
  saveSetting,
  deleteNurse,
} from '../lib/finance'

const DURATIONS = ['زيارة', 'إقامة', '8 ساعات', '12 ساعة', '24 ساعة', 'شهر كامل']

/* لوحة الأسعار والممرضين والإعدادات المالية اللي ملف الإكسل بيقرأ منها */
function AdminFinance() {
  const { t } = useLang()
  const [tab, setTab] = useState('prices')

  const [settings, setSettings] = useState({ commission: '20', urgent_fee_pct: '50', default_wage: '120' })
  const [prices, setPrices] = useState({})
  const [nurses, setNurses] = useState([])
  const [newNurse, setNewNurse] = useState({ name: '', phone: '', default_wage: '' })
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    getSettings()
      .then((rows) => {
        setSettings((prev) => ({ ...prev, ...rows }))
        localStorage.setItem('medcare-commission', rows.commission || '20')
        localStorage.setItem('medcare-urgent-fee-pct', rows.urgent_fee_pct || '50')
        localStorage.setItem('medcare-nurse-wage', rows.default_wage || '120')
      })
      .catch(() => {})

    listServicePrices()
      .then((rows) => {
        const map = {}
        rows.forEach((row) => {
          map[`${row.service}|${row.duration}`] = row
        })
        setPrices(map)
      })
      .catch(() => {})

    listNurses().then(setNurses).catch(() => {})
  }, [])

  async function saveSettings() {
    setBusy(true)
    try {
      await saveSetting('commission', settings.commission)
      await saveSetting('urgent_fee_pct', settings.urgent_fee_pct)
      await saveSetting('default_wage', settings.default_wage)
      localStorage.setItem('medcare-commission', settings.commission)
      localStorage.setItem('medcare-urgent-fee-pct', settings.urgent_fee_pct)
      localStorage.setItem('medcare-nurse-wage', settings.default_wage)
      toast.success(t('الإعدادات اتحفظت'))
    } catch (e) {
      toast.error(t('مش قادر أحفظ الإعدادات'))
    }
    setBusy(false)
  }

  async function savePrice(service, duration, field, value) {
    const key = `${service}|${duration}`
    const row = { ...(prices[key] || {}), service, duration, price: 0, urgent_fee: 0, [field]: value }
    setPrices({ ...prices, [key]: row })

    try {
      await saveServicePrice(row)
    } catch (e) {
      toast.error(t('مش قادر أحفظ السعر'))
    }
  }

  async function addNurse() {
    if (!newNurse.name.trim()) return
    setBusy(true)
    try {
      await saveNurse({ ...newNurse, default_wage: Number(newNurse.default_wage) || 0 })
      setNurses(await listNurses())
      setNewNurse({ name: '', phone: '', default_wage: '' })
      toast.success(t('الممرض اتضاف'))
    } catch (e) {
      toast.error(t('مش قادر أضيف الممرض'))
    }
    setBusy(false)
  }

  async function removeNurse(id) {
    if (!window.confirm(t('تحذف الممرض من القائمة؟'))) return
    try {
      await deleteNurse(id)
      setNurses(await listNurses())
    } catch (e) {
      toast.error(t('مش قادر أحذف الممرض'))
    }
  }

  const serviceNames = services.map((s) => s.title)

  return (
    <section className="admin-finance">
      <header className="admin-finance-head">
        <h2>{t('الأسعار والممرضين والإعدادات')}</h2>
        <p>{t('اللي تحفظه هنا هو اللي بينزل في ملف الإكسل وفي حساب كل حجز.')}</p>
      </header>

      <div className="admin-finance-tabs">
        {[
          ['prices', t('أسعار الخدمات')],
          ['nurses', t('الممرضين')],
          ['settings', t('الإعدادات')],
        ].map(([key, label]) => (
          <button
            key={key}
            type="button"
            className={tab === key ? 'active' : ''}
            onClick={() => setTab(key)}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'settings' && (
        <div className="admin-finance-card">
          <div className="admin-finance-grid">
            <label>
              <span>{t('نسبة عمولة ميدكير %')}</span>
              <input
                type="number"
                value={settings.commission ?? ''}
                onChange={(e) => setSettings({ ...settings, commission: e.target.value })}
              />
            </label>
            <label>
              <span>{t('رسوم الطلب العاجل % من سعر الخدمة')}</span>
              <input
                type="number"
                value={settings.urgent_fee_pct ?? ''}
                onChange={(e) => setSettings({ ...settings, urgent_fee_pct: e.target.value })}
              />
            </label>
            <label>
              <span>{t('أجر الممرض الافتراضي (ج.م)')}</span>
              <input
                type="number"
                value={settings.default_wage ?? ''}
                onChange={(e) => setSettings({ ...settings, default_wage: e.target.value })}
              />
            </label>
          </div>

          <button type="button" className="main-button" onClick={saveSettings} disabled={busy}>
            {busy ? t('بيتحفظ...') : t('احفظ الإعدادات')}
          </button>
        </div>
      )}

      {tab === 'prices' && (
        <div className="admin-finance-card">
          <div className="admin-prices-scroll">
            <table className="admin-prices">
              <thead>
                <tr>
                  <th>{t('الخدمة')}</th>
                  {DURATIONS.map((d) => (
                    <th key={d}>{t(d)}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {serviceNames.map((service) => (
                  <tr key={service}>
                    <td>{t(service)}</td>
                    {DURATIONS.map((duration) => {
                      const row = prices[`${service}|${duration}`] || {}
                      return (
                        <td key={duration}>
                          <input
                            type="number"
                            min="0"
                            step="5"
                            value={row.price ?? ''}
                            placeholder="0"
                            onChange={(e) => savePrice(service, duration, 'price', e.target.value)}
                          />
                        </td>
                      )
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="admin-finance-note">
            {t('السعر بيتحفظ أول ما تخرج من الخانة، وبيتسجل تلقائي على أي حجز جديد بنفس الخدمة والمدة.')}
          </p>
        </div>
      )}

      {tab === 'nurses' && (
        <div className="admin-finance-card">
          <div className="admin-finance-grid">
            <label>
              <span>{t('اسم الممرض')}</span>
              <input
                type="text"
                value={newNurse.name}
                onChange={(e) => setNewNurse({ ...newNurse, name: e.target.value })}
              />
            </label>
            <label>
              <span>{t('الموبايل')}</span>
              <input
                type="tel"
                value={newNurse.phone}
                onChange={(e) => setNewNurse({ ...newNurse, phone: e.target.value })}
              />
            </label>
            <label>
              <span>{t('أجره الافتراضي')}</span>
              <input
                type="number"
                value={newNurse.default_wage}
                onChange={(e) => setNewNurse({ ...newNurse, default_wage: e.target.value })}
              />
            </label>
          </div>

          <button type="button" className="main-button" onClick={addNurse} disabled={busy}>
            {t('ضيف ممرض')}
          </button>

          {nurses.length > 0 && (
            <ul className="admin-nurses">
              {nurses.map((nurse) => (
                <li key={nurse.id}>
                  <strong>{nurse.name}</strong>
                  <span dir="ltr">{nurse.phone || '-'}</span>
                  <span>
                    {t('الأجر')}: {Number(nurse.default_wage) || 0}
                  </span>
                  <button type="button" onClick={() => removeNurse(nurse.id)}>
                    {t('حذف')}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  )
}

export default AdminFinance
