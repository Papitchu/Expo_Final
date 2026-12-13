// Seat-session rules on the server: Break, resume and check-out for a checked-in booking, and
// the time-driven endings the status sweep applies. Mirrors client/src/hooks/useSeatSessionLogic.ts
// (SESSION_POLICY); the server is authoritative, the client only displays and counts down.
import { slotEnd, slotStart } from '../dates.js';
import { HttpError } from '../http.js';

export const SESSION_RULES = {
  /** Minutes after the slot starts a self check-in is still accepted; then the seat is released. */
  checkinWindowMin: 15,
  breakMin: 30,
  mealBreakMin: 45,
  /** [from, to) minutes of the day, Bangkok time. 11:30–13:30 and 17:00–19:00. */
  mealWindows: [[690, 810], [1020, 1140]],
};

const MIN = 60_000;

function bangkokMinuteOfDay(at) {
  return ((Math.floor(at / MIN) + 7 * 60) % 1440 + 1440) % 1440;
}

/** Break length for a Break started at `at` (ms): 45 minutes at meal times, otherwise 30. */
export function breakMinutesAt(at, rules = SESSION_RULES) {
  const m = bangkokMinuteOfDay(at);
  return rules.mealWindows.some(([from, to]) => m >= from && m < to) ? rules.mealBreakMin : rules.breakMin;
}

/** Self check-in closes this long after the slot starts. */
export function checkinClosesAt(date, slot, rules = SESSION_RULES) {
  return new Date(slotStart(date, slot).getTime() + rules.checkinWindowMin * MIN);
}

/**
 * Last moment an hour can still be booked. Self check-in hours close with their check-in window
 * (booking later would be a no-show at once); meeting rooms are checked in by staff and stay
 * bookable until the hour ends.
 */
export function bookableUntil(space, date, slot, rules = SESSION_RULES) {
  return space.category === 'meeting' ? slotEnd(date, slot) : checkinClosesAt(date, slot, rules);
}

async function lockRow(db, id) {
  const { rows } = await db.query(
    `SELECT id, status, to_char(booking_date, 'YYYY-MM-DD') AS date, slot, break_started_at, break_until,
            break_used, checked_out_at
     FROM bookings WHERE id = $1 FOR UPDATE`,
    [id],
  );
  if (!rows[0]) throw new HttpError(404, 'ไม่พบรายการจอง');
  return rows[0];
}

/** Start the one Break of a checked-in booking. The seat stays held until `break_until`. */
export async function startBreak(db, id, now = Date.now(), rules = SESSION_RULES) {
  const row = await lockRow(db, id);
  if (row.status !== 'checked_in') throw new HttpError(409, 'พักได้เมื่อเช็กอินแล้วเท่านั้น');
  if (row.break_used) throw new HttpError(409, 'ใช้สิทธิ์พักของรอบนี้แล้ว');
  const until = new Date(now + breakMinutesAt(now, rules) * MIN);
  await db.query(
    `UPDATE bookings SET break_started_at = $2, break_until = $3, break_used = true, updated_at = now() WHERE id = $1`,
    [id, new Date(now), until],
  );
  return { breakUntil: until };
}

/** Back from Break before it runs out (break_until is cleared; a Break is "open" while it is set). A late return has already been ended by the sweep. */
export async function resumeBreak(db, id) {
  const row = await lockRow(db, id);
  if (row.status !== 'checked_in' || !row.break_until) throw new HttpError(409, 'ไม่ได้อยู่ระหว่างพัก');
  await db.query(`UPDATE bookings SET break_until = NULL, updated_at = now() WHERE id = $1`, [id]);
}

/**
 * End a checked-in booking early (also from a Break). No penalty: it scores as a completed
 * booking, and the seat and the owner's slot are free for a new booking at once.
 */
export async function checkOut(db, id, now = Date.now()) {
  const row = await lockRow(db, id);
  if (row.status !== 'checked_in') throw new HttpError(409, 'เช็กเอาต์ได้เมื่อกำลังใช้งานอยู่เท่านั้น');
  if (now >= slotEnd(row.date, row.slot).getTime()) throw new HttpError(409, 'รอบนี้จบแล้ว');
  await db.query(
    `UPDATE bookings SET status = 'completed', checked_out_at = $2, break_until = NULL,
            end_reason = 'CHECKED_OUT', updated_at = now()
     WHERE id = $1`,
    [id, new Date(now)],
  );
}
