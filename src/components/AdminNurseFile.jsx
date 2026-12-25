import { useCallback, useEffect, useState } from 'react'
import { useLang } from '../i18n'
import { toast } from '../lib/toast'
import { useScrollLock } from '../lib/scrollLock'
import { AdminActivityLog } from './AdminTeamTools'
import { exportRowsToExcel, printStatement } from '../lib/teamExport'
import {
  addNurseAttendance,
  addNurseDocument,
  addNurseDue,
  addNurseNote,
  addNurseSchedule,
  deleteNurseAttendance,
  deleteNurseDocument,
  deleteNurseDue,
  deleteNurseNote,
  deleteNurseSchedule,
  nurseFile,
  privateFileUrl,
  removePrivateFile,
  resolveNurseNote,
  uploadPrivateFile,
} from '../lib/team'
import Select from './Select'

/* ملف العضو: كل حاجة عن الممرض/ة في مكان واحد — مستندات، جدول وإجازات،
   حضور، ملاحظات وشكاوى، مستحقات وكشف حساب، وملخص أداء. */

const DOC_KINDS = [
  ['licence', 'ترخيص'],
  ['certificate', 'شهادة'],
  ['id', 'إثبات هوية'],
  ['contract', 'عقد'],
  ['other', 'ملف تاني'],
]

const ATT_STATUS = [
  ['present', 'حاضر'],
  ['late', 'متأخر'],
  ['absent', 'غايب'],
]

const money = (value) => Number(value || 0).toLocaleString('en-US', { maximumFractionDigits: 2 })

