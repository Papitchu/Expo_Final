// Booking policy constants and staff workspace helpers. Break and check-out live on the server
// (POST /api/bookings/:id/break|resume|checkout); seat states for the floor monitor come from
// GET /api/admin/floor. The credit score itself comes from the server (/api/bookings/credit).

import { fullSeatId } from '../utils/seats.js'

/* ---------------- Policy defaults (PRODUCT.md › Credit score) ---------------- */

export const POLICY = {
  checkinGraceMin: 15,
  breakPassMin: 45, // meal-time Break; 30 minutes otherwise (src/services/session.js)
  // Mirrors src/services/credit.js (CREDIT_POLICY): the only events the server scores.
  points: { noShow: -10, lateCancel: -3, completed: +2, overtimeBreak: -5 },
  thresholds: { limited: 70, suspended: 40 },
  lateCancelMin: 30,
}

/* ---------------- Credit score ---------------- */

export const TIER_TEXT = {
  normal: { label: 'ปกติ', detail: 'จองได้ตามปกติ' },
  limited: { label: 'จำกัด', detail: 'จองได้วันละ 1 ครั้ง' },
  suspended: { label: 'ระงับ', detail: 'งดจอง 7 วัน แล้วรีเซ็ตเป็น 50' },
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

// Policy change history is not recorded on the server yet: this list is an example.
export const SAMPLE_AUDIT = [
  { at: '2026-12-01 09:12', who: 'staff01', change: 'Break Pass 30 → 45 นาที' },
  { at: '2026-11-28 16:40', who: 'admin', change: 'ปิดโหมดช่วงสอบ (กลับเป็นจองล่วงหน้า 7 วัน)' },
  { at: '2026-11-20 10:05', who: 'admin', change: 'โทษ No-show −8 → −10 คะแนน' },
]
