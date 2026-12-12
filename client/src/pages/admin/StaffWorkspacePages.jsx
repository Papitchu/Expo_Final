// Staff workspace (PRODUCT.md › Staff / Admin): floor monitor, patrol queue, policies, analytics.
// Seat states come from bookings on the server (GET /api/admin/floor, src/services/floor.js) and
// analytics from GET /api/admin/analytics. The system releases no-shows and Break overruns itself;
// staff confirm a released seat is clear (POST /api/admin/floor/cleared/:id). The credit-score
// switch on Policies is saved on the server; the rest of the Policies form is not yet.
import { AlertTriangle, BellRing, CheckCheck, Clock, Coffee, Gauge, Save, User, Users } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { SeatLegend, SeatTile } from '../../components/SeatMap.jsx'
import ConfirmDialog from '../../components/ConfirmDialog.jsx'
import UndoToast from '../../components/UndoToast.jsx'
import { Badge, Button, Callout, Card, EmptyState, ErrorState, PageHeader, Segmented, Skeleton } from '../../components/ui.jsx'
import { usePolling } from '../../hooks/usePolling.js'
import { getAnalytics, getFloor, getFloors, setSeatCleared } from '../../services/admin.js'
import { getSettings, saveSettings, setFeatures, useCreditEnabled } from '../../services/features.js'
import { ALERT_TEXT, alertsFrom, POLICY, SAMPLE_AUDIT, SEAT_STATES } from '../../services/policy.js'
import { listSpaces } from '../../services/spaces.js'
import { seatAttributes } from '../../utils/seats.js'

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
  const request = useCallback((alert) => { setError(''); setPending(alert) }, [])
  const cancel = useCallback(() => setPending(null), [])
  const confirm = useCallback(async () => {
    if (!pending) return
    setBusy(true)
    try {
      await setSeatCleared(pending.bookingId, true)
      setToast({ key: pending.bookingId, at: Date.now(), message: `ตรวจที่นั่ง ${pending.seatId} แล้ว` })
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
    setToast((t) => {
      if (t) setSeatCleared(t.key, false).then(onChange, (err) => setError(err.message))
      return null
    })
  }, [onChange])
  const done = useCallback(() => setToast(null), [])
  const penalty = pending && (pending.kind === 'noshow' ? POLICY.points.noShow : POLICY.points.overtimeBreak)
  const dialog = pending && (
    <ConfirmDialog
      title={`ตรวจที่นั่ง ${pending.seatId} แล้ว?`}
      confirmLabel="ยืนยัน ที่นั่งว่างจริง"
      cancelLabel="ยังไม่ได้ตรวจ"
      tone="primary"
      busy={busy}
      onClose={cancel}
      onConfirm={confirm}
    >
      <p className="font-medium text-ink">ยืนยันว่าคุณอยู่ที่ที่นั่ง {pending.seatId} และไม่มีผู้ใช้งานหรือของวางทิ้งไว้</p>
      <p>{ALERT_TEXT[pending.kind](pending.minutes, pending.limitMin)} · {pending.spaceName}</p>
      <p>
        ระบบปล่อยที่นั่งให้จองใหม่แล้ว · การยืนยันนำออกจากคิวตรวจ
        {creditOn && ` · ระบบหัก ${pending.kind === 'noshow' ? 'No-show' : 'พักเกินเวลา'} ${penalty} คะแนนแล้ว การยืนยันไม่เปลี่ยนคะแนน`}
        {' · '}เลิกทำได้ภายใน 5 วินาทีหลังยืนยัน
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
        {showSpace && <p className="truncate text-xs text-ink-subtle">{alert.spaceName}</p>}
      </div>
      {alert.released ? (
        <Button variant="secondary" className={large ? 'min-h-14 px-5' : 'px-4'} onClick={() => onClear(alert)}>
          ตรวจแล้ว
        </Button>
      ) : (
        <Badge tone="warning">ระบบกำลังปล่อยที่นั่ง</Badge>
      )}
    </li>
  )
}

const slotLabel = (slot) => (slot ? `${slot}–${String(Number(slot.slice(0, 2)) + 1).padStart(2, '0')}:00` : '')

/**
 * For screens whose data is not saved on or read from the server yet (the Policies form):
 * say so on screen so nobody acts on it. Floor, Patrol and Analytics read live bookings.
 */
