// Admin: a building's weekly opening hours and its calendar of date exceptions (holidays,
// maintenance closures, exam-week hours). Every save first previews which active bookings
// the change would leave outside opening hours (POST …/hours/impact); the admin confirms
// with the list in front of them and may cancel those bookings in the same step.
import { AlertTriangle, CalendarDays, ChevronLeft, ChevronRight, RotateCcw, Save, Trash2, X } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  DEFAULT_CLOSE, DEFAULT_OPEN, TIME_OPTIONS, WEEKDAYS, addDays, bangkokNow, hoursOn, isoWeekday,
  liveStatus, normalizeWeek, overrideLabel, rangeLabel, validateDay, validateOverride,
} from '../../i18n/shared.js'
import * as adminApi from '../../services/admin.js'
import { useNow } from '../../hooks/useNow.js'
import { formatDate, slotLabel } from '../../utils/format.js'
import ConfirmDialog from '../ConfirmDialog.jsx'
import { OpenStatusBadge } from '../HoursBadge.jsx'
import { Button, Callout, ErrorState, Segmented } from '../ui.jsx'
import { t, tk, locale } from '../../i18n/index.js'
import { localName } from '../../i18n/names.js'

const control =
  'min-h-tap rounded-control border border-border-input bg-surface px-2.5 text-[15px] text-ink tabular focus:border-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 disabled:bg-surface-2 disabled:text-ink-subtle'

const MODES = [
  { id: 'open', get label() { return t('ตามเวลา') } },
  { id: '24h', get label() { return t('24 ชม.') } },
  { id: 'closed', get label() { return t('ปิด') } },
]

const sameWeek = (a, b) => JSON.stringify(a) === JSON.stringify(b)

function TimeSelect({ value, onChange, label, from = 0, to = 24, invalid }) {
  return (
    <select
      aria-label={label}
      aria-invalid={invalid || undefined}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className={`${control} w-[92px] ${invalid ? 'border-danger' : ''}`}
    >
      {TIME_OPTIONS.slice(from, to + 1).map((tm) => <option key={tm} value={tm}>{tm}</option>)}
    </select>
  )
}

