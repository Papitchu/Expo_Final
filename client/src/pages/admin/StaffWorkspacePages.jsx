// Staff workspace (PRODUCT.md › Staff / Admin): floor monitor, patrol queue, policies, analytics.
// Seat states come from bookings on the server (GET /api/admin/floor, src/services/floor.js) and
// analytics from GET /api/admin/analytics. The system releases no-shows and Break overruns itself;
// staff confirm a released seat is clear (POST /api/admin/floor/cleared/:id). Policies reads and
// saves the booking policy (GET/PUT /api/admin/settings, src/services/settings.js) with its history.
import { AlertTriangle, BellRing, CheckCheck, Clock, Coffee, Gauge, Save, User, Users } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { SeatLegend, SeatTile } from '../../components/SeatMap.jsx'
import { HourlyOccupancyChart, OutcomeChart, UtilizationChart } from '../../components/AnalyticsCharts.jsx'
import { CrowdLegend } from '../../components/CrowdBadge.jsx'
import ConfirmDialog from '../../components/ConfirmDialog.jsx'
import UndoToast from '../../components/UndoToast.jsx'
import { Badge, Button, Card, EmptyState, ErrorState, PageHeader, Segmented, Skeleton } from '../../components/ui.jsx'
import { usePolling } from '../../hooks/usePolling.js'
import { getAnalytics, getFloor, getFloors, setSeatCleared } from '../../services/admin.js'
import { getSettings, loadFeatures, saveSettings, setFeatures, useCreditEnabled, usePolicy } from '../../services/features.js'
import { ALERT_TEXT, alertsFrom, SEAT_STATES } from '../../services/policy.js'
import { listSpaces } from '../../services/spaces.js'
import { seatAttributes } from '../../utils/seats.js'
import { t, tk, locale } from '../../i18n/index.js'
import { buildingName, localName, placeName } from '../../i18n/names.js'

const FLOOR_POLL_MS = 15_000
const STATE_KEYS = Object.keys(SEAT_STATES)

/**
 * Confirm a released seat is clear (presence check first), then 5 s undo. Both call the server;
 * `onChange` refreshes the floor. Clearing never changes a credit score.
 */
function useClear(onChange) {
  const [toast, setToast] = useState(null)
  const [pending, setPending] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const creditOn = useCreditEnabled()
  const POLICY = usePolicy()
  const request = useCallback((alert) => { setError(''); setPending(alert) }, [])
  const cancel = useCallback(() => setPending(null), [])
  const confirm = useCallback(async () => {
    if (!pending) return
    setBusy(true)
    try {
      await setSeatCleared(pending.bookingId, true)
      setToast({ key: pending.bookingId, at: Date.now(), message: t`ตรวจที่นั่ง ${pending.seatId} แล้ว` })
      setPending(null)
      onChange()
    } catch (err) {
      setError(err.message)
      setPending(null)
    } finally {
      setBusy(false)
    }
  }, [pending, onChange])
  const undo = useCallback(() => {
    setToast((prev) => {
      if (prev) setSeatCleared(prev.key, false).then(onChange, (err) => setError(err.message))
      return null
    })
  }, [onChange])
  const done = useCallback(() => setToast(null), [])
  const penalty = pending && (pending.kind === 'noshow' ? POLICY.points.noShow : POLICY.points.overtimeBreak)
  const dialog = pending && (
    <ConfirmDialog
      title={t`ตรวจที่นั่ง ${pending.seatId} แล้ว?`}
      confirmLabel={t("ยืนยัน ที่นั่งว่างจริง")}
      cancelLabel={t("ยังไม่ได้ตรวจ")}
      tone="primary"
      busy={busy}
      onClose={cancel}
      onConfirm={confirm}
    >
      <p className="font-medium text-ink">{t('ยืนยันว่าคุณอยู่ที่ที่นั่ง {0} และไม่มีผู้ใช้งานหรือของวางทิ้งไว้', pending.seatId)}</p>
      <p>{ALERT_TEXT[pending.kind](pending.minutes, pending.limitMin)} · {localName(pending.spaceName, pending.spaceNameEn)}</p>
      <p>
        {t('ระบบปล่อยที่นั่งให้จองใหม่แล้ว · การยืนยันนำออกจากคิวตรวจ')}
        {creditOn && t` · ระบบหัก ${pending.kind === 'noshow' ? 'No-show' : t('พักเกินเวลา')} ${penalty} คะแนนแล้ว การยืนยันไม่เปลี่ยนคะแนน`}
        {t('{0}เลิกทำได้ภายใน 5 วินาทีหลังยืนยัน', ' · ')}
      </p>
    </ConfirmDialog>
  )
  return { request, dialog, toast, undo, done, error }
}

