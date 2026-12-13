// Staff floor monitor: the live state of every seat and walk-in zone of a space for the current
// Bangkok hour, derived from `bookings`. The derivation (`seatState`, `buildFloor`) is pure so it
// can be tested without a database; `loadFloor` reads the rows and runs the status sweep first.
//
// States (client/src/services/policy.js › SEAT_STATES):
//   available  no booking holds the seat this hour
//   reserved   confirmed, not checked in yet, still inside the check-in window
//   occupied   checked in, no open Break
//   break      checked in, on a Break that has not run out (break_until in the future)
//   alert      needs a staff visit:
//                noshow  confirmed but the check-in window has passed (not swept yet), or the
//                        sweep released it as NO_SHOW this hour and staff have not cleared it
//                break   on a Break past break_until (not swept yet), or the sweep released it as
//                        OVERTIME_BREAK within the last hour and staff have not cleared it
//                        (the person's belongings are probably still on the seat)
import { currentSlot, slotStart, todayBangkok } from '../dates.js';
import { HttpError } from '../http.js';
import { findSpace, sweepStatuses } from './data.js';
import { loadPolicy } from './settings.js';
import { SESSION_RULES } from './session.js';

const MIN = 60_000;
/** How long a seat released for a Break overrun stays in the Patrol queue unless cleared. */
export const RELEASED_ALERT_MIN = 60;

const minutesBetween = (from, to) => Math.max(0, Math.floor((to - from) / MIN));
const time = (value) => (value == null ? null : new Date(value).getTime());

/**
 * State of one booking at `now` (ms), or null when it no longer affects the floor.
 * `b`: { date, slot, status, checkedInAt, breakStartedAt, breakUntil, endReason, clearedAt }.
 * Returns { state, kind, minutes, limitMin, released } — `minutes` is time in that state,
 * `limitMin` the limit that was passed (alerts only), `released` true when the sweep already freed it.
 */
export function seatState(b, now, rules = SESSION_RULES) {
  const start = slotStart(b.date, b.slot).getTime();
  const breakStarted = time(b.breakStartedAt);
  const breakUntil = time(b.breakUntil);
  const breakLimit = breakStarted != null && breakUntil != null ? minutesBetween(breakStarted, breakUntil) : null;

  if (b.status === 'confirmed') {
    const minutes = minutesBetween(start, now);
    if (now >= start + rules.checkinWindowMin * MIN) {
      return { state: 'alert', kind: 'noshow', minutes, limitMin: rules.checkinWindowMin, released: false };
    }
    return { state: 'reserved', kind: null, minutes, limitMin: null, released: false };
  }
  if (b.status === 'checked_in') {
    if (breakUntil != null) {
      const minutes = minutesBetween(breakStarted ?? breakUntil, now);
      if (now >= breakUntil) return { state: 'alert', kind: 'break', minutes, limitMin: breakLimit, released: false };
      return { state: 'break', kind: null, minutes, limitMin: null, released: false };
    }
    return { state: 'occupied', kind: null, minutes: minutesBetween(time(b.checkedInAt) ?? start, now), limitMin: null, released: false };
  }
  if (b.status === 'completed' && !b.clearedAt) {
    if (b.endReason === 'OVERTIME_BREAK' && breakUntil != null && now - breakUntil < RELEASED_ALERT_MIN * MIN) {
      return { state: 'alert', kind: 'break', minutes: minutesBetween(breakStarted ?? breakUntil, now), limitMin: breakLimit, released: true };
    }
    if (b.endReason === 'NO_SHOW' && now < start + 60 * MIN) {
      return { state: 'alert', kind: 'noshow', minutes: minutesBetween(start, now), limitMin: rules.checkinWindowMin, released: true };
    }
  }
  return null;
}

// When several bookings touch one seat, the one staff must act on first wins: someone sitting
// there beats a live alert, a live alert beats a reservation. A seat the sweep already released
// ranks below any live booking: once someone else holds the seat, that booking is what counts.
const RANK = { occupied: 4, break: 4, alert: 3, reserved: 2, available: 0 };
const rank = (s) => (s.released ? 1 : RANK[s.state]);

const AVAILABLE = { state: 'available', kind: null, minutes: 0, limitMin: null, released: false };

/**
 * The floor of one space at `now`.
 *   seats:    [{ label, zoneId }] numbered seats, in display order
 *   walkIn:   [{ id, name, capacity }] walk-in zones (id 'all' = the whole space)
 *   bookings: rows for this space touching the current hour, with seatLabel / zoneId
 * Returns { seats: [{ label, index, zoneId, state, kind, minutes, limitMin, released, bookingId }],
 *           walkIn: [{ id, name, capacity, counts: { available, reserved, occupied, break, alert } }] }.
 */