/** Debounced preview of the bookings a change would strand: { total, affected } | null. */
function useImpact(buildingId, change, enabled) {
  const [result, setResult] = useState({ key: '', impact: null })
  const key = enabled ? `${buildingId}|${JSON.stringify(change)}` : ''
  useEffect(() => {
    if (!key) return undefined
    let live = true
    const timer = setTimeout(() => {
      adminApi.hoursImpact(buildingId, change).then(
        (impact) => live && setResult({ key, impact }),
        () => live && setResult({ key, impact: null }), // validation errors show next to the fields instead
      )
    }, 350)
    return () => {
      live = false
      clearTimeout(timer)
    }
    // `key` already encodes `change`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])
  return key && result.key === key ? result.impact : null
}

function ImpactList({ impact }) {
  if (!impact?.total) return null
  return (
    <ul className="max-h-40 space-y-1 overflow-y-auto text-sm">
      {impact.affected.map((b) => (
        <li key={b.id} className="flex flex-wrap gap-x-2">
          <span className="font-mono text-[13px]">{b.id}</span>
          <span className="tabular">{formatDate(b.date)} · {slotLabel(b.slot)}</span>
          <span className="text-ink-muted">{t('{0} · {1} คน', localName(b.spaceName, b.spaceNameEn), b.people)}</span>
        </li>
      ))}
      {impact.total > impact.affected.length && <li className="text-ink-muted">{t('และอีก {0} รายการ', impact.total - impact.affected.length)}</li>}
    </ul>
  )
}

/**
 * Confirms a save that strands bookings. Returns the options for the API call
 * ({ acknowledgeConflicts, cancelAffected }) or null when the admin backs out.
 */
function useConflictGate() {
  const [pending, setPending] = useState(null) // { impact, resolve }
  const [cancelAffected, setCancelAffected] = useState(true)
  const ask = useCallback((impact) => {
    setCancelAffected(true)
    return new Promise((resolve) => setPending({ impact, resolve }))
  }, [])
  const dialog = pending && (
    <ConfirmDialog
      title={t`มีการจอง ${pending.impact.total} รายการได้รับผลกระทบ`}
      confirmLabel={cancelAffected ? t('บันทึกและยกเลิกการจอง') : t('บันทึกโดยคงการจองไว้')}
      tone="primary"
      onClose={() => {
        pending.resolve(null)
        setPending(null)
      }}
      onConfirm={() => {
        pending.resolve({ acknowledgeConflicts: true, cancelAffected })
        setPending(null)
      }}
    >
      <p>{t('รายการเหล่านี้จะอยู่นอกเวลาเปิดหลังบันทึก นักศึกษาจะเข้าใช้พื้นที่ไม่ได้ตามที่จองไว้')}</p>
      <ImpactList impact={pending.impact} />
      <label className="flex min-h-tap items-center gap-2 font-medium text-ink">
        <input type="checkbox" checked={cancelAffected} onChange={(e) => setCancelAffected(e.target.checked)} className="size-4 accent-primary" />
        {t('ยกเลิกการจองเหล่านี้ทันที (ไม่หักคะแนนผู้จอง)')}
      </label>
    </ConfirmDialog>
  )
  return { ask, dialog }
}

/* ---------------- weekly schedule ---------------- */

function WeeklyEditor({ building, refresh, setFlash, gate }) {
  const saved = useMemo(() => normalizeWeek(building.hours?.weekly), [building.hours])
  // The parent remounts this editor (key) whenever the saved schedule changes.
  const [week, setWeek] = useState(saved)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const errors = week.map(validateDay)
  const dirty = !sameWeek(week, saved)
  const valid = errors.every((e) => !e)
  const impact = useImpact(building.id, { weekly: week }, dirty && valid)

  const setDay = (weekday, patch) =>
    setWeek((w) => w.map((d) => {
      if (d.weekday !== weekday) return d
      const next = { ...d, ...patch }
      if (next.mode === 'open') {
        next.open = next.open ?? DEFAULT_OPEN
        next.close = next.close ?? DEFAULT_CLOSE
      } else {
        next.open = null
        next.close = null
      }
      return next
    }))

  const presets = [
    {
      label: t('ใช้เวลาวันจันทร์กับ จ.–ศ.'),
      apply: () => setWeek((w) => w.map((d) => (d.weekday <= 5 ? { ...w[0], weekday: d.weekday } : d))),
    },
    { label: t('สัปดาห์สอบ 24/7'), apply: () => setWeek((w) => w.map((d) => ({ weekday: d.weekday, mode: '24h', open: null, close: null }))) },
    { label: t('รีเซ็ตเป็น 08:00–20:00'), apply: () => setWeek(normalizeWeek()) },
  ]

  async function save() {
    setError('')
    let opts = {}
    if (impact?.total) {
      opts = await gate.ask(impact)
      if (!opts) return
    }
    setBusy(true)
    try {
      const r = await adminApi.saveWeeklyHours(building.id, week, opts)
      await refresh()
      setFlash(r.cancelled ? t`บันทึกเวลาเปิด–ปิดแล้ว · ยกเลิกการจอง ${r.cancelled} รายการ` : t('บันทึกเวลาเปิด–ปิดแล้ว'))
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <section aria-labelledby="weekly-title" className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h4 id="weekly-title" className="font-semibold">{t('ตารางประจำสัปดาห์')}</h4>
          <p className="text-sm text-ink-muted">{t('นักศึกษาจองได้เฉพาะช่วงเวลาที่อยู่ในเวลาเปิด รอบละ 1 ชั่วโมง')}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {presets.map((p) => (
            <Button key={p.label} variant="secondary" className="min-h-9 px-3 text-sm" onClick={p.apply}>{p.label}</Button>
          ))}
        </div>
      </div>

      <ul className="divide-y divide-border rounded-control border border-border">
        {week.map((d, i) => {
          const wd = WEEKDAYS[d.weekday - 1]
          return (
            <li key={d.weekday} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-3 py-2.5">
              <span className="w-20 font-medium">{wd.label}</span>
              <Segmented
                label={t`รูปแบบวัน${wd.label}`}
                options={MODES}
                value={d.mode}
                onChange={(mode) => setDay(d.weekday, { mode })}
                className="w-[228px]"
              />
              {d.mode === 'open' ? (
                <span className="flex items-center gap-2">
                  <TimeSelect label={t`เวลาเปิดวัน${wd.label}`} value={d.open} to={23} invalid={Boolean(errors[i])} onChange={(open) => setDay(d.weekday, { open })} />
                  <span aria-hidden="true" className="text-ink-subtle">–</span>
                  <TimeSelect label={t`เวลาปิดวัน${wd.label}`} value={d.close} from={1} invalid={Boolean(errors[i])} onChange={(close) => setDay(d.weekday, { close })} />
                </span>
              ) : (
                <span className="flex min-h-tap items-center text-sm text-ink-muted">{d.mode === '24h' ? t('เปิดตลอด 00:00–24:00') : t('ไม่รับจองทั้งวัน')}</span>
              )}
              {errors[i] && <span role="alert" className="w-full text-sm font-medium text-danger sm:w-auto">{errors[i]}</span>}
            </li>
          )
        })}
      </ul>

      {impact?.total > 0 && (
        <Callout tone="warning" icon={AlertTriangle} title={t`กระทบการจอง ${impact.total} รายการใน 7 วันข้างหน้า`}>
          {t('ก่อนบันทึก ระบบจะแสดงรายการให้ตรวจ และเลือกได้ว่าจะยกเลิกการจองเหล่านั้นหรือไม่')}
        </Callout>
      )}
      {error && <ErrorState message={error} />}
      <div className="flex flex-wrap gap-2">
        <Button icon={Save} busy={busy} disabled={!dirty || !valid} onClick={save}>{t('บันทึกตารางประจำสัปดาห์')}</Button>
        {dirty && <Button variant="ghost" icon={RotateCcw} onClick={() => setWeek(saved)}>{t('ยกเลิกการแก้ไข')}</Button>}
      </div>
    </section>
  )
}

/* ---------------- calendar of date exceptions ---------------- */

/** Tone for a day's status, used by the calendar and the weekly list. */
function dayTone(day) {
  if (!day.open) return day.status === 'maintenance' ? 'danger' : 'closed'
  if (day.status === 'extended' || day.status === '24h') return 'extended'
  if (day.source === 'override') return 'special'
  return 'regular'
}


const TONE_CLASS = {
  regular: 'border-border bg-surface',
  special: 'border-warning/40 bg-warning-soft',
  extended: 'border-primary/30 bg-primary-soft',
  closed: 'hatch border-border bg-surface-2 text-ink-muted',
  danger: 'border-danger/30 bg-danger-soft text-danger',
}

// Legend swatches sit on the card surface with no cell around them: use the stronger input border
// and solid tone borders so each is distinguishable in dark mode (WCAG 1.4.11, 3:1).
const LEGEND_SWATCH = {
  regular: 'border-border-input bg-surface',
  extended: 'border-primary bg-primary-soft',
  special: 'border-warning bg-warning-soft',
  closed: 'hatch border-border-input bg-surface-2',
}

const LEGEND = [
  { tone: 'regular', get label() { return t('ตามตารางประจำสัปดาห์') } },
  { tone: 'extended', get label() { return t('ขยายเวลา / 24 ชม.') } },
  { tone: 'special', get label() { return t('เวลาพิเศษ') } },
  { tone: 'closed', get label() { return t('ปิดทำการ') } },
]

const monthTitle = (ym) =>
  new Date(`${ym}-01T00:00:00`).toLocaleDateString(locale(), { month: 'long', year: 'numeric' })

function monthDays(ym) {
  const first = `${ym}-01`
  const lead = isoWeekday(first) - 1
  const start = addDays(first, -lead)
  return Array.from({ length: 42 }, (_, i) => addDays(start, i))
}

const shortRange = (day) => {
  if (!day.open) return day.status === 'maintenance' ? t('ปรับปรุง') : t('ปิด')
  if (day.from === '00:00' && day.to === '24:00') return t('24 ชม.')
  return `${day.from.slice(0, 2)}–${day.to.slice(0, 2)}`
}

const STATUS_OPTIONS = [
  { id: 'weekly', get label() { return t('ตามตาราง') } },
  { id: 'open', get label() { return t('เวลาพิเศษ') } },
  { id: 'extended', get label() { return t('ขยายเวลา') } },
  { id: 'closed', get label() { return t('ปิด') } },
]

const NOTE_PRESETS = [tk('วันหยุดราชการ'), tk('วันหยุดมหาวิทยาลัย'), tk('ปิดปรับปรุง'), tk('สัปดาห์สอบ')]

function DayEditor({ building, date, onClose, refresh, setFlash, gate }) {
  const schedule = building.hours
  const current = schedule.overrides.find((o) => o.date === date) ?? null
  const weekly = hoursOn({ ...schedule, overrides: [], maintenance: null }, date)
  const [status, setStatus] = useState(current?.status ?? 'weekly')
  const [open, setOpen] = useState(current?.open ?? (weekly.open ? weekly.from : DEFAULT_OPEN))
  const [close, setClose] = useState(current?.close ?? (weekly.open ? weekly.to : DEFAULT_CLOSE))
  const [note, setNote] = useState(current?.note ?? '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const headingRef = useRef(null)
  useEffect(() => headingRef.current?.focus(), [date])

  function pickStatus(next) {
    setStatus(next)
    if (next === 'extended' && open === (weekly.from ?? DEFAULT_OPEN) && close === (weekly.to ?? DEFAULT_CLOSE)) {
      setOpen('00:00')
      setClose('24:00')
    }
  }

  const override = status === 'weekly' ? null : { status, open: status === 'closed' ? null : open, close: status === 'closed' ? null : close, note }
  const fieldError = override ? validateOverride(override) : null
  const unchanged = status === 'weekly' ? !current : current && current.status === status && (status === 'closed' || (current.open === open && current.close === close)) && (current.note ?? '') === note
  const change = override ? { override: { ...override, date } } : current ? { removeDate: date } : null
  const impact = useImpact(building.id, change ?? {}, Boolean(change) && !fieldError && !unchanged)
  const preview = override ? hoursOn({ ...schedule, overrides: [{ ...override, date }] }, date) : weekly

  async function save() {
    setError('')
    let opts = {}
    if (impact?.total) {
      opts = await gate.ask(impact)
      if (!opts) return
    }
    setBusy(true)
    try {
      const r = override
        ? await adminApi.saveOverride(building.id, date, override, opts)
        : await adminApi.removeOverride(building.id, date, opts)
      await refresh()
      const what = override ? `${overrideLabel(override.status)} ${formatDate(date)}` : t`ใช้ตารางปกติ ${formatDate(date)}`
      setFlash(t`บันทึก${what} แล้ว${r.cancelled ? t` · ยกเลิกการจอง ${r.cancelled} รายการ` : ''}`)
      onClose()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-4 rounded-card border border-border p-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h5 ref={headingRef} tabIndex={-1} className="font-semibold focus:outline-none">{formatDate(date)}</h5>
          <p className="text-sm text-ink-muted">{t('ตารางปกติ: {0}', rangeLabel(weekly))}</p>
        </div>
        <button type="button" onClick={onClose} aria-label={t("ปิดตัวแก้ไขวัน")} className="grid size-9 place-items-center rounded-control text-ink-muted hover:bg-surface-2 hover:text-ink">
          <X className="size-4" aria-hidden="true" />
        </button>
      </div>

      <Segmented label={t("สถานะวันนี้")} options={STATUS_OPTIONS} value={status} onChange={pickStatus} className="w-full" />

      {(status === 'open' || status === 'extended') && (
        <div className="flex flex-wrap items-center gap-2">
          <TimeSelect label={t("เวลาเปิด")} value={open} to={23} onChange={setOpen} invalid={Boolean(fieldError)} />
          <span aria-hidden="true" className="text-ink-subtle">–</span>
          <TimeSelect label={t("เวลาปิด")} value={close} from={1} onChange={setClose} invalid={Boolean(fieldError)} />
          {status === 'extended' && (
            <Button variant="ghost" className="min-h-9 px-3 text-sm" onClick={() => { setOpen('00:00'); setClose('24:00') }}>{t('ทั้งวัน 24 ชม.')}</Button>
          )}
        </div>
      )}
      {status !== 'weekly' && (
        <label className="block space-y-1.5">
          <span className="text-sm font-medium">{t('เหตุผล (นักศึกษาเห็นข้อความนี้)')}</span>
          <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={120} placeholder={t("เช่น วันหยุดราชการ")} className={`${control} w-full px-3`} />
          <span className="flex flex-wrap gap-1.5 pt-1">
            {NOTE_PRESETS.map((n) => (
              <button key={n} type="button" onClick={() => setNote(t(n))} className="min-h-8 rounded-pill border border-border px-3 text-xs font-medium text-ink-muted hover:border-border-strong hover:text-ink">
                {t(n)}
              </button>
            ))}
          </span>
        </label>
      )}
      {fieldError && <p role="alert" className="text-sm font-medium text-danger">{fieldError}</p>}

      <p className="text-sm">
        {t('หลังบันทึก:')} <span className="font-semibold tabular">{rangeLabel(preview)}</span>
        {schedule.maintenance && <span className="text-danger"> {t('· อาคารปิดปรับปรุงอยู่ จึงยังจองไม่ได้')}</span>}
      </p>
      {impact?.total > 0 && (
        <Callout tone="warning" icon={AlertTriangle} title={t`มีการจอง ${impact.total} รายการในวันนี้ที่จะอยู่นอกเวลาเปิด`}>
          <ImpactList impact={impact} />
        </Callout>
      )}
      {error && <ErrorState message={error} />}
      <div className="flex flex-wrap gap-2">
        <Button icon={status === 'weekly' && current ? Trash2 : Save} busy={busy} disabled={Boolean(fieldError) || unchanged} onClick={save}>
          {status === 'weekly' && current ? t('ลบวันพิเศษ ใช้ตารางปกติ') : t('บันทึกวันนี้')}
        </Button>
        <Button variant="ghost" onClick={onClose}>{t('ปิด')}</Button>
      </div>
    </div>
  )
}

function HoursCalendar({ building, refresh, setFlash, gate }) {
  const today = bangkokNow().date
  const [month, setMonth] = useState(today.slice(0, 7))
  const [selected, setSelected] = useState(null)
  const [load, setLoad] = useState({})
  const schedule = building.hours

  useEffect(() => {
    let live = true
    adminApi.bookingLoad(building.id).then(
      (rows) => live && setLoad(Object.fromEntries(rows.map((r) => [r.date, r.bookings]))),
      () => {},
    )
    return () => {
      live = false
    }
  }, [building.id, schedule])

  const days = monthDays(month)
  const shift = (n) => {
    const d = new Date(`${month}-01T00:00:00Z`)
    d.setUTCMonth(d.getUTCMonth() + n)
    setMonth(d.toISOString().slice(0, 7))
  }

  return (
    <section aria-labelledby="calendar-title" className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h4 id="calendar-title" className="font-semibold">{t('ปฏิทินวันพิเศษ')}</h4>
          <p className="text-sm text-ink-muted">{t('คลิกวันที่เพื่อตั้งวันหยุด ปิดปรับปรุง หรือขยายเวลาช่วงสอบ')}</p>
        </div>
        <div className="flex items-center gap-1">
          <button type="button" onClick={() => shift(-1)} aria-label={t("เดือนก่อนหน้า")} disabled={month <= today.slice(0, 7)} className="grid size-11 place-items-center rounded-control text-ink-muted hover:bg-surface-2 hover:text-ink disabled:opacity-40">
            <ChevronLeft className="size-5" aria-hidden="true" />
          </button>
          <p className="w-36 text-center font-semibold" aria-live="polite">{monthTitle(month)}</p>
          <button type="button" onClick={() => shift(1)} aria-label={t("เดือนถัดไป")} className="grid size-11 place-items-center rounded-control text-ink-muted hover:bg-surface-2 hover:text-ink">
            <ChevronRight className="size-5" aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div>
          <div className="grid grid-cols-7 gap-1 pb-1 text-center text-xs font-semibold text-ink-muted" aria-hidden="true">
            {WEEKDAYS.map((w) => <span key={w.key}>{w.short}</span>)}
          </div>
          <div role="group" aria-label={t`ปฏิทิน ${monthTitle(month)}`} className="grid grid-cols-7 gap-1">
            {days.map((date) => {
              const day = hoursOn(schedule, date)
              const tone = dayTone(day)
              const inMonth = date.startsWith(month)
              const past = date < today
              const bookings = load[date] ?? 0
              const isSelected = selected === date
              const label = `${formatDate(date)} · ${rangeLabel(day)}${day.source === 'override' ? ` · ${overrideLabel(day.status)}${day.note ? ` ${day.note}` : ''}` : ''}${bookings ? t` · มีการจอง ${bookings} รายการ` : ''}`
              return (
                <button
                  key={date}
                  type="button"
                  aria-label={label}
                  aria-pressed={isSelected}
                  disabled={past}
                  title={day.note ?? undefined}
                  onClick={() => setSelected(date)}
                  className={`relative flex min-h-[64px] flex-col items-start rounded-control border p-1.5 text-left transition-[border-color,box-shadow] disabled:cursor-not-allowed disabled:opacity-45 sm:min-h-[76px] sm:p-2 ${
                    TONE_CLASS[tone]
                  } ${inMonth ? '' : 'opacity-50'} ${isSelected ? 'ring-2 ring-primary ring-offset-1 ring-offset-surface' : 'hover:border-border-strong'}`}
                >
                  <span className={`text-sm font-semibold tabular ${date === today ? 'grid size-6 place-items-center rounded-full bg-primary text-on-primary' : ''}`}>
                    {Number(date.slice(8))}
                  </span>
                  {/* Too narrow below 400px: the colour shows the status, the day panel below spells it out. */}
                  <span className="mt-auto hidden text-[11px] leading-4 font-medium whitespace-nowrap tabular min-[400px]:inline sm:text-xs">{shortRange(day)}</span>
                  {bookings > 0 && (
                    <span className="absolute top-1.5 right-1.5 min-w-5 rounded-pill bg-ink px-1 text-center text-[11px] leading-5 font-semibold text-surface tabular" aria-hidden="true">
                      {bookings}
                    </span>
                  )}
                </button>
              )
            })}
          </div>
          <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-ink-muted">
            {LEGEND.map((l) => (
              <li key={l.tone} className="flex items-center gap-1.5">
                <span aria-hidden="true" className={`size-4 rounded-[4px] border-2 ${LEGEND_SWATCH[l.tone]}`} />
                {l.label}
              </li>
            ))}
            <li className="flex items-center gap-1.5">
              <span aria-hidden="true" className="min-w-5 rounded-pill bg-ink px-1 text-center text-[11px] leading-5 font-semibold text-surface">2</span>
              {t('จำนวนการจอง')}
            </li>
          </ul>
        </div>
        {selected ? (
          <DayEditor key={selected} building={building} date={selected} onClose={() => setSelected(null)} refresh={refresh} setFlash={setFlash} gate={gate} />
        ) : (
          <div className="flex flex-col items-start gap-2 rounded-card border border-dashed border-border-strong p-4 text-sm text-ink-muted">
            <CalendarDays className="size-5" aria-hidden="true" />
            <p className="font-medium text-ink">{t('เลือกวันบนปฏิทิน')}</p>
            <p>{t('ตั้งวันหยุดราชการ ปิดปรับปรุง หรือเปิด 24 ชม. ช่วงสอบ ระบบจะเตือนถ้ามีนักศึกษาจองไว้แล้ว')}</p>
          </div>
        )}
      </div>
    </section>
  )
}

/* ---------------- section ---------------- */

export default function OperatingHours({ building, refresh, setFlash }) {
  const now = useNow(60_000)
  const live = liveStatus(building.hours, now)
  const gate = useConflictGate()

  return (
    <section aria-labelledby="hours-section-title" className="space-y-8 border-t border-border pt-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 id="hours-section-title" className="text-h3 font-semibold">{t('เวลาเปิด–ปิด')}</h3>
          <p className="text-sm text-ink-muted">{t('ใช้กับทุกพื้นที่ในอาคารนี้ ทั้งหมุดบนแผนที่ หน้าจอง และช่วงเวลาที่จองได้')}</p>
        </div>
        <div className="flex items-center gap-2 text-sm text-ink-muted">
          {t('ตอนนี้')} <OpenStatusBadge live={live} />
        </div>
      </div>
      <WeeklyEditor key={JSON.stringify(building.hours?.weekly)} building={building} refresh={refresh} setFlash={setFlash} gate={gate} />
      <HoursCalendar building={building} refresh={refresh} setFlash={setFlash} gate={gate} />
      {gate.dialog}
    </section>
  )
}
