// Client-side stand-ins for features the server does not have yet (PRODUCT.md › Still open):
// credit score, Break Pass / early check-out, and the staff workspace data.
// Everything here is labelled in the UI as sample data (ข้อมูลตัวอย่าง / โหมดสาธิต).
// Replace each function with an API call once the matching route exists.

import { useCallback, useSyncExternalStore } from 'react'
import { fullSeatId } from '../utils/seats.js'

/* ---------------- Policy defaults (PRODUCT.md › Credit score) ---------------- */

export const POLICY = {
  checkinGraceMin: 15,
  breakPassMin: 45,
  points: { noShow: -10, breakOverrun: -5, hogging: -15, lateCancel: -3, completed: +2 },
  thresholds: { limited: 70, suspended: 40 },
  /** Penalties are not deducted by the server yet; every penalty in the UI carries PILOT_NOTE. */
  enforced: false,
}

export const PILOT_NOTE = 'ช่วงทดลอง ยังไม่หักคะแนนจริง'

/* ---------------- Break Pass / check-out (per booking, this device) ---------------- */

const PASS_KEY = 'seatsense-pass-v1'
const listeners = new Set()

function readPasses() {
  try {
    return JSON.parse(localStorage.getItem(PASS_KEY) || '{}')
  } catch {
    return {}
  }
}
let passes = typeof window === 'undefined' ? {} : readPasses()

function writePasses(next) {
  passes = next
  try {
    localStorage.setItem(PASS_KEY, JSON.stringify(next))
  } catch {
    /* storage blocked: state lasts for this page only */
  }
  for (const l of listeners) l()
}

const subscribe = (l) => {
  listeners.add(l)
  return () => listeners.delete(l)
}

/** { breakStartedAt, breakEndedAt, checkedOutAt } for one booking, plus actions. */
export function usePassExtras(bookingId) {
  const extras = useSyncExternalStore(subscribe, () => passes[bookingId] ?? EMPTY)
  const patch = useCallback(
    (fields) => writePasses({ ...passes, [bookingId]: { ...(passes[bookingId] ?? {}), ...fields } }),
    [bookingId],
  )
  return {
    ...extras,
    startBreak: () => patch({ breakStartedAt: Date.now() }),
    endBreak: () => patch({ breakEndedAt: Date.now() }),
    checkOut: () => patch({ checkedOutAt: Date.now() }),
  }
}
const EMPTY = {}

/* ---------------- Credit score ---------------- */

const SAMPLE_HISTORY = [
  { id: 's1', at: '2026-11-18T09:20:00+07:00', label: 'ไม่ได้เช็กอินภายใน 15 นาที (No-show)', points: POLICY.points.noShow, sample: true },
  { id: 's2', at: '2026-11-21T14:05:00+07:00', label: 'ใช้งานครบและเช็กอินแล้ว', points: POLICY.points.completed, sample: true },
  { id: 's3', at: '2026-11-25T11:50:00+07:00', label: 'ใช้งานครบและเช็กอินแล้ว', points: POLICY.points.completed, sample: true },
]

/** Score out of 100 and its history. Real check-ins earn +2; the rest is labelled sample history. */
export function creditFor(bookings = []) {
  const earned = bookings
    .filter((b) => b.status === 'completed' && b.checkedInAt)
    .map((b) => ({ id: b.id, at: b.checkedInAt, label: `ใช้งานครบ · ${b.space?.name ?? b.id}`, points: POLICY.points.completed }))
  const history = [...earned, ...SAMPLE_HISTORY].sort((a, b) => new Date(b.at) - new Date(a.at))
  let score = 100
  for (const h of [...history].reverse()) score = Math.max(0, Math.min(100, score + h.points))
  const tier =
    score >= POLICY.thresholds.limited ? 'normal' : score >= POLICY.thresholds.suspended ? 'limited' : 'suspended'
  return { score, tier, history }
}

export const TIER_TEXT = {
  normal: { label: 'ปกติ', detail: 'จองได้ตามปกติ' },
  limited: { label: 'จำกัด', detail: 'จองได้วันละ 1 ครั้ง' },
  suspended: { label: 'ระงับ', detail: 'งดจอง 7 วัน แล้วรีเซ็ตเป็น 50' },
}