export function buildFloor({ seats, walkIn = [], bookings, now }, rules = SESSION_RULES) {
  const bySeat = new Map();
  const zoneCounts = new Map(walkIn.map((z) => [String(z.id), { reserved: 0, occupied: 0, break: 0, alert: 0 }]));

  for (const b of bookings) {
    const s = seatState(b, now, rules);
    if (!s) continue;
    if (b.seatLabel) {
      const prev = bySeat.get(b.seatLabel);
      if (!prev || rank(s) > rank(prev) || (rank(s) === rank(prev) && s.minutes > prev.minutes)) {
        bySeat.set(b.seatLabel, { ...s, bookingId: b.id });
      }
      continue;
    }
    // Walk-in: a released booking no longer holds a place and has no seat to check.
    const counts = zoneCounts.get(String(b.zoneId ?? 'all'));
    if (counts && !s.released) counts[s.state] += 1;
  }

  return {
    seats: seats.map((seat, index) => ({
      label: seat.label,
      index,
      zoneId: seat.zoneId ?? null,
      ...(bySeat.get(seat.label) ?? AVAILABLE),
      bookingId: bySeat.get(seat.label)?.bookingId ?? null,
    })),
    walkIn: walkIn.map((z) => {
      const c = zoneCounts.get(String(z.id));
      const held = c.reserved + c.occupied + c.break + c.alert;
      return { id: z.id, name: z.name, capacity: z.capacity, counts: { available: Math.max(0, z.capacity - held), ...c } };
    }),
  };
}

/** Numbered seats and walk-in zones of a space, as findSpace returns it. */
export function floorLayout(space) {
  const seats = [];
  const zoneOf = new Map();
  for (const z of space.zones ?? []) for (const label of z.seats ?? []) zoneOf.set(label, z.id);
  for (const label of space.seats ?? []) seats.push({ label, zoneId: zoneOf.get(label) ?? null });
  let walkIn = (space.walkInZones ?? []).map((z) => ({ id: z.id, name: z.name, capacity: z.capacity }));
  if (space.seatingMode === 'FREE_SEATING' && !walkIn.length) {
    walkIn = [{ id: 'all', name: 'ทั้งพื้นที่ (Walk-in)', capacity: space.capacity }];
  }
  return { seats, walkIn };
}

/** GET /api/admin/floor/:spaceId — sweep, then derive the floor for the current hour. */
export async function loadFloor(db, spaceId, now = new Date(), { sweep = true } = {}) {
  if (sweep) await sweepStatuses(db, { at: now });
  const space = await findSpace(db, spaceId);
  if (!space || space.category === 'meeting') throw new HttpError(404, 'ไม่พบพื้นที่');
  const date = todayBangkok(now);
  const slot = currentSlot(now);
  const { rows } = await db.query(
    `SELECT b.id, to_char(b.booking_date, 'YYYY-MM-DD') AS date, b.slot, b.status, b.end_reason AS "endReason",
            b.checked_in_at AS "checkedInAt", b.break_started_at AS "breakStartedAt", b.break_until AS "breakUntil",
            b.cleared_at AS "clearedAt", st.label AS "seatLabel", b.zone_id AS "zoneId"
     FROM bookings b LEFT JOIN seats st ON st.id = b.seat_id
     WHERE b.space_id = $1 AND (
       (b.booking_date = $2::date AND b.slot = $3 AND b.status IN ('confirmed', 'checked_in', 'completed'))
       OR (b.status = 'completed' AND b.end_reason = 'OVERTIME_BREAK' AND b.cleared_at IS NULL
           AND b.break_until > $4::timestamptz - make_interval(mins => $5::int)))`,
    [space.id, date, slot, now, RELEASED_ALERT_MIN],
  );
  const { seats, walkIn } = floorLayout(space);
  const { session } = await loadPolicy(db);
  return { spaceId: space.id, date, slot, at: now, ...buildFloor({ seats, walkIn, bookings: rows, now: now.getTime() }, session) };
}

/** GET /api/admin/floor — every seat-level space (not meeting rooms), one sweep for all. */
export async function loadFloors(db, now = new Date()) {
  await sweepStatuses(db, { at: now });
  const { rows } = await db.query(
    `SELECT id FROM spaces WHERE archived_at IS NULL AND category <> 'meeting' ORDER BY id`,
  );
  const floors = [];
  for (const { id } of rows) floors.push(await loadFloor(db, id, now, { sweep: false }));
  return { at: now, floors };
}

/**
 * Staff checked a seat the system released (Break overrun / no-show) and it is clear:
 * it leaves the Patrol queue. `cleared = false` undoes it. Live bookings cannot be cleared:
 * the sweep releases them, never staff.
 */
export async function setCleared(db, bookingId, userId, cleared = true, now = new Date()) {
  await sweepStatuses(db, { at: now });
  const { rows } = await db.query(
    `UPDATE bookings SET cleared_at = CASE WHEN $3 THEN now() END, cleared_by = CASE WHEN $3 THEN $2::int END
     WHERE id = $1 AND status = 'completed' AND end_reason IN ('NO_SHOW', 'OVERTIME_BREAK')
     RETURNING id`,
    [bookingId, userId, cleared],
  );
  if (!rows[0]) throw new HttpError(409, 'ที่นั่งนี้ยังมีผู้จองอยู่ หรือไม่ได้ถูกปล่อยโดยระบบ');
  return { id: rows[0].id, cleared };
}