function SampleDataNotice({ children }) {
  return (
    <Callout tone="warning" icon={AlertTriangle} title="ข้อมูลตัวอย่าง · Prototype">
      {children}
    </Callout>
  )
}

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
        title="ภาพรวมพื้นที่"
        description={data ? `สถานะจากการจองจริง รอบ ${slotLabel(data.slot)} น. · อัปเดตทุก ${FLOOR_POLL_MS / 1000} วินาที` : 'สถานะจากการจองจริงของชั่วโมงนี้'}
        actions={
          spaces.length > 0 && (
            <label className="flex w-full min-w-0 items-center gap-2 text-sm text-ink-muted sm:w-auto">
              <span className="shrink-0">พื้นที่</span>
              <select
                value={space?.id ?? ''}
                onChange={(e) => setSpaceId(e.target.value)}
                className="min-h-tap w-full min-w-0 truncate rounded-control border border-border-input bg-surface px-3 font-medium text-ink sm:w-auto sm:max-w-xs"
              >
                {spaces.map((s) => <option key={s.id} value={s.id}>{s.name} · {s.building} {s.floor}</option>)}
              </select>
            </label>
          )
        }
      />
      {error && <ErrorState message={error.message} onRetry={refresh} />}
      {floorQ.error && <ErrorState message={floorQ.error.message} onRetry={floorQ.refresh} />}
      {clearError && <ErrorState message={clearError} />}

      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5" aria-label="สรุปสถานะที่นั่ง">
        {counts.map(({ k, n }) => {
          const Icon = COUNTER_ICON[k]
          return (
            <li key={k} className="card flex items-center gap-3 p-4">
              <span className={`grid size-10 shrink-0 place-items-center rounded-control ${COUNTER_TONE[k]}`}>
                <Icon className="size-5" aria-hidden="true" />
              </span>
              <span className="min-w-0">
                <span className="block text-2xl leading-8 font-bold tabular">{data ? n : '–'}</span>
                <span className="block truncate text-xs text-ink-muted">{SEAT_STATES[k].label}</span>
              </span>
            </li>
          )
        })}
      </ul>

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
        <Card className="space-y-4 p-5 md:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-h3 font-semibold">{space ? `${space.name} · ${space.floor}` : 'ผังที่นั่ง'}</h2>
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
                <EmptyState icon={Users} title="ยังไม่มีที่นั่งในพื้นที่นี้">เพิ่มที่นั่งหรือโซน Walk-in ได้ที่หน้าจัดการพื้นที่</EmptyState>
              )}
            </>
          )}
        </Card>

        <Card as="section" aria-labelledby="alerts-title" className="p-5 md:p-6">
          <div className="flex items-center justify-between gap-2">
            <h2 id="alerts-title" className="flex items-center gap-2 text-h3 font-semibold">
              <BellRing className="size-5 text-primary-ink" aria-hidden="true" /> คิวแจ้งเตือน
            </h2>
            <Badge tone={alerts.length ? 'danger' : 'success'}>{alerts.length} รายการ</Badge>
          </div>
          {alerts.length ? (
            <ul className="mt-2 divide-y divide-border">
              {alerts.map((a) => (
                <AlertItem key={a.id} alert={a} showSpace={false} onClear={request} />
              ))}
            </ul>
          ) : (
            <EmptyState icon={CheckCheck} title="ไม่มีที่นั่งต้องจัดการ">ทุกที่นั่งในพื้นที่นี้ใช้งานตามเวลา</EmptyState>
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
    <section aria-label="โซน Walk-in" className="space-y-3">
      <h3 className="text-sm font-semibold text-ink-muted">โซน Walk-in</h3>
      <ul className="space-y-3">
        {zones.map((z) => {
          const held = z.capacity - z.counts.available
          return (
            <li key={z.id} className="rounded-card bg-surface-2 p-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <p className="font-semibold">{z.name}</p>
                <p className="text-sm text-ink-muted tabular">ว่าง {z.counts.available} จาก {z.capacity} ที่</p>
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
      const key = `${s.building} · ${s.floor}`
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
        title="ตรวจพื้นที่"
        description={`ที่นั่งที่ระบบปล่อยคืนเพราะไม่เช็กอินใน ${POLICY.checkinGraceMin} นาที หรือพักเกินเวลา · ไปตรวจว่าว่างจริงแล้วกด "ตรวจแล้ว" · จัดกลุ่มตามอาคารและชั้น`}
        actions={<Badge tone={total ? 'danger' : 'success'}>{loading ? '–' : total} รายการ</Badge>}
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
              <span className="text-sm font-medium text-ink-muted tabular">{g.items.length} ที่นั่ง</span>
            </h2>
            <ul className="divide-y divide-border px-5 md:px-6">
              {g.items.map((a) => <AlertItem key={a.id} alert={a} large onClear={request} />)}
            </ul>
          </Card>
        ))
      ) : (
        <Card>
          <EmptyState icon={CheckCheck} title="เคลียร์ครบแล้ว">ไม่มีที่นั่งเกินเวลาในตอนนี้</EmptyState>
        </Card>
      )}
      {dialog}
      <UndoToast toast={toast} onUndo={undo} onDone={done} />
    </div>
  )
}

