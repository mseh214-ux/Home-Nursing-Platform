import { useEffect, useState } from 'react'
import { toast } from '../../lib/toast'
import {
  listAddresses,
  logActivity,
  makeDefaultAddress,
  removeAddress,
  saveAddress,
} from '../../lib/accountData'
import { GOVERNORATES } from '../../data/egypt'
import AreaField from '../AreaField'
import Select from '../Select'
import { SectionIcon } from './sections'

const LABELS = [
  { value: 'home', ar: 'البيت', en: 'Home' },
  { value: 'work', ar: 'الشغل', en: 'Work' },
  { value: 'family', ar: 'بيت العيلة', en: 'Family home' },
  { value: 'other', ar: 'مكان تاني', en: 'Other' },
]

const EMPTY = {
  id: '',
  label: 'home',
  governorate: '',
  area: '',
  address: '',
  landmark: '',
  phone: '',
  is_default: false,
}

function AddressesSection({ user, profile, ar }) {
  const L = (a, e) => (ar ? a : e)
  const userId = user && user.id
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const [form, setForm] = useState(null)
  const [saving, setSaving] = useState(false)
  const [confirmId, setConfirmId] = useState('')

  const load = () => {
    if (!userId) return Promise.resolve()
    setLoading(true)
    return listAddresses(userId)
      .then((list) => {
        setRows(list)
        setError(false)
      })
      .catch(() => setError(true))
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    load()
  }, [userId])

  const labelText = (value) => {
    const hit = LABELS.find((l) => l.value === value)
    return hit ? L(hit.ar, hit.en) : value || L('عنوان', 'Address')
  }

  const set = (key) => (event) => {
    const value = event.target.value
    setForm((prev) => ({ ...prev, [key]: value }))
  }

  const startAdd = () =>
    setForm({
      ...EMPTY,
      governorate: (profile && profile.governorate) || '',
      area: (profile && profile.area) || '',
      phone: (profile && profile.phone) || '',
      is_default: rows.length === 0,
    })

  const startEdit = (row) => setForm({ ...EMPTY, ...row })

  const submit = async (event) => {
    event.preventDefault()
    if (!form.address || form.address.trim().length < 8) {
      toast.error(L('اكتب العنوان بالتفصيل', 'Enter the full address'))
      return
    }
    if (!form.governorate) {
      toast.error(L('اختار المحافظة', 'Select the governorate'))
      return
    }
    setSaving(true)
    try {
      await saveAddress(userId, form)
      await logActivity(
        userId,
        form.id ? 'address.update' : 'address.add',
        `${labelText(form.label)} — ${form.area || form.governorate}`,
      )
      toast.success(form.id ? L('تم تحديث العنوان', 'Address updated') : L('تم حفظ العنوان', 'Address saved'))
      setForm(null)
      await load()
    } catch (err) {
      toast.error(
        L('مقدرناش نحفظ العنوان', 'Could not save the address'),
        err && err.message ? err.message : '',
      )
    } finally {
      setSaving(false)
    }
  }

  const setDefault = async (row) => {
    try {
      await makeDefaultAddress(userId, row.id)
      await logActivity(userId, 'address.default', `${labelText(row.label)} — ${row.area || row.governorate}`)
      await load()
      toast.success(L('بقى العنوان الافتراضي', 'Set as the default address'))
    } catch (err) {
      toast.error(L('مقدرناش نغيّر الافتراضي', 'Could not change the default'))
    }
  }

  const remove = async (row) => {
    try {
      await removeAddress(row.id)
      await logActivity(userId, 'address.remove', `${labelText(row.label)} — ${row.area || row.governorate}`)
      setRows((list) => list.filter((item) => item.id !== row.id))
      setConfirmId('')
      toast.success(L('تم حذف العنوان', 'Address removed'))
    } catch (err) {
      toast.error(L('مقدرناش نحذف العنوان', 'Could not delete the address'))
    }
  }

  return (
    <section className="account-card">
      <div className="acc-card-head">
        <div>
          <p className="account-note">
            {L('احفظ عنوان البيت والشغل مرة واحدة، واختار العنوان في الحجز من غير ما تكتبه كل مرة.',
               'Save home and work once, then pick the address at booking instead of typing it again.')}
          </p>
        </div>
        {!form && (
          <button type="button" className="main-button acc-btn-inline" onClick={startAdd}>
            <SectionIcon name="plus" />
            {L('إضافة عنوان', 'Add an address')}
          </button>
        )}
      </div>

      {form && (
        <form className="profile-form acc-form" onSubmit={submit} noValidate>
          <label className="auth-field">
            <span>{L('اسم العنوان', 'Address name')}</span>
            <Select value={form.label || ''} onChange={(value) => setForm((prev) => ({ ...prev, label: value }))}>
              {LABELS.map((l) => (
                <option key={l.value} value={l.value}>{L(l.ar, l.en)}</option>
              ))}
            </Select>
          </label>
          <label className="auth-field">
            <span>{L('المحافظة', 'Governorate')}</span>
            <Select
              value={form.governorate || ''}
              onChange={(value) => setForm((prev) => ({ ...prev, governorate: value, area: '' }))}
            >
              <option value="">{L('اختار المحافظة', 'Select governorate')}</option>
              {GOVERNORATES.map((g) => (
                <option key={g} value={g}>{g}</option>
              ))}
            </Select>
          </label>
          <AreaField
            governorate={form.governorate || ''}
            value={form.area || ''}
            onChange={(area) => setForm((prev) => ({ ...prev, area }))}
            label={L('المنطقة', 'Area')}
            chooseLabel={L('اختار المنطقة', 'Select area')}
            placeholder={L('اكتب اسم المنطقة', 'Type the area name')}
            otherLabel={L('منطقة تانية', 'Another area')}
          />
          <label className="auth-field">
            <span>{L('رقم الموبايل عند العنوان (اختياري)', 'Phone at this address (optional)')}</span>
            <input type="tel" inputMode="numeric" value={form.phone || ''} onChange={set('phone')} />
          </label>
          <label className="auth-field profile-wide">
            <span>{L('العنوان بالتفصيل', 'Full address')}</span>
            <textarea rows={3} value={form.address || ''} onChange={set('address')} required />
          </label>
          <label className="auth-field profile-wide">
            <span>{L('علامة مميزة تساعد الممرض (اختياري)', 'A landmark that helps the nurse (optional)')}</span>
            <input type="text" value={form.landmark || ''} onChange={set('landmark')} />
          </label>
          <label className="acc-check profile-wide">
            <input
              type="checkbox"
              checked={Boolean(form.is_default)}
              onChange={(event) => setForm((prev) => ({ ...prev, is_default: event.target.checked }))}
            />
            <span>{L('خليه العنوان الافتراضي', 'Make this the default address')}</span>
          </label>
          <div className="profile-actions">
            <button type="submit" className="main-button" disabled={saving}>
              {saving ? L('بيتحفظ…', 'Saving…') : L('حفظ العنوان', 'Save address')}
            </button>
            <button type="button" className="account-ghost" onClick={() => setForm(null)} disabled={saving}>
              {L('إلغاء', 'Cancel')}
            </button>
          </div>
        </form>
      )}

      {loading && <p className="account-note">{L('لحظة…', 'One moment…')}</p>}

      {!loading && error && (
        <p className="account-note">
          {L('مش قادرين نجيب عناوينك دلوقتي.', 'Could not load your addresses right now.')}
        </p>
      )}

      {!loading && !error && rows.length === 0 && !form && (
        <div className="acc-empty">
          <span className="acc-empty-icon"><SectionIcon name="pin" /></span>
          <p>
            {L('مفيش عناوين محفوظة. ضيف عنوان البيت وهيبقى جاهز في أي حجز.',
               'No saved addresses yet. Add your home address and it will be ready at every booking.')}
          </p>
        </div>
      )}

      {rows.length > 0 && (
        <ul className="acc-addresses">
          {rows.map((row) => (
            <li key={row.id} className={`acc-address${row.is_default ? ' is-default' : ''}`}>
              <span className="acc-address-icon"><SectionIcon name="pin" /></span>
              <div className="acc-address-body">
                <div className="acc-person-top">
                  <strong>{labelText(row.label)}</strong>
                  {row.is_default && <span className="acc-chip ok">{L('افتراضي', 'Default')}</span>}
                </div>
                <p className="account-note">
                  {[row.governorate, row.area].filter(Boolean).join(' · ')}
                </p>
                <p className="acc-address-line">{row.address}</p>
                {row.landmark && <p className="account-note">{row.landmark}</p>}
                {row.phone && <p className="account-note" dir="ltr">{row.phone}</p>}

                {confirmId === row.id ? (
                  <div className="acc-person-confirm">
                    <span>{L('تأكد إنك عايز تحذف العنوان؟', 'Remove this address?')}</span>
                    <button type="button" className="danger-button" onClick={() => remove(row)}>
                      {L('حذف', 'Delete')}
                    </button>
                    <button type="button" className="account-ghost" onClick={() => setConfirmId('')}>
                      {L('إلغاء', 'Cancel')}
                    </button>
                  </div>
                ) : (
                  <div className="acc-person-actions">
                    <button type="button" className="acc-link" onClick={() => startEdit(row)}>
                      {L('تعديل', 'Edit')}
                    </button>
                    {!row.is_default && (
                      <button type="button" className="acc-link" onClick={() => setDefault(row)}>
                        {L('خليه الافتراضي', 'Make default')}
                      </button>
                    )}
                    <button type="button" className="acc-link danger" onClick={() => setConfirmId(row.id)}>
                      {L('حذف', 'Remove')}
                    </button>
                  </div>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

export default AddressesSection
