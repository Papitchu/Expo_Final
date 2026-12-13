// Booking policy constants and staff workspace helpers. Break and check-out live on the server
// (POST /api/bookings/:id/break|resume|checkout); seat states for the floor monitor come from
// GET /api/admin/floor. The credit score itself comes from the server (/api/bookings/credit).

import { fullSeatId } from '../utils/seats.js'

/* ---------------- Policy defaults (PRODUCT.md › Credit score) ---------------- */

/**
 * Defaults only, used until /api/auth/features answers. The live values are the admin's
 * settings (src/services/settings.js): read them with usePolicy() / currentPolicy() from
 * services/features.js, never from this object directly.
 */
export const POLICY = {
  checkinGraceMin: 15,
  breakMin: 30,
  breakPassMin: 45, // meal-time Break
  bookingWindowDays: 7,
  maxHoursPerDay: 0, // 0 = no daily cap
  examMode: false,
  defaultGroupMin: 3,
  groupWindowMin: 15, // INVITE_TTL_MINUTES: a meeting-room group's time to fill after the hour starts
  // The only events the server scores (src/services/credit.js).
  points: { noShow: -10, lateCancel: -3, completed: +2, overtimeBreak: -5 },
  thresholds: { limited: 70, suspended: 40 },
  lateCancelMin: 30,
  suspendDays: 7,
  resetScore: 50,
}

/* ---------------- Credit score ---------------- */

export const TIER_TEXT = {
  normal: { label: 'ปกติ', detail: 'จองได้ตามปกติ' },
  limited: { label: 'จำกัด', detail: 'จองได้วันละ 1 ครั้ง' },
  suspended: { label: 'ระงับ', detail: 'งดจองชั่วคราว แล้วรีเซ็ตคะแนน' },
}

/* ---------------- Staff workspace ---------------- */

export const SEAT_STATES = {
  available: { label: 'ว่าง' },
  reserved: { label: 'จองแล้ว · รอเช็กอิน' },
  occupied: { label: 'ใช้งานอยู่' },
  break: { label: 'พัก (Break Pass)' },
  alert: { label: 'เกินเวลา / ยึดที่' },
}

/**
 * Patrol queue: only seats already past a policy limit. `floor` is the `seats` list from
 * GET /api/admin/floor/:spaceId (server-derived states, src/services/floor.js).
 * `released`: the system already freed the seat and it waits for a staff check.
 */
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
      limitMin: s.limitMin,
      released: Boolean(s.released),
      bookingId: s.bookingId,
    }))
    .sort((a, b) => b.minutes - a.minutes)
}

export const ALERT_TEXT = {
  noshow: (m, limit = POLICY.checkinGraceMin) => `ไม่เช็กอิน ${m} นาที (เกินช่วงผ่อนผัน ${limit} นาที)`,
  break: (m, limit) => `พัก ${m} นาที (เกินสิทธิ์${limit ? ` ${limit} นาที` : ''})`,
}