/* ---------------- Policies ---------------- */

const FIELDS = [
  { key: 'quota', label: 'จองได้สูงสุดต่อวัน', unit: 'รอบ', min: 1, max: 6 },
  { key: 'grace', label: 'ระยะเวลาเช็กอินหลังเริ่มรอบ', unit: 'นาที', min: 0, max: 30 },
  { key: 'breakMin', label: 'ความยาว Break Pass', unit: 'นาที', min: 0, max: 90 },
  { key: 'noShow', label: 'โทษ No-show', unit: 'คะแนน', min: -30, max: 0 },
]

/** Admin switch for the whole credit-score system, saved on the server (app_settings). */
function CreditScoreSwitch() {
  const [enabled, setEnabled] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    getSettings()
      .then((s) => setEnabled(s.credit_score_enabled))
      .catch((err) => setError(err.message))
  }, [])

  async function toggle() {
    setBusy(true)
    setError('')
    try {
      const next = await saveSettings({ credit_score_enabled: !enabled })
      setEnabled(next.credit_score_enabled)
      setFeatures({ creditScore: next.credit_score_enabled })
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card as="section" aria-labelledby="credit-switch-title" className="space-y-3 p-5 md:p-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex min-w-0 flex-1 items-start gap-3">
          <span className="grid size-11 shrink-0 place-items-center rounded-control bg-primary-soft text-primary-soft-ink">
            <Gauge className="size-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h2 id="credit-switch-title" className="text-h3 font-semibold">ระบบคะแนนเครดิต</h2>
            <p id="credit-switch-help" className="text-sm text-ink-muted">
              {enabled === false
                ? 'ปิดอยู่: นักศึกษาไม่เห็นคะแนน และจองได้โดยไม่ถูกจำกัดตามคะแนน'
                : `เปิดอยู่: หักคะแนนเมื่อ No-show หรือยกเลิกกระชั้นชิด คะแนนต่ำกว่า ${POLICY.thresholds.limited} จองได้วันละ 1 ครั้ง ต่ำกว่า ${POLICY.thresholds.suspended} งดจอง 7 วัน`}
            </p>
          </div>
        </div>
        {enabled === null && !error ? (
          <Skeleton className="h-8 w-24 rounded-pill" />
        ) : (
          <button
            type="button"
            role="switch"
            aria-checked={Boolean(enabled)}
            aria-labelledby="credit-switch-title"
            aria-describedby="credit-switch-help"
            disabled={busy || enabled === null}
            onClick={toggle}
            className="inline-flex min-h-tap items-center gap-3 rounded-pill px-1 font-semibold disabled:opacity-60"
          >
            <span
              aria-hidden="true"
              className={`relative h-8 w-14 rounded-pill border-2 transition-colors ${enabled ? 'border-primary bg-primary' : 'border-border-input bg-surface-2'}`}
            >
              <span className={`absolute top-0.5 size-6 rounded-full shadow-xs transition-[left] ${enabled ? 'left-[26px] bg-on-primary' : 'left-0.5 bg-ink-muted'}`} />
            </span>
            <span className="w-8 text-left">{enabled ? 'เปิด' : 'ปิด'}</span>
          </button>
        )}
      </div>
      {error && <ErrorState message={error} />}
    </Card>
  )
}