/* ---------------- Staff workspace (sample data) ---------------- */

export const SEAT_STATES = {
  available: { label: 'ว่าง' },
  reserved: { label: 'จองแล้ว · รอเช็กอิน' },
  occupied: { label: 'ใช้งานอยู่' },
  break: { label: 'พัก (Break Pass)' },
  alert: { label: 'เกินเวลา / ยึดที่' },
}

// Small deterministic PRNG so the sample floor looks the same on every load.
function rng(seed) {
  let s = seed
  return () => {
    s = (s * 16807) % 2147483647
    return (s - 1) / 2147483646
  }
}

/**
 * Sample live floor for a space: one entry per seat label. `minutes` is time in the current
 * state. Seats past a POLICY limit are promoted to `alert` with the reason in `kind`, so the
 * floor map and the Patrol queue never disagree and nothing inside a grace period is flagged.
 */
export function sampleFloor(space, seed = 7) {
  const rand = rng(seed + space.id.length * 31)
  const labels = space.seats?.length ? space.seats : Array.from({ length: Math.min(space.capacity, 24) }, (_, i) => `S${String(i + 1).padStart(2, '0')}`)
  return labels.map((label, i) => {
    const r = rand()
    let state = r < 0.32 ? 'available' : r < 0.5 ? 'reserved' : r < 0.82 ? 'occupied' : r < 0.92 ? 'break' : 'alert'
    const minutes = Math.round(rand() * 50) + 5
    let kind = state === 'alert' ? 'hogging' : null
    if (state === 'reserved' && minutes > POLICY.checkinGraceMin) [state, kind] = ['alert', 'noshow']
    if (state === 'break' && minutes > POLICY.breakPassMin) [state, kind] = ['alert', 'break']
    return { label, index: i, state, kind, minutes }
  })
}

/** Patrol queue: only seats already past a policy limit. */
export function alertsFrom(floor, space) {
  return floor
    .filter((s) => s.state === 'alert')
    .map((s) => ({
      id: `${space.id}-${s.label}`,
      seat: s.label,
      seatId: fullSeatId(space, s.label),
      spaceName: space.name,
      building: space.building,
      floor: space.floor,
      kind: s.kind,
      minutes: s.minutes,
    }))
    .sort((a, b) => b.minutes - a.minutes)
}

export const ALERT_TEXT = {
  noshow: (m) => `ไม่เช็กอิน ${m} นาที (เกินช่วงผ่อนผัน ${POLICY.checkinGraceMin} นาที)`,
  break: (m) => `พัก ${m} นาที (เกินสิทธิ์ ${POLICY.breakPassMin} นาที)`,
  hogging: (m) => `วางของทิ้งไว้ ${m} นาที`,
}

/** Penalty the student receives when staff release the seat for this reason. */
export const ALERT_PENALTY = {
  noshow: POLICY.points.noShow,
  break: POLICY.points.breakOverrun,
  hogging: POLICY.points.hogging,
}

/** Zone × hour occupancy (%) for the analytics heatmap. */
export function sampleHeatmap(spaces) {
  const rand = rng(42)
  const hours = Array.from({ length: 12 }, (_, i) => 8 + i)
  // Keyed by space id: two buildings can each have an area with the same name.
  const rows = spaces.map((s) => ({
    id: s.id,
    zone: s.name,
    building: s.building,
    values: hours.map((h) => {
      const peak = Math.exp(-((h - 13.5) ** 2) / 10) // busiest early afternoon
      return Math.min(100, Math.round(20 + peak * 70 + rand() * 18 - 6))
    }),
  }))
  return { hours, rows }
}

export const SAMPLE_RATES = { noShow: 8.4, breakOverrun: 3.1, avgSession: 48, releasedToday: 12 }

export const SAMPLE_AUDIT = [
  { at: '2026-12-01 09:12', who: 'staff01', change: 'Break Pass 30 → 45 นาที' },
  { at: '2026-11-28 16:40', who: 'admin', change: 'ปิดโหมดช่วงสอบ (กลับเป็นจองล่วงหน้า 7 วัน)' },
  { at: '2026-11-20 10:05', who: 'admin', change: 'โทษ No-show −8 → −10 คะแนน' },
]
