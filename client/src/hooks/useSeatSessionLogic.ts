// Seat-session lifecycle: check-in window, breaks, check-out, overstay and unattended seats.
//
// There are no cooldowns or account lockouts. Every rule breach frees the seat (or the free-seating
// capacity) at once and is reported through onViolation(code, payload); the caller turns that
// into a credit-score penalty (src/services/credit.js). A normal check-out has no penalty and the
// person may book and enter again straight away.
//
// The rules are pure functions (transition, monitorOf, aggregateCapacity) so they can be unit
// tested without React (tests/seat-session.test.js) and reused by a server job later.
// All times are epoch milliseconds; clock-of-day rules use Bangkok time (UTC+7, no DST).

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { t } from '../i18n/index.js'

/* ------------------------------------------------------------------ types */

export type SessionStatus = 'RESERVED' | 'CHECKED_IN' | 'ON_BREAK' | 'COMPLETED' | 'CANCELLED'

/** What a seat (or a free-seating place) shows on the live monitor. */
export type MonitorState = 'AVAILABLE' | 'RESERVED' | 'OCCUPIED' | 'ON_BREAK' | 'WARNING'

export type ViolationCode = 'NO_SHOW' | 'OVERTIME_BREAK' | 'OVERSTAY' | 'ABANDONED_SEAT'

/** Why a session ended. Only the violation reasons carry a credit penalty. */
export type EndReason = 'CHECKED_OUT' | 'CANCELLED' | 'ENDED_ON_BREAK' | ViolationCode

export interface SeatSession {
  id: string
  /** Fixed seat label (A01); null for free seating, which counts against the zone's capacity. */
  seatId: string | null
  zoneId?: string | number | null
  startAt: number
  endAt: number
  status: SessionStatus
  checkedInAt?: number | null
  breakStartedAt?: number | null
  breakEndsAt?: number | null
  /** Set by the presence sensor while the person is away without a Break. */
  awaySince?: number | null
  endedAt?: number | null
  endReason?: EndReason | null
  /** Warnings already raised, so each fires once. */
  warned?: { overstay?: boolean; away?: boolean }
}

export interface SessionPolicy {
  /** Minutes after the start time during which the QR check-in is accepted. */
  checkinWindowMin: number
  /** Minutes before the start time a check-in is already accepted (matches the server's CHECKIN_EARLY_MINUTES). */
  checkinEarlyMin: number
  breakMin: number
  mealBreakMin: number
  /** [from, to) in Bangkok clock time, 'HH:MM'. */
  mealWindows: ReadonlyArray<readonly [string, string]>
  overstayWarningMin: number
  awayWarningMin: number
  awayReleaseMin: number
}

export const SESSION_POLICY: SessionPolicy = {
  checkinWindowMin: 15,
  checkinEarlyMin: 10,
  breakMin: 30,
  mealBreakMin: 45,
  mealWindows: [['11:30', '13:30'], ['17:00', '19:00']],
  overstayWarningMin: 10,
  awayWarningMin: 15,
  awayReleaseMin: 20,
}

export type SessionAction =
  | { type: 'CHECK_IN' }
  | { type: 'START_BREAK' }
  | { type: 'RESUME' }
  | { type: 'CHECK_OUT' }
  | { type: 'CANCEL' }
  | { type: 'PRESENCE'; present: boolean }
  | { type: 'TICK' }

export interface ViolationPayload {
  sessionId: string
  seatId: string | null
  zoneId?: string | number | null
  at: number
  /** Minutes past the deadline that was missed (0 when caught on time). */
  lateByMin: number
  detail: string
}

export type SessionEffect =
  | { type: 'VIOLATION'; code: ViolationCode; payload: ViolationPayload }
  | { type: 'RELEASE'; seatId: string | null; zoneId?: string | number | null; reason: EndReason }
  | { type: 'WARNING'; kind: 'OVERSTAY_SOON' | 'AWAY'; minutesLeft: number }