function useSpaces() {
  const q = usePolling(listSpaces, 30_000)
  // Seat-level spaces first: library floors are what staff patrol most.
  const spaces = useMemo(
    () => (q.data ?? []).filter((s) => s.category !== 'meeting').sort((a, b) => (a.category === 'library' ? -1 : 0) - (b.category === 'library' ? -1 : 0)),
    [q.data],
  )
  return { ...q, spaces }
}

const ALERT_ICON = { noshow: Clock, break: Coffee }

function AlertItem({ alert, onClear, large = false, showSpace = true }) {
  const Icon = ALERT_ICON[alert.kind] ?? AlertTriangle
  return (
    <li className="flex items-center gap-3 py-3">
      <span className={`grid shrink-0 place-items-center rounded-control ${alert.kind === 'break' ? 'bg-danger-soft text-danger' : 'bg-warning-soft text-warning'} ${large ? 'size-12' : 'size-10'}`}>
        <Icon className="size-5" aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="font-mono font-semibold">{alert.seatId}</p>
        <p className="text-sm text-ink-muted">{ALERT_TEXT[alert.kind](alert.minutes, alert.limitMin)}</p>
        {showSpace && <p className="break-words text-xs text-ink-subtle">{localName(alert.spaceName, alert.spaceNameEn)}</p>}
      </div>
      {alert.released ? (
        <Button variant="secondary" className={large ? 'min-h-14 px-5' : 'px-4'} onClick={() => onClear(alert)}>
          {t('ตรวจแล้ว')}
        </Button>
      ) : (
        <Badge tone="warning">{t('ระบบกำลังปล่อยที่นั่ง')}</Badge>
      )}
    </li>
  )
}

const slotLabel = (slot) => (slot ? `${slot}–${String(Number(slot.slice(0, 2)) + 1).padStart(2, '0')}:00` : '')

/* ---------------- Live Floor Monitor ---------------- */

export function FloorMonitorPage() {
  const { spaces, error, loading, refresh } = useSpaces()
  const [spaceId, setSpaceId] = useState('')
  const space = spaces.find((s) => s.id === spaceId) ?? spaces[0]
  const fetchFloor = useCallback(() => (space ? getFloor(space.id) : Promise.resolve(null)), [space])
  const floorQ = usePolling(fetchFloor, FLOOR_POLL_MS, space?.id ?? '')
  const data = floorQ.data && floorQ.data.spaceId === space?.id ? floorQ.data : null
  const floor = data?.seats ?? []
  const walkIn = data?.walkIn ?? []
  const alerts = space ? alertsFrom(floor, space) : []
  const { request, dialog, toast, undo, done, error: clearError } = useClear(floorQ.refresh)

  const counts = STATE_KEYS.map((k) => ({
    k,
    n: floor.filter((s) => s.state === k).length + walkIn.reduce((sum, z) => sum + z.counts[k], 0),
  }))
  const COUNTER_ICON = { available: CheckCheck, reserved: Clock, occupied: User, break: Coffee, alert: AlertTriangle }
  const COUNTER_TONE = {
    available: 'text-crowd-low-ink bg-crowd-low-soft',
    reserved: 'text-seat-reserved-ink bg-seat-reserved',
    occupied: 'text-ink bg-seat-occupied',
    break: 'text-ink bg-surface-2',
    alert: 'text-danger bg-danger-soft',
  }
  const floorLoading = (loading && !space) || (Boolean(space) && !data && !floorQ.error)

  return (
    <div className="mx-auto max-w-[1400px] space-y-6">
      <PageHeader
        title={t("ภาพรวมพื้นที่")}
        description={data ? t`สถานะจากการจองจริง รอบ ${slotLabel(data.slot)} น. · อัปเดตทุก ${FLOOR_POLL_MS / 1000} วินาที` : t('สถานะจากการจองจริงของชั่วโมงนี้')}
        actions={
          spaces.length > 0 && (
            <label className="flex w-full min-w-0 items-center gap-2 text-sm text-ink-muted sm:w-auto">
              <span className="shrink-0">{t('พื้นที่')}</span>
              <select
                value={space?.id ?? ''}
                onChange={(e) => setSpaceId(e.target.value)}
                className="min-h-tap w-full min-w-0 truncate rounded-control border border-border-input bg-surface px-3 font-medium text-ink sm:w-auto sm:max-w-xs"
              >
                {spaces.map((s) => <option key={s.id} value={s.id}>{placeName(s)} · {buildingName(s)} {t(s.floor)}</option>)}
              </select>
            </label>
          )
        }
      />
      {error && <ErrorState message={error.message} onRetry={refresh} />}
      {floorQ.error && <ErrorState message={floorQ.error.message} onRetry={floorQ.refresh} />}
      {clearError && <ErrorState message={clearError} />}

      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5" aria-label={t("สรุปสถานะที่นั่ง")}>
        {counts.map(({ k, n }) => {
          const Icon = COUNTER_ICON[k]
          return (
            <li key={k} className="card flex items-center gap-3 p-4">
              <span className={`grid size-10 shrink-0 place-items-center rounded-control ${COUNTER_TONE[k]}`}>
                <Icon className="size-5" aria-hidden="true" />
              </span>
              <span className="min-w-0">
                <span className="block text-2xl leading-8 font-bold tabular">{data ? n : '–'}</span>
                <span className="block break-words text-xs text-ink-muted">{SEAT_STATES[k].label}</span>
              </span>
            </li>
          )
        })}
      </ul>

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
        <Card className="space-y-4 p-5 md:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-h3 font-semibold">{space ? `${placeName(space)} · ${t(space.floor)}` : t('ผังที่นั่ง')}</h2>
          </div>
          <SeatLegend states={STATE_KEYS} />
          {floorLoading ? (
            <Skeleton className="h-64" />
          ) : (
            <>
              {floor.length > 0 && (
                <div className="rounded-card bg-surface-2 p-4">
                  <div className="grid grid-cols-4 justify-items-center gap-3 sm:grid-cols-6 lg:grid-cols-8">
                    {floor.map((s) => (
                      <SeatTile key={s.label} label={s.label} state={s.state} space={space} attrs={seatAttributes(s.index)} />
                    ))}
                  </div>
                </div>
              )}
              {walkIn.length > 0 && <WalkInZones zones={walkIn} />}
              {data && !floor.length && !walkIn.length && (
                <EmptyState icon={Users} title={t("ยังไม่มีที่นั่งในพื้นที่นี้")}>{t('เพิ่มที่นั่งหรือโซน Walk-in ได้ที่หน้าจัดการพื้นที่')}</EmptyState>
              )}
            </>
          )}
        </Card>

        <Card as="section" aria-labelledby="alerts-title" className="p-5 md:p-6">
          <div className="flex items-center justify-between gap-2">
            <h2 id="alerts-title" className="flex items-center gap-2 text-h3 font-semibold">
              <BellRing className="size-5 text-primary-ink" aria-hidden="true" /> {t('คิวแจ้งเตือน')}
            </h2>
            <Badge tone={alerts.length ? 'danger' : 'success'}>{t('{0} รายการ', alerts.length)}</Badge>
          </div>
          {alerts.length ? (
            <ul className="mt-2 divide-y divide-border">
              {alerts.map((a) => (
                <AlertItem key={a.id} alert={a} showSpace={false} onClear={request} />
              ))}
            </ul>
          ) : (
            <EmptyState icon={CheckCheck} title={t("ไม่มีที่นั่งต้องจัดการ")}>{t('ทุกที่นั่งในพื้นที่นี้ใช้งานตามเวลา')}</EmptyState>
          )}
        </Card>
      </div>
      {dialog}
      <UndoToast toast={toast} onUndo={undo} onDone={done} />
    </div>
  )
}

