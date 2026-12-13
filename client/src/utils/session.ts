import { t } from '../i18n/index.js'
// Server booking ⇄ client seat session (hooks/useSeatSessionLogic.ts). The server owns every rule
// (src/services/session.js); the hook only counts down and raises warnings between refreshes.
import type { EndReason, SeatSession, SessionStatus } from '../hooks/useSeatSessionLogic.ts'
import type { ScanAction } from './camera.ts'
import { slotEndMs, slotStartMs } from './time.js'

export interface ServerBooking {
  id: string
  date: string
  slot: string
  status: string
  category?: string
  seatId?: string | null
  spaceId?: string
  checkinCode?: string | null
  checkedInAt?: string | null
  breakStartedAt?: string | null
  breakUntil?: string | null
  breakUsed?: boolean
  checkedOutAt?: string | null
  endReason?: string | null
}

const ms = (iso?: string | null): number | null => (iso ? new Date(iso).getTime() : null)

/** On Break while the server holds an open break deadline. */
export const isOnBreak = (b: ServerBooking): boolean => b.status === 'checked_in' && Boolean(b.breakUntil)

function statusOf(b: ServerBooking): SessionStatus | null {
  if (b.status === 'confirmed') return 'RESERVED'
  if (b.status === 'checked_in') return isOnBreak(b) ? 'ON_BREAK' : 'CHECKED_IN'
  if (b.status === 'completed') return 'COMPLETED'
  if (b.status === 'cancelled' || b.status === 'expired') return 'CANCELLED'
  return null // pending_group: no seat session until the group is confirmed
}

/** The session for one booking, or null while a meeting group is still gathering. */
export function toSeatSession(b: ServerBooking): SeatSession | null {
  const status = statusOf(b)
  if (!status) return null
  return {
    id: b.id,
    seatId: b.seatId ?? null,
    zoneId: b.spaceId ?? null,
    startAt: slotStartMs(b.date, b.slot),
    endAt: slotEndMs(b.date, b.slot),
    status,
    checkedInAt: ms(b.checkedInAt),
    breakStartedAt: status === 'ON_BREAK' ? ms(b.breakStartedAt) : null,
    breakEndsAt: status === 'ON_BREAK' ? ms(b.breakUntil) : null,
    endedAt: ms(b.checkedOutAt),
    endReason: (b.endReason as EndReason | null) ?? null,
  }
}

/** Changes whenever the server state the hook was seeded from changes, to re-seed it. */
export const sessionKey = (b: ServerBooking): string => `${b.id}:${b.status}:${b.breakUntil ?? ''}`

/** The scan actions that make sense for a booking right now. */
export function scanActionsFor(b: ServerBooking): ScanAction[] {
  if (b.status === 'confirmed') return ['CHECK_IN']
  if (b.status !== 'checked_in') return []
  if (isOnBreak(b)) return ['RESUME', 'CHECK_OUT']
  return b.breakUsed ? ['CHECK_OUT'] : ['BREAK', 'CHECK_OUT']
}

/**
 * A scanned value: a Seatsense link (?code= / ?seat= / ?space=) or plain text (a booking's
 * check-in code, a seat label such as A01, or a full seat id such as LIB-3-A01).
 */
export function parseSeatScan(raw: string): string {
  const text = String(raw || '').trim()
  try {
    const url = new URL(text)
    return url.searchParams.get('code') || url.searchParams.get('seat') || url.searchParams.get('space') || ''
  } catch {
    return /^[A-Za-z0-9_.-]{2,64}$/.test(text) ? text : ''
  }
}

/**
 * True when a scanned or typed value belongs to this booking: its QR code, the BK- id printed
 * under that QR, its seat, or (no seat) its space.
 */
export function scanMatches(code: string, b: ServerBooking, fullSeat?: string | null): boolean {
  const c = code.trim().toUpperCase()
  const candidates = [b.checkinCode, b.id, b.seatId, fullSeat, b.seatId ? null : b.spaceId]
  return candidates.some((v) => v && String(v).toUpperCase() === c)
}

export const END_REASON_TEXT: Record<string, { title: string; detail: string; penalty: boolean }> = {
  CHECKED_OUT: { get title() { return t('เช็กเอาต์แล้ว') }, get detail() { return t('คืนที่นั่งให้คนอื่นแล้ว ไม่มีการหักคะแนน · จองใหม่ได้ทันที') }, penalty: false },
  TIME_UP: { get title() { return t('ใช้งานครบเวลา') }, get detail() { return t('จองรอบถัดไปได้ทันที') }, penalty: false },
  ENDED_ON_BREAK: { get title() { return t('หมดเวลาระหว่างพัก') }, get detail() { return t('รอบจบระหว่างพัก ไม่มีการหักคะแนน') }, penalty: false },
  NO_SHOW: { get title() { return t('ไม่ได้เช็กอิน (No-show)') }, get detail() { return t('ระบบปล่อยที่นั่งคืนแล้ว') }, penalty: true },
  OVERTIME_BREAK: { get title() { return t('พักเกินเวลา') }, get detail() { return t('ระบบปล่อยที่นั่งคืนแล้ว') }, penalty: true },
}