export interface TransitionResult {
  session: SeatSession
  effects: SessionEffect[]
  /** Set when an action was refused; the session is unchanged. */
  error?: string
}

/* ------------------------------------------------------------------ helpers */

const MIN = 60_000
const BANGKOK_OFFSET_MIN = 7 * 60

const toMinutes = (hhmm: string): number => {
  const [h, m] = hhmm.split(':').map(Number)
  return h * 60 + m
}

/** Minutes since midnight, Bangkok time. */
export function bangkokMinuteOfDay(at: number): number {
  const utcMinutes = Math.floor(at / MIN)
  return (((utcMinutes + BANGKOK_OFFSET_MIN) % 1440) + 1440) % 1440
}

export function isMealTime(at: number, policy: SessionPolicy = SESSION_POLICY): boolean {
  const m = bangkokMinuteOfDay(at)
  return policy.mealWindows.some(([from, to]) => m >= toMinutes(from) && m < toMinutes(to))
}

/** Break length for a break started at `at`: 45 minutes in meal windows, otherwise 30. */
export function breakLengthMin(at: number, policy: SessionPolicy = SESSION_POLICY): number {
  return isMealTime(at, policy) ? policy.mealBreakMin : policy.breakMin
}

export const checkinDeadline = (s: SeatSession, policy: SessionPolicy = SESSION_POLICY): number =>
  s.startAt + policy.checkinWindowMin * MIN

const isLive = (s: SeatSession): boolean => s.status === 'CHECKED_IN' || s.status === 'ON_BREAK'

function end(s: SeatSession, at: number, reason: EndReason): TransitionResult {
  const status: SessionStatus = reason === 'CANCELLED' || reason === 'NO_SHOW' ? 'CANCELLED' : 'COMPLETED'
  const session: SeatSession = { ...s, status, endedAt: at, endReason: reason, breakEndsAt: null, awaySince: null }
  return { session, effects: [{ type: 'RELEASE', seatId: s.seatId, zoneId: s.zoneId, reason }] }
}

function violate(s: SeatSession, at: number, code: ViolationCode, deadline: number, detail: string): TransitionResult {
  const result = end(s, at, code)
  const payload: ViolationPayload = {
    sessionId: s.id,
    seatId: s.seatId,
    zoneId: s.zoneId,
    at,
    lateByMin: Math.max(0, Math.round((at - deadline) / MIN)),
    detail,
  }
  return { ...result, effects: [...result.effects, { type: 'VIOLATION', code, payload }] }
}

const refuse = (s: SeatSession, error: string): TransitionResult => ({ session: s, effects: [], error })

/* ------------------------------------------------------------------ rules */

/**
 * Applies one action at time `now`. Deadlines are checked first, so an action that arrives after
 * a deadline (e.g. a check-in scan at minute 16) is refused because the session already ended.
 */