/** Walk-in zones have no seat numbers: one row per zone with its counts against capacity. */
function WalkInZones({ zones }) {
  const SEGMENT = { occupied: 'bg-ink-muted', break: 'bg-ink-subtle', reserved: 'bg-seat-reserved-ink', alert: 'bg-danger' }
  return (
    <section aria-label={t("โซน Walk-in")} className="space-y-3">
      <h3 className="text-sm font-semibold text-ink-muted">{t('โซน Walk-in')}</h3>
      <ul className="space-y-3">
        {zones.map((z) => {
          const held = z.capacity - z.counts.available
          return (
            <li key={z.id} className="rounded-card bg-surface-2 p-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <p className="font-semibold">{z.name}</p>
                <p className="text-sm text-ink-muted tabular">{t('ว่าง {0} จาก {1} ที่', z.counts.available, z.capacity)}</p>
              </div>
              <div className="mt-2 flex h-2 overflow-hidden rounded-pill bg-surface" aria-hidden="true">
                {['occupied', 'break', 'reserved', 'alert'].map((k) => z.counts[k] > 0 && (
                  <span key={k} className={SEGMENT[k]} style={{ width: `${(100 * z.counts[k]) / Math.max(z.capacity, held)}%` }} />
                ))}
              </div>
              <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-muted tabular">
                {['occupied', 'break', 'reserved', 'alert'].map((k) => (
                  <span key={k}>{SEAT_STATES[k].label} {z.counts[k]}</span>
                ))}
              </p>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

/* ---------------- Patrol (tablet) ---------------- */

export function PatrolPage() {
  const { spaces, error, refresh } = useSpaces()
  const POLICY = usePolicy()
  const floorsQ = usePolling(getFloors, FLOOR_POLL_MS)
  const { request, dialog, toast, undo, done, error: clearError } = useClear(floorsQ.refresh)
  // Grouped by building → floor so the list follows a walking route; longest wait first inside each group.
  const groups = useMemo(() => {
    const byId = new globalThis.Map(spaces.map((s) => [s.id, s]))
    const map = new globalThis.Map()
    for (const f of floorsQ.data ?? []) {
      const s = byId.get(f.spaceId)
      if (!s) continue
      const items = alertsFrom(f.seats, s)
      if (!items.length) continue
      const key = `${buildingName(s)} · ${t(s.floor)}`
      map.set(key, [...(map.get(key) ?? []), ...items])
    }
    return [...map.entries()]
      .map(([key, items]) => ({ key, items: items.sort((x, y) => y.minutes - x.minutes) }))
      .sort((x, y) => x.key.localeCompare(y.key, 'th')) // stable order: groups never jump while staff clear seats
  }, [spaces, floorsQ.data])
  const total = groups.reduce((n, g) => n + g.items.length, 0)
  const loading = !floorsQ.data && !floorsQ.error

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader
        title={t("ตรวจพื้นที่")}
        description={t`ที่นั่งที่ระบบปล่อยคืนเพราะไม่เช็กอินใน ${POLICY.checkinGraceMin} นาที หรือพักเกินเวลา · ไปตรวจว่าว่างจริงแล้วกด "ตรวจแล้ว" · จัดกลุ่มตามอาคารและชั้น`}
        actions={<Badge tone={total ? 'danger' : 'success'}>{t('{0} รายการ', loading ? '–' : total)}</Badge>}
      />
      {error && <ErrorState message={error.message} onRetry={refresh} />}
      {floorsQ.error && <ErrorState message={floorsQ.error.message} onRetry={floorsQ.refresh} />}
      {clearError && <ErrorState message={clearError} />}
      {loading ? (
        <Skeleton className="h-48" />
      ) : groups.length ? (
        groups.map((g) => (
          <Card as="section" key={g.key} aria-label={g.key} className="overflow-clip">
            <h2 className="sticky top-[var(--spacing-topbar)] z-10 flex items-center justify-between gap-2 border-b border-border bg-surface px-5 py-3 text-[15px] font-semibold md:px-6">
              {g.key}
              <span className="text-sm font-medium text-ink-muted tabular">{t('{0} ที่นั่ง', g.items.length)}</span>
            </h2>
            <ul className="divide-y divide-border px-5 md:px-6">
              {g.items.map((a) => <AlertItem key={a.id} alert={a} large onClear={request} />)}
            </ul>
          </Card>
        ))
      ) : (
        <Card>
          <EmptyState icon={CheckCheck} title={t("เคลียร์ครบแล้ว")}>{t('ไม่มีที่นั่งเกินเวลาในตอนนี้')}</EmptyState>
        </Card>
      )}
      {dialog}
      <UndoToast toast={toast} onUndo={undo} onDone={done} />
    </div>
  )
}

/* ---------------- Policies ---------------- */

// Every field is an app_settings key on the server (src/services/settings.js › SETTING_SPECS),
// with the same ranges. The server validates again and records each change in settings_audit.
const SECTIONS = [
  {
    id: 'booking',
    get title() { return t('การจอง') },
    fields: [
      { key: 'booking_window_days', get label() { return t('จองล่วงหน้าได้') }, get unit() { return t('วัน') }, min: 1, max: 14 },
      { key: 'max_hours_per_day', get label() { return t('จองได้สูงสุดต่อคนต่อวัน') }, get unit() { return t('ชั่วโมง') }, min: 0, max: 12, get hint() { return t('0 = ไม่จำกัด · ผู้ดูแลระบบไม่ถูกจำกัด') } },
      { key: 'default_group_min', get label() { return t('สมาชิกขั้นต่ำห้องประชุม (ค่าเริ่มต้น)') }, get unit() { return t('คน') }, min: 0, max: 50, get hint() { return t('0 หรือ 1 = ไม่กำหนด · ใช้กับห้องที่ไม่ได้ตั้งค่าเอง และไม่เกินความจุห้อง') } },
    ],
  },
  {
    id: 'session',
    get title() { return t('เช็กอินและพัก') },
    fields: [
      { key: 'checkin_window_min', get label() { return t('เช็กอินได้ถึงหลังเริ่มรอบ') }, get unit() { return t('นาที') }, min: 5, max: 30, get hint() { return t('เลยเวลานี้ระบบปล่อยที่นั่ง (No-show) และปิดรับจองรอบนั้น') } },
      { key: 'break_min', get label() { return t('ความยาว Break') }, get unit() { return t('นาที') }, min: 10, max: 60 },
      { key: 'meal_break_min', get label() { return t('Break ช่วงมื้ออาหาร') }, get unit() { return t('นาที') }, min: 10, max: 90, get hint() { return t('11:30–13:30 และ 17:00–19:00') } },
    ],
  },
  {
    id: 'exam',
    get title() { return t('โหมดช่วงสอบ') },
    toggle: { key: 'exam_mode', get label() { return t('เปิดโหมดช่วงสอบ') }, get detail() { return t('ใช้ช่วงจองล่วงหน้าที่สั้นลงและจำกัดชั่วโมงต่อวัน (ใช้ค่าที่เข้มกว่า)') } },
    fields: [
      { key: 'exam_window_days', get label() { return t('จองล่วงหน้าได้ (ช่วงสอบ)') }, get unit() { return t('วัน') }, min: 1, max: 14 },
      { key: 'exam_max_hours_per_day', get label() { return t('สูงสุดต่อคนต่อวัน (ช่วงสอบ)') }, get unit() { return t('ชั่วโมง') }, min: 1, max: 12 },
    ],
  },
  {
    id: 'credit',
    get title() { return t('คะแนนเครดิต') },
    credit: true,
    get note() { return t('คะแนนคำนวณจากประวัติการจองทั้งหมดด้วยค่าปัจจุบัน การเปลี่ยนค่าจึงมีผลกับคะแนนย้อนหลังด้วย') },
    fields: [
      { key: 'no_show_points', get label() { return t('ไม่เช็กอิน (No-show)') }, get unit() { return t('คะแนน') }, min: -30, max: 0 },
      { key: 'late_cancel_points', get label() { return t('ยกเลิกกระชั้นชิด') }, get unit() { return t('คะแนน') }, min: -30, max: 0 },
      { key: 'overtime_break_points', get label() { return t('พักเกินเวลา') }, get unit() { return t('คะแนน') }, min: -30, max: 0 },
      { key: 'completed_points', get label() { return t('ใช้งานครบและเช็กอิน') }, get unit() { return t('คะแนน') }, min: 0, max: 10 },
    ],
  },
]
const ALL_FIELDS = SECTIONS.flatMap((sec) => sec.fields)
const LABELS = Object.fromEntries([
  ...ALL_FIELDS.map((f) => [f.key, f.label]),
  ['exam_mode', tk('โหมดช่วงสอบ')],
  ['credit_score_enabled', tk('ระบบคะแนนเครดิต')],
])
const UNITS = Object.fromEntries(ALL_FIELDS.map((f) => [f.key, f.unit]))
const showValue = (key, v) => (typeof v === 'boolean' ? (v ? t('เปิด') : t('ปิด')) : `${v}${UNITS[key] ? ` ${t(UNITS[key])}` : ''}`)
const fieldInvalid = (f, v) => !Number.isInteger(v) || v < f.min || v > f.max
const timeText = (at) => new Date(at).toLocaleString(locale(), { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Bangkok' })

/** Admin switch for the whole credit-score system (saved at once, like the rest it is logged). */
function CreditScoreSwitch({ enabled, busy, onToggle }) {
  const POLICY = usePolicy()
  return (
    <Card as="section" aria-labelledby="credit-switch-title" className="space-y-3 p-5 md:p-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex min-w-0 flex-1 items-start gap-3">
          <span className="grid size-11 shrink-0 place-items-center rounded-control bg-primary-soft text-primary-soft-ink">
            <Gauge className="size-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h2 id="credit-switch-title" className="text-h3 font-semibold">{t('ระบบคะแนนเครดิต')}</h2>
            <p id="credit-switch-help" className="text-sm text-ink-muted">
              {enabled === false
                ? t('ปิดอยู่: นักศึกษาไม่เห็นคะแนน และจองได้โดยไม่ถูกจำกัดตามคะแนน')
                : t`เปิดอยู่: หักคะแนนเมื่อ No-show ยกเลิกกระชั้นชิด หรือพักเกินเวลา คะแนนต่ำกว่า ${POLICY.thresholds.limited} จองได้วันละ 1 ครั้ง ต่ำกว่า ${POLICY.thresholds.suspended} งดจอง ${POLICY.suspendDays} วัน`}
            </p>
          </div>
        </div>
        {enabled === null ? (
          <Skeleton className="h-8 w-24 rounded-pill" />
        ) : (
          <button
            type="button"
            role="switch"
            aria-checked={Boolean(enabled)}
            aria-labelledby="credit-switch-title"
            aria-describedby="credit-switch-help"
            disabled={busy}
            onClick={onToggle}
            className="inline-flex min-h-tap items-center gap-3 rounded-pill px-1 font-semibold disabled:opacity-60"
          >
            <span
              aria-hidden="true"
              className={`relative h-8 w-14 rounded-pill border-2 transition-colors ${enabled ? 'border-primary bg-primary' : 'border-border-input bg-surface-2'}`}
            >
              <span className={`absolute top-0.5 size-6 rounded-full shadow-xs transition-[left] ${enabled ? 'left-[26px] bg-on-primary' : 'left-0.5 bg-ink-muted'}`} />
            </span>
            <span className="w-8 text-left">{enabled ? t('เปิด') : t('ปิด')}</span>
          </button>
        )}
      </div>
    </Card>
  )
}

function NumberField({ f, value, onChange }) {
  const bad = fieldInvalid(f, value)
  const help = bad ? t`ใส่จำนวนเต็ม ${f.min} ถึง ${f.max} ${f.unit}` : f.hint
  return (
    <label className="block space-y-1.5" htmlFor={`policy-${f.key}`}>
      <span className="text-sm font-medium">{f.label}</span>
      <span className="flex items-center gap-2">
        <input
          id={`policy-${f.key}`}
          type="number"
          inputMode="numeric"
          step={1}
          aria-invalid={bad || undefined}
          aria-describedby={help ? `policy-${f.key}-help` : undefined}
          min={f.min}
          max={f.max}
          value={Number.isFinite(value) ? value : ''}
          onChange={(e) => onChange(e.target.value === '' ? NaN : Number(e.target.value))}
          className={`h-11 w-full rounded-control border bg-surface px-3 tabular focus:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 ${bad ? 'border-danger focus:border-danger' : 'border-border-input focus:border-primary'}`}
        />
        <span className="w-16 shrink-0 text-sm text-ink-muted">{f.unit}</span>
      </span>
      {help && <span id={`policy-${f.key}-help`} className={`block text-sm ${bad ? 'text-danger' : 'text-ink-subtle'}`}>{help}</span>}
    </label>
  )
}

export function PoliciesPage() {
  const [saved, setSaved] = useState(null)
  const [draft, setDraft] = useState(null)
  const [audit, setAudit] = useState([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [loadError, setLoadError] = useState(null)
  const [savedAt, setSavedAt] = useState(null)

  // Server state → form.
  const load = useCallback(() => getSettings().then((data) => {
      setLoadError(null)
      setSaved(data.settings)
      setDraft(data.settings)
      setAudit(data.audit ?? [])
    }, setLoadError), [])
  useEffect(() => { load() }, [load])

  async function save(changes) {
    setBusy(true)
    setError('')
    try {
      const out = await saveSettings(changes)
      setSaved(out.settings)
      setDraft((d) => ({ ...d, ...changes }))
      setAudit(out.audit ?? [])
      setSavedAt(new Date())
      setFeatures({ creditScore: out.settings.credit_score_enabled })
      loadFeatures({ force: true }) // every open screen picks up the new rules
      return true
    } catch (err) {
      setError(err.message)
      return false
    } finally {
      setBusy(false)
    }
  }

  const creditOn = saved?.credit_score_enabled === true
  const sections = SECTIONS.filter((sec) => !sec.credit || creditOn)
  const fields = sections.flatMap((sec) => sec.fields)
  const keys = [...fields.map((f) => f.key), 'exam_mode']
  const changes = saved && draft ? keys.filter((k) => draft[k] !== saved[k]) : []
  const invalid = draft ? fields.filter((f) => fieldInvalid(f, draft[f.key])) : []
  const mealTooShort = draft && draft.meal_break_min < draft.break_min
  const dirty = changes.length > 0
  const set = (key, value) => { setSavedAt(null); setDraft((d) => ({ ...d, [key]: value })) }

  function submit(e) {
    e.preventDefault()
    if (!dirty || invalid.length || mealTooShort) return
    save(Object.fromEntries(changes.map((k) => [k, draft[k]])))
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <PageHeader title={t("นโยบายการจอง")} description={t("กติกาที่ระบบใช้จริงกับทุกการจอง · บันทึกแล้วมีผลทันทีกับคำขอถัดไป")} />
      {loadError && <ErrorState message={loadError.message} onRetry={load} />}
      <CreditScoreSwitch enabled={saved ? creditOn : null} busy={busy} onToggle={() => save({ credit_score_enabled: !creditOn })} />
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        {!draft ? (
          !loadError && <Skeleton className="h-96" />
        ) : (
          <Card as="form" className="space-y-6 p-5 md:p-6" noValidate onSubmit={submit}>
            {sections.map((sec) => (
              <fieldset key={sec.id} className="space-y-4">
                <legend className="mb-1 text-h3 font-semibold">{sec.title}</legend>
                {sec.note && <p className="text-sm text-ink-muted">{sec.note}</p>}
                {sec.toggle && (
                  <label className="flex min-h-tap cursor-pointer items-start gap-3 rounded-control bg-surface-2 p-4">
                    <input type="checkbox" checked={draft[sec.toggle.key]} onChange={(e) => set(sec.toggle.key, e.target.checked)} className="mt-1 size-5 accent-primary" />
                    <span>
                      <span className="block font-semibold">{sec.toggle.label}</span>
                      <span className="block text-sm text-ink-muted">{sec.toggle.detail}</span>
                    </span>
                  </label>
                )}
                <div className="grid gap-5 sm:grid-cols-2">
                  {sec.fields.map((f) => <NumberField key={f.key} f={f} value={draft[f.key]} onChange={(v) => set(f.key, v)} />)}
                </div>
              </fieldset>
            ))}
            {mealTooShort && <p className="text-sm text-danger">{t('Break ช่วงมื้ออาหารต้องไม่สั้นกว่า Break ปกติ')}</p>}
            {error && <ErrorState message={error} />}
            <div className="flex flex-wrap items-center justify-end gap-2 border-t border-border pt-4">
              <p role="status" aria-live="polite" className="mr-auto text-sm text-success">
                {savedAt && !dirty ? t`บันทึกแล้ว ${savedAt.toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit' })} น.` : ''}
              </p>
              <Button variant="ghost" disabled={!dirty || busy} onClick={() => setDraft(saved)}>{t('ยกเลิกการแก้ไข')}</Button>
              <Button type="submit" icon={Save} busy={busy} disabled={!dirty || invalid.length > 0 || mealTooShort}>{t('บันทึก')}</Button>
            </div>
          </Card>
        )}

        <div className="space-y-6">
          <Card className="p-5">
            <h2 className="mb-3 text-h3 font-semibold">{t('ก่อน → หลัง')}</h2>
            {changes.length ? (
              <ul className="space-y-2 text-sm">
                {changes.map((k) => (
                  <li key={k} className="flex items-center justify-between gap-2">
                    <span className="text-ink-muted">{t(LABELS[k])}</span>
                    <span className="font-semibold tabular whitespace-nowrap">{showValue(k, saved[k])} → <span className="text-primary-ink">{Number.isNaN(draft[k]) ? '–' : showValue(k, draft[k])}</span></span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-ink-muted">{t('ยังไม่มีการเปลี่ยนแปลง')}</p>
            )}
          </Card>
          <Card className="p-5">
            <h2 className="mb-3 text-h3 font-semibold">{t('ประวัติการแก้ไข')}</h2>
            {audit.length ? (
              <ul className="divide-y divide-border text-sm">
                {audit.map((a, i) => (
                  <li key={`${a.at}-${a.key}-${i}`} className="py-2.5">
                    <p>{t(LABELS[a.key] ?? a.key)} {showValue(a.key, a.from)} → {showValue(a.key, a.to)}</p>
                    <p className="text-xs text-ink-subtle tabular">{timeText(a.at)} · {a.by ?? t('ไม่ทราบผู้แก้ไข')}</p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-ink-muted">{t('ยังไม่มีการแก้ไข · ระบบใช้ค่าเริ่มต้น')}</p>
            )}
          </Card>
        </div>
      </div>
    </div>
  )
}

/* ---------------- Analytics ---------------- */

const HEAT = ['bg-heat-0 text-heat-0-ink', 'bg-heat-1 text-heat-1-ink', 'bg-heat-2 text-heat-2-ink', 'bg-heat-3 text-heat-3-ink', 'bg-heat-4 text-heat-4-ink']
const heatClass = (v) => HEAT[Math.min(4, Math.floor(v / 20))]

const RANGE_DAYS = { week: 7, month: 30 }
const fmtPct = (v) => (v == null ? '–' : `${v}%`)

export function AnalyticsPage() {
  const [range, setRange] = useState('week')
  const days = RANGE_DAYS[range]
  const fetchAnalytics = useCallback(() => getAnalytics(days), [days])
  const q = usePolling(fetchAnalytics, 60_000, range)
  const { error, refresh } = q
  const data = q.data && q.data.days === days ? q.data : null
  const heat = data?.heatmap ?? { hours: [], rows: [] }
  const r = data?.rates
  const RATES = [
    { label: t('อัตรา No-show'), value: fmtPct(r?.noShow), detail: r && t`${r.noShows} จาก ${r.ended} รอบที่จบแล้ว` },
    { label: t('พักเกินเวลา'), value: fmtPct(r?.overtimeBreak), detail: r && t`${r.overruns} จาก ${r.breaks} ครั้งที่พัก` },
    { label: t('ใช้งานเฉลี่ยต่อรอบ'), value: r?.avgSessionMin == null ? '–' : t`${r.avgSessionMin} นาที`, detail: t('นับจากเช็กอินถึงเช็กเอาต์หรือจบรอบ') },
    { label: t('ระบบปล่อยที่นั่งวันนี้'), value: r ? t`${r.releasedToday} ที่` : '–', detail: t('No-show และพักเกินเวลา') },
  ]

  return (
    <div className="mx-auto max-w-[1400px] space-y-6">
      <PageHeader
        title={t("สถิติการใช้งาน")}
        description={data ? t`จากการจองจริง ${data.from} ถึง ${data.to} · ความหนาแน่นรายพื้นที่รายชั่วโมง และอัตราการใช้งานผิดเงื่อนไข` : t('ความหนาแน่นรายพื้นที่รายชั่วโมง และอัตราการใช้งานผิดเงื่อนไข')}
        actions={<Segmented label={t("ช่วงเวลา")} value={range} onChange={setRange} options={[{ id: 'week', label: t('7 วัน') }, { id: 'month', label: t('30 วัน') }]} />}
      />
      {error && <ErrorState message={error.message} onRetry={refresh} />}

      <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {RATES.map((r) => (
          <li key={r.label} className="card p-4 md:p-5">
            <p className="text-sm text-ink-muted">{r.label}</p>
            {data ? <p className="mt-1 text-2xl font-bold tabular md:text-[28px]">{r.value}</p> : <Skeleton className="mt-1 h-8 w-20" />}
            {data && r.detail && <p className="mt-1 text-xs text-ink-subtle tabular">{r.detail}</p>}
          </li>
        ))}
      </ul>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card as="section" className="p-5 md:p-6 lg:col-span-2" aria-labelledby="chart-hourly">
          <div className="mb-1 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
            <h2 id="chart-hourly" className="text-h3 font-semibold">{t('ความหนาแน่นรายชั่วโมง')}</h2>
            <CrowdLegend className="text-xs" />
          </div>
          {data ? <HourlyOccupancyChart hourly={data.hourly ?? []} /> : <Skeleton className="mt-4 h-64" />}
        </Card>
        <Card as="section" className="p-5 md:p-6" aria-labelledby="chart-outcomes">
          <h2 id="chart-outcomes" className="mb-3 text-h3 font-semibold">{t('ผลลัพธ์ของรอบที่จบแล้ว')}</h2>
          {data ? <OutcomeChart outcomes={data.outcomes ?? { completed: 0, noShow: 0, overtimeBreak: 0 }} /> : <Skeleton className="h-40" />}
        </Card>
      </div>

      <Card as="section" className="p-5 md:p-6" aria-labelledby="chart-util">
        <h2 id="chart-util" className="text-h3 font-semibold">{t('อัตราการใช้งานตามพื้นที่')}</h2>
        <p className="mb-5 mt-1 text-sm text-ink-muted">{t('ที่นั่งที่มีคนเช็กอินเทียบกับที่นั่งที่เปิดทั้งหมด · ห้องประชุมนับเป็นห้องต่อชั่วโมง')}</p>
        {!data ? (
          <Skeleton className="h-48" />
        ) : !data.utilization?.spaces.length ? (
          <EmptyState icon={Users} title={t("ยังไม่มีพื้นที่")}>{t('เพิ่มพื้นที่อ่านหนังสือหรือ Co-working ได้ที่หน้าจัดการพื้นที่')}</EmptyState>
        ) : (
          <UtilizationChart utilization={data.utilization} />
        )}
      </Card>

      <Card className="p-5 md:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-h3 font-semibold">{t('ความหนาแน่นเฉลี่ย (%) · พื้นที่ × ชั่วโมง')}</h2>
          <ul className="flex items-center gap-1 text-xs text-ink-muted" aria-label={t("สเกลสี")}>
            <li>0</li>
            {HEAT.map((c, i) => <li key={i} aria-hidden="true" className={`h-3 w-6 rounded-[3px] ${c.split(' ')[0]}`} />)}
            <li>100</li>
          </ul>
        </div>
        <p className="mb-3 text-sm text-ink-muted">{t('คนที่เช็กอินแล้วเทียบกับความจุ เฉลี่ยเฉพาะชั่วโมงที่อาคารเปิด · ช่อง – คือไม่เปิดในช่วงนี้')}</p>
        {!data ? (
          <Skeleton className="h-48" />
        ) : !heat.rows.length ? (
          <EmptyState icon={Users} title={t("ยังไม่มีพื้นที่")}>{t('เพิ่มพื้นที่อ่านหนังสือหรือ Co-working ได้ที่หน้าจัดการพื้นที่')}</EmptyState>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] table-fixed border-separate border-spacing-1 text-sm">
              <colgroup>
                <col className="w-48" />
                {heat.hours.map((h) => <col key={h} />)}
              </colgroup>
              <thead>
                <tr>
                  <th scope="col" className="text-left font-medium text-ink-muted">{t('พื้นที่')}</th>
                  {heat.hours.map((h) => (
                    <th key={h} scope="col" className="font-medium text-ink-muted tabular">{String(h).padStart(2, '0')}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {heat.rows.map((row) => (
                  <tr key={row.id}>
                    <th scope="row" className="pr-2 text-left font-medium break-words">
                      {localName(row.zone, row.zoneEn)}
                      <span className="block text-xs font-normal text-ink-subtle">{localName(row.building, row.buildingEn)}</span>
                    </th>
                    {row.values.map((v, i) => (
                      v == null
                        ? <td key={i} className="h-10 rounded-[6px] bg-surface-2 text-center text-ink-subtle" aria-label={t("ไม่เปิด")}>–</td>
                        : <td key={i} className={`h-10 rounded-[6px] text-center font-semibold tabular ${heatClass(v)}`}>{v}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  )
}