export default function AdminNurseFile({ nurseId, onClose, onChanged }) {
  const { t } = useLang()
  useScrollLock(true)

  const [tab, setTab] = useState('overview')
  const [file, setFile] = useState(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [logOpen, setLogOpen] = useState(false)

  const [docTitle, setDocTitle] = useState('')
  const [docKind, setDocKind] = useState('licence')
  const [docExpires, setDocExpires] = useState('')
  const [docUploading, setDocUploading] = useState(false)

  const [noteKind, setNoteKind] = useState('note')
  const [noteBody, setNoteBody] = useState('')

  const [dueKind, setDueKind] = useState('due')
  const [dueAmount, setDueAmount] = useState('')
  const [dueNote, setDueNote] = useState('')
  const [dueDate, setDueDate] = useState('')

  const [schedKind, setSchedKind] = useState('shift')
  const [schedStart, setSchedStart] = useState('')
  const [schedEnd, setSchedEnd] = useState('')
  const [schedNote, setSchedNote] = useState('')

  const [attDay, setAttDay] = useState('')
  const [attStatus, setAttStatus] = useState('present')
  const [attNote, setAttNote] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    try {
      setFile(await nurseFile(nurseId))
    } catch (e) {
      toast.error(t('مش قادر أجيب ملف العضو'))
    }
    setLoading(false)
  }, [nurseId, t])

  useEffect(() => {
    load()
  }, [load])

  async function run(action, success) {
    setBusy(true)
    try {
      await action()
      if (success) toast.success(t(success))
      await load()
      if (onChanged) onChanged()
    } catch (e) {
      toast.error(t('العملية ماحصلتش'), String(e.message || e))
    }
    setBusy(false)
  }

  async function pickDocument(fileInput) {
    if (!fileInput) return
    if (!docTitle.trim()) {
      toast.error(t('اكتب اسم المستند الأول'))
      return
    }
    setDocUploading(true)
    try {
      const up = await uploadPrivateFile(fileInput, nurseId)
      await addNurseDocument({
        nurseId,
        title: docTitle.trim(),
        kind: docKind,
        path: up.path,
        mime: up.mime,
        size: up.size,
        expires: docExpires || null,
      })
      setDocTitle('')
      setDocExpires('')
      toast.success(t('المستند اتحفظ في الباكت الخاص'))
      await load()
      if (onChanged) onChanged()
    } catch (e) {
      toast.error(t('مش قادر أرفع المستند'), String(e.message || e))
    }
    setDocUploading(false)
  }

  async function openDocument(path) {
    const url = await privateFileUrl(path)
    if (url) window.open(url, '_blank', 'noreferrer')
    else toast.error(t('مش قادر أفتح المستند'))
  }

  const summary = file?.summary || {}
  const balance = Number(summary.dues_total || 0) - Number(summary.payments_total || 0)

  return (
    <div className="nb-backdrop" role="dialog" aria-modal="true">
      <div className="nb-card nurse-file-card">
        <div className="nb-head">
          <h3>{file?.nurse?.name || t('ملف العضو')}</h3>
          <div className="nurse-file-head-tools">
            <button type="button" className="team-tool-btn" onClick={() => setLogOpen(true)}>
              {t('سجل العضو')}
            </button>
            <button type="button" className="nb-close" onClick={onClose} aria-label={t('إغلاق')}>
              ×
            </button>
          </div>
        </div>

        {logOpen ? (
          <AdminActivityLog
            entityId={nurseId}
            title={t('سجل العضو')}
            onClose={() => setLogOpen(false)}
          />
        ) : null}

        <div className="nurse-file-tabs" role="tablist">
          {[
            ['overview', 'نظرة عامة'],
            ['documents', 'المستندات'],
            ['schedule', 'الجدول والإجازات'],
            ['attendance', 'الحضور'],
            ['notes', 'ملاحظات وشكاوى'],
            ['dues', 'المستحقات'],
          ].map(([key, label]) => (
            <button
              type="button"
              key={key}
              role="tab"
              aria-selected={tab === key}
              className={tab === key ? 'nurse-file-tab is-on' : 'nurse-file-tab'}
              onClick={() => setTab(key)}
            >
              {t(label)}
            </button>
          ))}
        </div>

        {loading ? <p className="settings-note">{t('بيحمّل...')}</p> : null}

        {!loading && tab === 'overview' ? (
          <div className="nurse-file-panel">
            <div className="nurse-summary-grid">
              <div>
                <strong>{summary.bookings_total || 0}</strong>
                <span>{t('حجوزات مرتبطة')}</span>
              </div>
              <div>
                <strong>{summary.bookings_completed || 0}</strong>
                <span>{t('زيارات مكتملة')}</span>
              </div>
              <div>
                <strong>
                  {summary.rating_count > 0 ? `${Number(summary.rating_avg).toFixed(1)} ★` : '—'}
                </strong>
                <span>{t('التقييم')} ({summary.rating_count || 0})</span>
              </div>
              <div>
                <strong>{summary.attendance_present || 0}</strong>
                <span>{t('أيام حضور')}</span>
              </div>
              <div>
                <strong>{summary.attendance_absent || 0}</strong>
                <span>{t('أيام غياب')}</span>
              </div>
              <div>
                <strong>{money(balance)}</strong>
                <span>{t('الرصيد المستحق')}</span>
              </div>
            </div>

            <p className="settings-note">
              {t('الرصيد = المستحقات ناقص المدفوع. كل رقم هنا جاي من سجلات مسجّلة، مش تقدير.')}
            </p>

            {Array.isArray(file?.bookings) && file.bookings.length > 0 ? (
              <div className="nurse-file-table">
                <h4>{t('آخر الحجوزات')}</h4>
                <ul>
                  {file.bookings.slice(0, 8).map((b) => (
                    <li key={b.id}>
                      <span dir="ltr">{b.code}</span>
                      <span>{b.service || '—'}</span>
                      <span>{b.status || '—'}</span>
                      <span>{b.rating ? `${b.rating} ★` : '—'}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : (
              <p className="settings-note">{t('مفيش حجوزات مرتبطة بالعضو ده لحد الآن.')}</p>
            )}
          </div>
        ) : null}

        {!loading && tab === 'documents' ? (
          <div className="nurse-file-panel">
            <div className="nurse-file-form">
              <input
                type="text"
                value={docTitle}
                placeholder={t('اسم المستند')}
                onChange={(e) => setDocTitle(e.target.value)}
              />
              <Select
                value={docKind}
                onChange={(next) => setDocKind(next)}
                ariaLabel={t('نوع المستند')}
                options={DOC_KINDS.map(([value, label]) => ({ value, label: t(label) }))}
              />
              <input type="date" value={docExpires} onChange={(e) => setDocExpires(e.target.value)} />
              <label className="team-upload-pick">
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,application/pdf"
                  disabled={docUploading}
                  onChange={(e) => pickDocument(e.target.files && e.target.files[0])}
                />
                {docUploading ? t('بيرفع...') : t('ارفع مستند')}
              </label>
            </div>
            <p className="settings-note">
              {t('المستندات بتتحفظ في باكت خاص، مش بيتفتح غير من اللوحة للأدمن.')}
            </p>

            {Array.isArray(file?.documents) && file.documents.length > 0 ? (
              <ul className="nurse-file-list">
                {file.documents.map((doc) => (
                  <li key={doc.id}>
                    <span className="nurse-file-main">{doc.title}</span>
                    <span className="settings-note">
                      {t(DOC_KINDS.find(([k]) => k === doc.kind)?.[1] || 'ملف تاني')}
                      {doc.expires_on ? ` · ${t('ينتهي')} ${doc.expires_on}` : ''}
                    </span>
                    <button type="button" className="nb-ghost" onClick={() => openDocument(doc.path)}>
                      {t('فتح')}
                    </button>
                    <button
                      type="button"
                      className="team-upload-remove"
                      disabled={busy}
                      onClick={() =>
                        run(async () => {
                          const res = await deleteNurseDocument(doc.id)
                          if (res && res.path) await removePrivateFile(res.path)
                        }, 'المستند اتمسح')
                      }
                    >
                      {t('حذف')}
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="settings-note">{t('مفيش مستندات.')}</p>
            )}
          </div>
        ) : null}

        {!loading && tab === 'schedule' ? (
          <div className="nurse-file-panel">
            <div className="nurse-file-form">
              <Select
                value={schedKind}
                onChange={(next) => setSchedKind(next)}
                ariaLabel={t('النوع')}
                options={[
                  { value: 'shift', label: t('وردية') },
                  { value: 'leave', label: t('إجازة') },
                ]}
              />
              <input type="date" value={schedStart} onChange={(e) => setSchedStart(e.target.value)} />
              <input type="date" value={schedEnd} onChange={(e) => setSchedEnd(e.target.value)} />
              <input
                type="text"
                value={schedNote}
                placeholder={t('ملاحظة')}
                onChange={(e) => setSchedNote(e.target.value)}
              />
              <button
                type="button"
                className="nb-save"
                disabled={busy || !schedStart}
                onClick={() =>
                  run(async () => {
                    await addNurseSchedule({
                      nurseId,
                      kind: schedKind,
                      startsOn: schedStart,
                      endsOn: schedEnd,
                      note: schedNote,
                    })
                    setSchedStart('')
                    setSchedEnd('')
                    setSchedNote('')
                  }, 'اتضاف للجدول')
                }
              >
                {t('إضافة')}
              </button>
            </div>

            {Array.isArray(file?.schedule) && file.schedule.length > 0 ? (
              <ul className="nurse-file-list">
                {file.schedule.map((row) => (
                  <li key={row.id}>
                    <span className="nurse-file-main">
                      {row.kind === 'leave' ? t('إجازة') : t('وردية')}
                    </span>
                    <span className="settings-note" dir="ltr">
                      {row.starts_on}
                      {row.ends_on && row.ends_on !== row.starts_on ? ` → ${row.ends_on}` : ''}
                    </span>
                    <span className="settings-note">{row.note || ''}</span>
                    <button
                      type="button"
                      className="team-upload-remove"
                      disabled={busy}
                      onClick={() => run(() => deleteNurseSchedule(row.id), 'اتمسح من الجدول')}
                    >
                      {t('حذف')}
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="settings-note">{t('مفيش ورديات أو إجازات مسجلة.')}</p>
            )}
          </div>
        ) : null}

        {!loading && tab === 'attendance' ? (
          <div className="nurse-file-panel">
            <div className="nurse-file-form">
              <input type="date" value={attDay} onChange={(e) => setAttDay(e.target.value)} />
              <Select
                value={attStatus}
                onChange={(next) => setAttStatus(next)}
                ariaLabel={t('الحالة')}
                options={ATT_STATUS.map(([value, label]) => ({ value, label: t(label) }))}
              />
              <input
                type="text"
                value={attNote}
                placeholder={t('ملاحظة')}
                onChange={(e) => setAttNote(e.target.value)}
              />
              <button
                type="button"
                className="nb-save"
                disabled={busy || !attDay}
                onClick={() =>
                  run(async () => {
                    await addNurseAttendance({ nurseId, day: attDay, status: attStatus, note: attNote })
                    setAttDay('')
                    setAttNote('')
                  }, 'اتسجل الحضور')
                }
              >
                {t('تسجيل')}
              </button>
            </div>

            {Array.isArray(file?.attendance) && file.attendance.length > 0 ? (
              <ul className="nurse-file-list">
                {file.attendance.map((row) => (
                  <li key={row.id}>
                    <span className="nurse-file-main" dir="ltr">
                      {row.day}
                    </span>
                    <span className="settings-note">
                      {t(ATT_STATUS.find(([k]) => k === row.status)?.[1] || 'حاضر')}
                    </span>
                    <span className="settings-note">{row.note || ''}</span>
                    <button
                      type="button"
                      className="team-upload-remove"
                      disabled={busy}
                      onClick={() => run(() => deleteNurseAttendance(row.id), 'اتمسح سجل الحضور')}
                    >
                      {t('حذف')}
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="settings-note">{t('مفيش سجلات حضور.')}</p>
            )}
          </div>
        ) : null}

        {!loading && tab === 'notes' ? (
          <div className="nurse-file-panel">
            <div className="nurse-file-form">
              <Select
                value={noteKind}
                onChange={(next) => setNoteKind(next)}
                ariaLabel={t('النوع')}
                options={[
                  { value: 'note', label: t('ملاحظة') },
                  { value: 'complaint', label: t('شكوى') },
                ]}
              />
              <textarea
                value={noteBody}
                rows={2}
                placeholder={t('اكتب الملاحظة أو الشكوى')}
                onChange={(e) => setNoteBody(e.target.value)}
              />
              <button
                type="button"
                className="nb-save"
                disabled={busy || !noteBody.trim()}
                onClick={() =>
                  run(async () => {
                    await addNurseNote({ nurseId, kind: noteKind, body: noteBody })
                    setNoteBody('')
                  }, 'اتسجلت الملاحظة')
                }
              >
                {t('إضافة')}
              </button>
            </div>

            {Array.isArray(file?.notes) && file.notes.length > 0 ? (
              <ul className="nurse-file-list">
                {file.notes.map((row) => (
                  <li key={row.id}>
                    <span className="nurse-file-main">
                      {row.kind === 'complaint' ? t('شكوى') : t('ملاحظة')}
                      {row.resolved_at ? ` · ${t('اتحلّت')}` : ''}
                    </span>
                    <span className="settings-note" dir="auto">
                      {row.body}
                    </span>
                    {row.kind === 'complaint' && !row.resolved_at ? (
                      <button
                        type="button"
                        className="nb-ghost"
                        disabled={busy}
                        onClick={() => run(() => resolveNurseNote(row.id), 'اتقفلت الشكوى')}
                      >
                        {t('اتحلّت')}
                      </button>
                    ) : null}
                    <button
                      type="button"
                      className="team-upload-remove"
                      disabled={busy}
                      onClick={() => run(() => deleteNurseNote(row.id), 'اتمسحت')}
                    >
                      {t('حذف')}
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="settings-note">{t('مفيش ملاحظات.')}</p>
            )}
          </div>
        ) : null}

        {!loading && tab === 'dues' ? (
          <div className="nurse-file-panel">
            <div className="nurse-file-form">
              <Select
                value={dueKind}
                onChange={(next) => setDueKind(next)}
                ariaLabel={t('النوع')}
                options={[
                  { value: 'due', label: t('مستحق') },
                  { value: 'payment', label: t('دفعة') },
                  { value: 'adjustment', label: t('تسوية') },
                ]}
              />
              <input
                type="number"
                inputMode="decimal"
                value={dueAmount}
                placeholder={t('المبلغ')}
                onChange={(e) => setDueAmount(e.target.value)}
              />
              <input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
              <input
                type="text"
                value={dueNote}
                placeholder={t('ملاحظة')}
                onChange={(e) => setDueNote(e.target.value)}
              />
              <button
                type="button"
                className="nb-save"
                disabled={busy || !dueAmount}
                onClick={() =>
                  run(async () => {
                    await addNurseDue({
                      nurseId,
                      kind: dueKind,
                      amount: dueAmount,
                      note: dueNote,
                      date: dueDate,
                    })
                    setDueAmount('')
                    setDueNote('')
                    setDueDate('')
                  }, 'اتسجلت الحركة')
                }
              >
                {t('إضافة')}
              </button>
            </div>

            <p className="settings-note">
              {t('المستحق')}: {money(summary.dues_total)} · {t('المدفوع')}: {money(summary.payments_total)} ·{' '}
              {t('الرصيد')}: <strong>{money(balance)}</strong>
            </p>

            <div className="nurse-file-form">
              <button
                type="button"
                className="team-tool-btn"
                onClick={() =>
                  exportRowsToExcel(
                    `كشف-حساب-${file?.nurse?.name || 'member'}.xlsx`,
                    t('كشف الحساب'),
                    [t('التاريخ'), t('النوع'), t('المبلغ'), t('ملاحظة')],
                    (file?.dues || [])
                      .map((row) => [
                        row.happened_on,
                        row.kind === 'payment' ? t('دفعة') : row.kind === 'adjustment' ? t('تسوية') : t('مستحق'),
                        Number(row.amount),
                        row.note || '',
                      ])
                      .concat([[t('الرصيد'), '', balance, '']]),
                    [14, 14, 14, 40]
                  )
                }
              >
                {t('تصدير كشف الحساب')}
              </button>

              <button
                type="button"
                className="team-tool-btn"
                onClick={() => {
                  const rowsHtml = (file?.dues || [])
                    .map(
                      (row) =>
                        `<tr><td>${row.happened_on}</td><td>${
                          row.kind === 'payment' ? t('دفعة') : row.kind === 'adjustment' ? t('تسوية') : t('مستحق')
                        }</td><td>${money(row.amount)}</td><td>${(row.note || '').replace(/</g, '&lt;')}</td></tr>`
                    )
                    .join('')
                  printStatement(
                    `${t('كشف الحساب')} — ${file?.nurse?.name || ''}`,
                    `<table><thead><tr><th>${t('التاريخ')}</th><th>${t('النوع')}</th><th>${t('المبلغ')}</th><th>${t('ملاحظة')}</th></tr></thead>
                     <tbody>${rowsHtml}</tbody></table>
                     <p class="total">${t('المستحق')}: ${money(summary.dues_total)} · ${t('المدفوع')}: ${money(
                      summary.payments_total
                    )} · ${t('الرصيد')}: ${money(balance)}</p>`
                  )
                }}
              >
                {t('طباعة / PDF')}
              </button>
            </div>

            {Array.isArray(file?.dues) && file.dues.length > 0 ? (
              <ul className="nurse-file-list">
                {file.dues.map((row) => (
                  <li key={row.id}>
                    <span className="nurse-file-main">
                      {row.kind === 'payment' ? t('دفعة') : row.kind === 'adjustment' ? t('تسوية') : t('مستحق')}
                    </span>
                    <span className="settings-note" dir="ltr">
                      {row.happened_on}
                    </span>
                    <span className="nurse-file-amount">{money(row.amount)}</span>
                    <span className="settings-note">{row.note || ''}</span>
                    <button
                      type="button"
                      className="team-upload-remove"
                      disabled={busy}
                      onClick={() => run(() => deleteNurseDue(row.id), 'اتمسحت الحركة')}
                    >
                      {t('حذف')}
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="settings-note">{t('مفيش حركات مالية.')}</p>
            )}
          </div>
        ) : null}
      </div>
    </div>
  )
}