export function transition(
  s: SeatSession,
  action: SessionAction,
  now: number,
  policy: SessionPolicy = SESSION_POLICY,
): TransitionResult {
  const expired = enforceDeadlines(s, now, policy)
  if (expired.session !== s) {
    return action.type === 'TICK' ? expired : { ...expired, error: t('รายการนี้สิ้นสุดแล้ว') }
  }

  switch (action.type) {
    case 'TICK':
      return expired

    case 'CHECK_IN': {
      if (s.status !== 'RESERVED') return refuse(s, t('เช็กอินได้เฉพาะรายการที่รอเช็กอิน'))
      if (now < s.startAt - policy.checkinEarlyMin * MIN) {
        return refuse(s, t`เช็กอินได้ก่อนเวลาเริ่มไม่เกิน ${policy.checkinEarlyMin} นาที`)
      }
      return { session: { ...s, status: 'CHECKED_IN', checkedInAt: now, awaySince: null }, effects: [] }
    }

    case 'START_BREAK': {
      if (s.status !== 'CHECKED_IN') return refuse(s, t('พักได้เมื่อเช็กอินแล้วเท่านั้น'))
      const length = breakLengthMin(now, policy)
      return {
        session: { ...s, status: 'ON_BREAK', breakStartedAt: now, breakEndsAt: now + length * MIN, awaySince: null },
        effects: [],
      }
    }

    case 'RESUME': {
      if (s.status !== 'ON_BREAK') return refuse(s, t('ไม่ได้อยู่ระหว่างพัก'))
      return { session: { ...s, status: 'CHECKED_IN', breakStartedAt: null, breakEndsAt: null }, effects: [] }
    }

    case 'CHECK_OUT': {
      if (!isLive(s)) return refuse(s, t('เช็กเอาต์ได้เมื่อกำลังใช้งานอยู่เท่านั้น'))
      // Before the end time: no penalty, seat freed now, re-booking allowed immediately.
      return end(s, now, 'CHECKED_OUT')
    }

    case 'CANCEL': {
      if (s.status !== 'RESERVED') return refuse(s, t('ยกเลิกได้เฉพาะรายการที่ยังไม่เช็กอิน'))
      return end(s, now, 'CANCELLED')
    }

    case 'PRESENCE': {
      if (s.status !== 'CHECKED_IN') return { session: s, effects: [] } // sensor ignored on break / before check-in
      if (action.present) return { session: { ...s, awaySince: null, warned: { ...s.warned, away: false } }, effects: [] }
      return s.awaySince ? { session: s, effects: [] } : { session: { ...s, awaySince: now }, effects: [] }
    }
  }
}

/** Time-driven rules: no-show, break overrun, overstay, unattended seat, plus one-off warnings. */
function enforceDeadlines(s: SeatSession, now: number, policy: SessionPolicy): TransitionResult {
  if (s.status === 'RESERVED') {
    const deadline = checkinDeadline(s, policy)
    if (now >= deadline) return violate(s, now, 'NO_SHOW', deadline, t`ไม่ได้สแกนเช็กอินภายใน ${policy.checkinWindowMin} นาที`)
    return { session: s, effects: [] }
  }

  if (s.status === 'ON_BREAK') {
    const breakEnds = s.breakEndsAt ?? now
    // Whichever comes first: the break running out, or the booking ending while still on break.
    if (s.endAt <= breakEnds && now >= s.endAt) return end(s, now, 'ENDED_ON_BREAK')
    if (now >= breakEnds) return violate(s, now, 'OVERTIME_BREAK', breakEnds, t('พักเกินเวลาโดยไม่กลับมาสแกน'))
    return { session: s, effects: [] }
  }

  if (s.status === 'CHECKED_IN') {
    if (now >= s.endAt) return violate(s, now, 'OVERSTAY', s.endAt, t('ไม่ได้เช็กเอาต์เมื่อหมดเวลา'))
    if (s.awaySince) {
      const away = now - s.awaySince
      if (away >= policy.awayReleaseMin * MIN) {
        return violate(s, now, 'ABANDONED_SEAT', s.awaySince + policy.awayReleaseMin * MIN, t`ไม่อยู่ที่นั่งเกิน ${policy.awayReleaseMin} นาทีโดยไม่กดพัก`)
      }
      if (away >= policy.awayWarningMin * MIN && !s.warned?.away) {
        const minutesLeft = Math.ceil((s.awaySince + policy.awayReleaseMin * MIN - now) / MIN)
        return { session: { ...s, warned: { ...s.warned, away: true } }, effects: [{ type: 'WARNING', kind: 'AWAY', minutesLeft }] }
      }
    }
    if (now >= s.endAt - policy.overstayWarningMin * MIN && !s.warned?.overstay) {
      const minutesLeft = Math.ceil((s.endAt - now) / MIN)
      return { session: { ...s, warned: { ...s.warned, overstay: true } }, effects: [{ type: 'WARNING', kind: 'OVERSTAY_SOON', minutesLeft }] }
    }
  }
  return { session: s, effects: [] }
}