export function PoliciesPage() {
  const initial = useMemo(
    () => ({
      quota: 3,
      grace: POLICY.checkinGraceMin,
      breakMin: POLICY.breakPassMin,
      noShow: POLICY.points.noShow,
      exam: false,
    }),
    [],
  )
  const [saved, setSaved] = useState(initial)
  const [draft, setDraft] = useState(initial)
  const creditOn = useCreditEnabled()
  // Point penalties only mean something while the credit system is on.
  const fields = FIELDS.filter((f) => creditOn || f.unit !== 'คะแนน')
  const changes = fields.filter((f) => draft[f.key] !== saved[f.key])
  const examChanged = draft.exam !== saved.exam
  const [savedAt, setSavedAt] = useState(null)
  // Inline validation: a value outside its range blocks saving and says what is allowed.
  const invalid = (f) => !Number.isFinite(draft[f.key]) || draft[f.key] < f.min || draft[f.key] > f.max
  const hasErrors = fields.some(invalid)
  const dirty = changes.length > 0 || examChanged

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <PageHeader title="นโยบายการจอง" description="ตั้งค่ากติกาการจองและบทลงโทษ" />
      <SampleDataNotice>ค่าในฟอร์มนี้เป็นต้นแบบ ยังไม่บันทึกไปยังเซิร์ฟเวอร์ · กติกาที่ระบบใช้จริง: เช็กอินภายใน 15 นาทีหลังเริ่ม พัก 30 นาที (ช่วงมื้ออาหาร 45 นาที) · สวิตช์คะแนนเครดิตด้านล่างบันทึกจริง</SampleDataNotice>
      <CreditScoreSwitch />
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <Card as="form" className="space-y-6 p-5 md:p-6" noValidate onSubmit={(e) => { e.preventDefault(); if (hasErrors) return; setSaved(draft); setSavedAt(new Date()) }}>
          <div className="grid gap-5 sm:grid-cols-2">
            {fields.map((f) => (
              <label key={f.key} className="block space-y-1.5" htmlFor={`policy-${f.key}`}>
                <span className="text-sm font-medium">{f.label}</span>
                <span className="flex items-center gap-2">
                  <input
                    id={`policy-${f.key}`}
                    type="number"
                    inputMode="numeric"
                    aria-invalid={invalid(f) || undefined}
                    aria-describedby={invalid(f) ? `policy-${f.key}-error` : undefined}
                    min={f.min}
                    max={f.max}
                    value={draft[f.key]}
                    onChange={(e) => { setSavedAt(null); setDraft({ ...draft, [f.key]: e.target.value === '' ? NaN : Number(e.target.value) }) }}
                    className={`h-11 w-full rounded-control border bg-surface px-3 tabular focus:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 ${invalid(f) ? 'border-danger focus:border-danger' : 'border-border-input focus:border-primary'}`}
                  />
                  <span className="w-14 shrink-0 text-sm text-ink-muted">{f.unit}</span>
                </span>
                {invalid(f) && (
                  <span id={`policy-${f.key}-error`} className="block text-sm text-danger">ใส่ค่า {f.min} ถึง {f.max} {f.unit}</span>
                )}
              </label>
            ))}
          </div>
          <label className="flex min-h-tap cursor-pointer items-start gap-3 rounded-control bg-surface-2 p-4">
            <input type="checkbox" checked={draft.exam} onChange={(e) => { setSavedAt(null); setDraft({ ...draft, exam: e.target.checked }) }} className="mt-1 size-5 accent-primary" />
            <span>
              <span className="block font-semibold">โหมดช่วงสอบ</span>
              <span className="block text-sm text-ink-muted">ลดการจองล่วงหน้าเหลือ 3 วัน และจำกัด 2 รอบต่อวัน</span>
            </span>
          </label>
          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-border pt-4">
            <p role="status" aria-live="polite" className="mr-auto text-sm text-success">
              {savedAt && !dirty ? `บันทึกแล้ว ${savedAt.toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' })} น.` : ''}
            </p>
            <Button variant="ghost" disabled={!dirty} onClick={() => setDraft(saved)}>ยกเลิกการแก้ไข</Button>
            <Button type="submit" icon={Save} disabled={!dirty || hasErrors}>บันทึก</Button>
          </div>
        </Card>

        <div className="space-y-6">
          <Card className="p-5">
            <h2 className="mb-3 text-h3 font-semibold">ก่อน → หลัง</h2>
            {changes.length || examChanged ? (
              <ul className="space-y-2 text-sm">
                {changes.map((f) => (
                  <li key={f.key} className="flex items-center justify-between gap-2">
                    <span className="text-ink-muted">{f.label}</span>
                    <span className="font-semibold tabular whitespace-nowrap">{saved[f.key]} → <span className="text-primary-ink">{draft[f.key]}</span></span>
                  </li>
                ))}
                {examChanged && (
                  <li className="flex justify-between gap-2"><span className="text-ink-muted">โหมดช่วงสอบ</span><span className="font-semibold text-primary-ink">{draft.exam ? 'เปิด' : 'ปิด'}</span></li>
                )}
              </ul>
            ) : (
              <p className="text-sm text-ink-muted">ยังไม่มีการเปลี่ยนแปลง</p>
            )}
          </Card>
          <Card className="p-5">
            <h2 className="mb-3 text-h3 font-semibold">ประวัติการแก้ไข</h2>
            <ul className="divide-y divide-border text-sm">
              {SAMPLE_AUDIT.map((a) => (
                <li key={a.at} className="py-2.5">
                  <p>{a.change}</p>
                  <p className="text-xs text-ink-subtle tabular">{a.at} · {a.who}</p>
                </li>
              ))}
            </ul>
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
    { label: 'อัตรา No-show', value: fmtPct(r?.noShow), detail: r && `${r.noShows} จาก ${r.ended} รอบที่จบแล้ว` },
    { label: 'พักเกินเวลา', value: fmtPct(r?.overtimeBreak), detail: r && `${r.overruns} จาก ${r.breaks} ครั้งที่พัก` },
    { label: 'ใช้งานเฉลี่ยต่อรอบ', value: r?.avgSessionMin == null ? '–' : `${r.avgSessionMin} นาที`, detail: 'นับจากเช็กอินถึงเช็กเอาต์หรือจบรอบ' },
    { label: 'ระบบปล่อยที่นั่งวันนี้', value: r ? `${r.releasedToday} ที่` : '–', detail: 'No-show และพักเกินเวลา' },
  ]

  return (
    <div className="mx-auto max-w-[1400px] space-y-6">
      <PageHeader
        title="สถิติการใช้งาน"
        description={data ? `จากการจองจริง ${data.from} ถึง ${data.to} · ความหนาแน่นรายพื้นที่รายชั่วโมง และอัตราการใช้งานผิดเงื่อนไข` : 'ความหนาแน่นรายพื้นที่รายชั่วโมง และอัตราการใช้งานผิดเงื่อนไข'}
        actions={<Segmented label="ช่วงเวลา" value={range} onChange={setRange} options={[{ id: 'week', label: '7 วัน' }, { id: 'month', label: '30 วัน' }]} />}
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

      <Card className="p-5 md:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-h3 font-semibold">ความหนาแน่นเฉลี่ย (%) · พื้นที่ × ชั่วโมง</h2>
          <ul className="flex items-center gap-1 text-xs text-ink-muted" aria-label="สเกลสี">
            <li>0</li>
            {HEAT.map((c, i) => <li key={i} aria-hidden="true" className={`h-3 w-6 rounded-[3px] ${c.split(' ')[0]}`} />)}
            <li>100</li>
          </ul>
        </div>
        <p className="mb-3 text-sm text-ink-muted">คนที่เช็กอินแล้วเทียบกับความจุ เฉลี่ยเฉพาะชั่วโมงที่อาคารเปิด · ช่อง – คือไม่เปิดในช่วงนี้</p>
        {!data ? (
          <Skeleton className="h-48" />
        ) : !heat.rows.length ? (
          <EmptyState icon={Users} title="ยังไม่มีพื้นที่">เพิ่มพื้นที่อ่านหนังสือหรือ Co-working ได้ที่หน้าจัดการพื้นที่</EmptyState>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] table-fixed border-separate border-spacing-1 text-sm">
              <colgroup>
                <col className="w-48" />
                {heat.hours.map((h) => <col key={h} />)}
              </colgroup>
              <thead>
                <tr>
                  <th scope="col" className="text-left font-medium text-ink-muted">พื้นที่</th>
                  {heat.hours.map((h) => (
                    <th key={h} scope="col" className="font-medium text-ink-muted tabular">{String(h).padStart(2, '0')}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {heat.rows.map((row) => (
                  <tr key={row.id}>
                    <th scope="row" className="truncate pr-2 text-left font-medium" title={`${row.zone} · ${row.building}`}>
                      {row.zone}
                      <span className="block truncate text-xs font-normal text-ink-subtle">{row.building}</span>
                    </th>
                    {row.values.map((v, i) => (
                      v == null
                        ? <td key={i} className="h-10 rounded-[6px] bg-surface-2 text-center text-ink-subtle" aria-label="ไม่เปิด">–</td>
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