/* ------------------------------------------------------------------ monitor */

export interface MonitorView {
  state: MonitorState
  label: string
  /** Milliseconds left on whatever the state is counting down (check-in, booking, break, release). */
  remainingMs: number | null
  /** True in the last minutes before the booking ends (overstay warning). */
  endingSoon: boolean
}

export const MONITOR_STATES: Record<MonitorState, { label: string; hint: string }> = {
  AVAILABLE: { get label() { return t('ว่าง') }, get hint() { return t('จองหรือเข้าใช้ได้ทันที') } },
  RESERVED: { get label() { return t('จองแล้ว · รอเช็กอิน') }, get hint() { return t('ต้องสแกนเช็กอินก่อนนับถอยหลังหมด') } },
  OCCUPIED: { get label() { return t('ใช้งานอยู่') }, get hint() { return t('แสดงเวลาที่เหลือของผู้ใช้') } },
  ON_BREAK: { get label() { return t('พักชั่วคราว') }, get hint() { return t('นับถอยหลังเวลาพัก') } },
  WARNING: { get label() { return t('ไม่อยู่ที่นั่ง') }, get hint() { return t('ไม่อยู่เกิน 15 นาทีโดยไม่กดพัก · ครบ 20 นาทีจะปล่อยที่นั่งและหักเครดิต') } },
}

/** The monitor state for one seat. `null` (no session) or an ended session is AVAILABLE. */
export function monitorOf(s: SeatSession | null, now: number, policy: SessionPolicy = SESSION_POLICY): MonitorView {
  const view = (state: MonitorState, remainingMs: number | null, endingSoon = false): MonitorView => ({
    state,
    label: MONITOR_STATES[state].label,
    remainingMs: remainingMs == null ? null : Math.max(0, remainingMs),
    endingSoon,
  })
  if (!s || s.status === 'COMPLETED' || s.status === 'CANCELLED') return view('AVAILABLE', null)
  if (s.status === 'RESERVED') return view('RESERVED', checkinDeadline(s, policy) - now)
  if (s.status === 'ON_BREAK') return view('ON_BREAK', (s.breakEndsAt ?? now) - now)
  const endingSoon = s.endAt - now <= policy.overstayWarningMin * MIN
  if (s.awaySince && now - s.awaySince >= policy.awayWarningMin * MIN) {
    return view('WARNING', s.awaySince + policy.awayReleaseMin * MIN - now, endingSoon)
  }
  return view('OCCUPIED', s.endAt - now, endingSoon)
}

export interface CapacitySummary {
  capacity: number
  counts: Record<MonitorState, number>
  /** Places held by someone (reserved, occupied, on break or flagged). */
  inUse: number
  available: number
  /** e.g. "42/100 ที่นั่ง" — what free-seating monitors show instead of a seat grid. */
  label: string
}

/** Aggregate for free-seating zones: how many of `capacity` places are taken right now. */
export function aggregateCapacity(
  sessions: ReadonlyArray<SeatSession>,
  capacity: number,
  now: number,
  policy: SessionPolicy = SESSION_POLICY,
): CapacitySummary {
  const counts: Record<MonitorState, number> = { AVAILABLE: 0, RESERVED: 0, OCCUPIED: 0, ON_BREAK: 0, WARNING: 0 }
  for (const s of sessions) counts[monitorOf(s, now, policy).state] += 1
  const inUse = Math.min(capacity, counts.RESERVED + counts.OCCUPIED + counts.ON_BREAK + counts.WARNING)
  const available = Math.max(0, capacity - inUse)
  counts.AVAILABLE = available
  return { capacity, counts, inUse, available, label: t`${inUse}/${capacity} ที่นั่ง` }
}

/* ------------------------------------------------------------------ hook */

export interface UseSeatSessionOptions {
  session: SeatSession | null
  /** Credit-score penalty hook. Called once per violation, after the seat is already freed. */
  onViolation: (code: ViolationCode, payload: ViolationPayload) => void
  /** Seat / capacity freed: update the floor map or monitor immediately. */
  onRelease?: (effect: Extract<SessionEffect, { type: 'RELEASE' }>) => void
  onWarning?: (effect: Extract<SessionEffect, { type: 'WARNING' }>) => void
  onChange?: (session: SeatSession) => void
  policy?: SessionPolicy
  /** How often deadlines are checked. Default 1 s. */
  tickMs?: number
  /** Clock override for tests and demos. */
  now?: () => number
}

export interface SeatSessionApi {
  session: SeatSession | null
  monitor: MonitorView
  /** Last refused action, in Thai, cleared by the next successful one. */
  error: string | null
  checkIn: () => boolean
  startBreak: () => boolean
  resume: () => boolean
  checkOut: () => boolean
  cancel: () => boolean
  /** Presence sensor input: false when the seat is detected empty. */
  reportPresence: (present: boolean) => void
  /** Start a new booking right away; there is never a cooldown. */
  rebook: (next: SeatSession) => void
  canRebook: boolean
}

export function useSeatSessionLogic({
  session: initial,
  onViolation,
  onRelease,
  onWarning,
  onChange,
  policy = SESSION_POLICY,
  tickMs = 1000,
  now: clock = Date.now,
}: UseSeatSessionOptions): SeatSessionApi {
  const [session, setSession] = useState<SeatSession | null>(initial)
  const [error, setError] = useState<string | null>(null)
  const [nowMs, setNowMs] = useState(() => clock())
  // The ref is the source of truth so rapid actions and ticks never act on a stale session.
  const ref = useRef<SeatSession | null>(initial)
  const callbacks = useRef({ onViolation, onRelease, onWarning, onChange, clock, policy })
  useLayoutEffect(() => {
    callbacks.current = { onViolation, onRelease, onWarning, onChange, clock, policy }
  })

  // A new session id from the parent replaces the tracked one (e.g. after re-booking elsewhere).
  useEffect(() => {
    if (initial?.id !== ref.current?.id) {
      ref.current = initial
      setSession(initial)
    }
  }, [initial])

  const apply = useCallback((action: SessionAction): boolean => {
    const current = ref.current
    if (!current) return false
    const cb = callbacks.current
    const at = cb.clock()
    const result = transition(current, action, at, cb.policy)
    setNowMs(at)
    if (result.session !== current) {
      ref.current = result.session
      setSession(result.session)
      cb.onChange?.(result.session)
    }
    // Side effects run outside React's state updater, so StrictMode never doubles a penalty.
    for (const effect of result.effects) {
      if (effect.type === 'RELEASE') cb.onRelease?.(effect)
      else if (effect.type === 'WARNING') cb.onWarning?.(effect)
      else cb.onViolation(effect.code, effect.payload)
    }
    if (action.type !== 'TICK') setError(result.error ?? null)
    return !result.error
  }, [])

  useEffect(() => {
    const id = window.setInterval(() => apply({ type: 'TICK' }), tickMs)
    return () => window.clearInterval(id)
  }, [apply, tickMs])

  return {
    session,
    monitor: monitorOf(session, nowMs, policy),
    error,
    checkIn: () => apply({ type: 'CHECK_IN' }),
    startBreak: () => apply({ type: 'START_BREAK' }),
    resume: () => apply({ type: 'RESUME' }),
    checkOut: () => apply({ type: 'CHECK_OUT' }),
    cancel: () => apply({ type: 'CANCEL' }),
    reportPresence: (present: boolean) => void apply({ type: 'PRESENCE', present }),
    rebook: (next: SeatSession) => {
      ref.current = next
      setSession(next)
      setError(null)
      callbacks.current.onChange?.(next)
    },
    canRebook: true,
  }
}
