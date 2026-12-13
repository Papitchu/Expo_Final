// SQL for spaces and bookings. Every function takes `db`: the pool or a transaction client.
import { addDays, currentSlot, slotEnd, todayBangkok } from '../dates.js';
import { defaultSchedule, hoursOn, normalizeWeek, slotsFor } from '../../shared/hours.js';
import { imageUrl } from './images.js';
import { describeRules } from './rules.js';
import { bookableUntil } from './session.js';
import { SETTING_DEFAULTS, loadPolicy } from './settings.js';
import { seatingModeOf, usesSeats, zoneModeOf } from '../../shared/seatingModes.js';

/** Statuses that hold a seat/room for their slot. */
export const BLOCKING = ['pending_group', 'confirmed', 'checked_in'];

const START_AT = `((b.booking_date + b.slot::time) AT TIME ZONE 'Asia/Bangkok')`;
const END_AT = `((b.booking_date + b.slot::time + interval '1 hour') AT TIME ZONE 'Asia/Bangkok')`;
const SELF_CHECKIN = `(SELECT category FROM spaces WHERE id = b.space_id) <> 'meeting'`;
// A meeting room with no minimum of its own follows the admin's default (app_settings.default_group_min).
// The default never asks for more people than the room holds.
const GROUP_MIN = (alias) => `CASE WHEN ${alias}.category = 'meeting' THEN COALESCE(${alias}.min_group_size, LEAST(${alias}.capacity,
  COALESCE((SELECT (value #>> '{}')::int FROM app_settings WHERE key = 'default_group_min'), ${SETTING_DEFAULTS.default_group_min}))) END`;

/**
 * Advance time-based statuses (no cron needed). Cheap enough to run before each API request.
 * The check-in window is the admin's setting (settings.js › checkin_window_min) unless given;
 * `end_reason` records why a booking ended.
 *   1. Unfilled meeting groups expire.
 *   2. Back-to-back hours: the next hour of the same seat is checked in automatically while the
 *      previous hour was in use (not checked out, not on Break), so a 3-hour booking scans once.
 *   3. No-show: a self check-in booking not checked in 15 minutes after it starts is released.
 *   4. A Break that runs out before the hour ends releases the seat (credit penalty).
 *   5. Finished hours complete.
 */
export async function sweepStatuses(db, { at = new Date(), checkinWindowMin } = {}) {
  checkinWindowMin ??= (await loadPolicy(db)).session.checkinWindowMin;
  await db.query(
    `UPDATE bookings SET status = 'expired', invite_token = NULL, updated_at = now()
     WHERE status = 'pending_group' AND invite_expires_at < $1`,
    [at],
  );
  await db.query(
    `UPDATE bookings b SET status = 'checked_in', checked_in_at = $1, checked_in_count = 1, updated_at = now()
     WHERE b.status = 'confirmed' AND ${START_AT} <= $1 AND ${END_AT} > $1 AND ${SELF_CHECKIN}
       AND EXISTS (
         SELECT 1 FROM bookings p
         WHERE p.owner_id = b.owner_id AND p.space_id = b.space_id AND p.seat_id IS NOT DISTINCT FROM b.seat_id
           AND p.zone_id IS NOT DISTINCT FROM b.zone_id
           AND p.booking_date = b.booking_date AND p.slot::time + interval '1 hour' = b.slot::time
           AND p.checked_in_at IS NOT NULL AND p.checked_out_at IS NULL AND p.break_until IS NULL
           AND (p.status = 'checked_in' OR (p.status = 'completed' AND p.end_reason = 'TIME_UP')))`,
    [at],
  );
  await db.query(
    `UPDATE bookings b SET status = 'completed', end_reason = 'NO_SHOW', updated_at = now()
     WHERE b.status = 'confirmed' AND ${SELF_CHECKIN}
       AND ${START_AT} + make_interval(mins => $2::int) <= $1`,
    [at, checkinWindowMin],
  );
  await db.query(
    `UPDATE bookings b SET status = 'completed', end_reason = 'OVERTIME_BREAK', updated_at = now()
     WHERE b.status = 'checked_in' AND b.break_until IS NOT NULL AND b.break_until <= $1 AND b.break_until < ${END_AT}`,
    [at],
  );
  await db.query(
    `UPDATE bookings b SET status = 'completed', updated_at = now(),
            end_reason = COALESCE(b.end_reason, CASE
              WHEN b.status = 'confirmed' THEN 'NO_SHOW'
              WHEN b.break_until IS NOT NULL THEN 'ENDED_ON_BREAK'
              ELSE 'TIME_UP' END)
     WHERE b.status IN ('confirmed', 'checked_in') AND ${END_AT} < $1`,
    [at],
  );
}

// ---------- opening hours ----------

/**
 * Opening hours per building: Map buildingId → { weekly, overrides, maintenance } (the shape
 * shared/hours.js reads). Date exceptions are limited to `from`…`to` (inclusive).
 */
export async function loadSchedules(db, { buildingId = null, from, to } = {}) {
  const today = todayBangkok();
  const range = [from ?? addDays(today, -1), to ?? addDays(today, 62)];
  const one = buildingId ? 'AND building_id = $1' : '';
  const ids = buildingId ? [buildingId] : [];
  const buildings = await db.query(`SELECT id, maintenance_note FROM buildings WHERE TRUE ${buildingId ? 'AND id = $1' : ''}`, ids);
  const weekly = await db.query(
    `SELECT building_id, weekday, mode, open_time AS open, close_time AS close FROM building_hours WHERE TRUE ${one}`, ids,
  );
  const overrides = await db.query(
    `SELECT building_id, to_char(on_date, 'YYYY-MM-DD') AS date, status, open_time AS open, close_time AS close, note
     FROM building_hour_overrides
     WHERE on_date BETWEEN $${ids.length + 1}::date AND $${ids.length + 2}::date ${one}
     ORDER BY on_date`,
    [...ids, ...range],
  );
  const map = new Map();
  for (const b of buildings.rows) {
    map.set(b.id, {
      weekly: normalizeWeek(weekly.rows.filter((r) => r.building_id === b.id)),
      overrides: overrides.rows.filter((r) => r.building_id === b.id).map(({ building_id, ...o }) => o),
      maintenance: b.maintenance_note || null,
    });
  }
  return map;
}

/**
 * Active bookings in a building that `schedule` would leave outside opening hours, between
 * `from` and `to`. Used to warn an admin (and optionally cancel them) before hours change.
 */
export async function affectedBookings(db, buildingId, schedule, { from, to }) {
  const { rows } = await db.query(
    `SELECT b.id, to_char(b.booking_date, 'YYYY-MM-DD') AS date, b.slot, b.status, sp.name AS "spaceName", sp.name_en AS "spaceNameEn",
            (SELECT COUNT(*)::int FROM booking_participants p WHERE p.booking_id = b.id) AS people
     FROM bookings b JOIN spaces sp ON sp.id = b.space_id
     WHERE sp.building_id = $1 AND b.booking_date BETWEEN $2::date AND $3::date AND b.status = ANY($4::text[])
     ORDER BY b.booking_date, b.slot`,
    [buildingId, from, to, BLOCKING],
  );
  return rows.filter((r) => !slotsFor(hoursOn(schedule, r.date)).includes(r.slot));
}

// ---------- spaces ----------

const SPACE_SQL = `
  SELECT sp.*, ${GROUP_MIN('sp')} AS group_min,
         bd.image_id AS building_image_id, bd.description AS building_description, bd.name_en AS building_name_en,
         bd.lat AS building_lat, bd.lng AS building_lng,
         COALESCE(st.labels, '{}') AS seat_labels,
         COALESCE(zn.zones, '[]') AS zone_list,
         COALESCE(active.n, 0) AS active_count
  FROM spaces sp
  LEFT JOIN buildings bd ON bd.id = sp.building_id
  LEFT JOIN (
    SELECT space_id, array_agg(label ORDER BY label) AS labels FROM seats WHERE retired_at IS NULL GROUP BY space_id
  ) st ON st.space_id = sp.id
  LEFT JOIN (
    SELECT z.space_id,
           json_agg(json_build_object(
             'id', z.id, 'name', z.name, 'description', z.description, 'imageId', z.image_id,
             'seatingMode', z.seating_mode, 'capacity', z.capacity,
             'seats', COALESCE((SELECT array_agg(s.label ORDER BY s.label) FROM seats s
                                WHERE s.zone_id = z.id AND s.retired_at IS NULL), '{}'::text[])
           ) ORDER BY z.sort_order, z.id) AS zones
    FROM zones z GROUP BY z.space_id
  ) zn ON zn.space_id = sp.id
  LEFT JOIN (
    SELECT b.space_id, COUNT(*)::int AS n
    FROM bookings b JOIN booking_participants p ON p.booking_id = b.id
    WHERE b.booking_date = $1::date AND b.slot = $2 AND b.status IN ('confirmed', 'checked_in')
    GROUP BY b.space_id
  ) active ON active.space_id = sp.id
  WHERE sp.archived_at IS NULL`;

function toSpace(row, schedules, policy) {
  const seatingMode = seatingModeOf(row);
  const zones = row.zone_list.map((z) => ({
    id: z.id, name: z.name, description: z.description, imageUrl: imageUrl(z.imageId), seats: z.seats,
    seatingMode: zoneModeOf(z, seatingMode), capacity: z.capacity ?? null,
  }));
  // Walk-in zones people can book into: FREE_SEATING zones with a capacity.
  const walkInZones = zones.filter((z) => z.seatingMode === 'FREE_SEATING' && z.capacity > 0);
  // Bookable numbered seats: none in a walk-in space, and none inside a walk-in zone.
  const walkInSeats = new Set(zones.filter((z) => z.seatingMode === 'FREE_SEATING').flatMap((z) => z.seats));
  const seats = usesSeats(seatingMode) ? row.seat_labels.filter((label) => !walkInSeats.has(label)) : [];
  const space = {
    id: row.id,
    name: row.name,
    // English display names; null when not set (the client falls back to the Thai name).
    nameEn: row.name_en || null,
    category: row.category,
    building: row.building,
    buildingEn: row.building_name_en || null,
    buildingId: row.building_id,
    buildingDescription: row.building_description,
    // The building's own map pin (null if the admin never set one).
    buildingLat: row.building_lat ?? null,
    buildingLng: row.building_lng ?? null,
    buildingImageUrl: imageUrl(row.building_image_id),
    description: row.description,
    imageUrl: imageUrl(row.image_id),
    seatingMode,
    zones: zones.map((z) => (z.seatingMode === 'FREE_SEATING' ? { ...z, seats: [] } : z)),
    walkInZones: walkInZones.map((z) => ({ id: z.id, name: z.name, capacity: z.capacity })),
    floor: row.floor,
    lat: row.lat,
    lng: row.lng,
    capacity: row.capacity,
    minGroupSize: row.group_min,
    seats,
    amenities: row.amenities,
    rules: row.rules,
    activeCount: row.active_count,
    // The building's opening hours (shared/hours.js decides what they mean on a date).
    hours: schedules.get(row.building_id) ?? defaultSchedule(),
  };
  // Live density: people in active bookings for the current slot / capacity.
  space.density = Math.min(space.activeCount / space.capacity, 1);
  space.ruleSummary = describeRules(space, policy.session.checkinWindowMin);
  return space;
}

function liveParams(now = new Date()) {
  return [todayBangkok(now), currentSlot(now) ?? ''];
}

export async function listSpaces(db) {
  const { rows } = await db.query(`${SPACE_SQL} ORDER BY sp.id`, liveParams());
  const [schedules, policy] = await Promise.all([loadSchedules(db), loadPolicy(db)]);
  return rows.map((row) => toSpace(row, schedules, policy));
}

/** One space; pass `{ lock: true }` inside a transaction to serialize bookings for it. */
export async function findSpace(db, id, { lock = false } = {}) {
  if (lock) await db.query('SELECT 1 FROM spaces WHERE id = $1 FOR UPDATE', [id]);
  const { rows } = await db.query(`${SPACE_SQL} AND sp.id = $3`, [...liveParams(), id]);
  if (!rows[0]) return null;
  const schedules = rows[0].building_id ? await loadSchedules(db, { buildingId: rows[0].building_id }) : new Map();
  return toSpace(rows[0], schedules, await loadPolicy(db));
}

/** Active bookings in one space/slot: [{ id, seatLabel, zoneId }]. */
export async function takenInSlot(db, spaceId, date, slot) {
  const { rows } = await db.query(
    `SELECT b.id, st.label AS "seatLabel", b.zone_id AS "zoneId"
     FROM bookings b LEFT JOIN seats st ON st.id = b.seat_id
     WHERE b.space_id = $1 AND b.booking_date = $2::date AND b.slot = $3 AND b.status = ANY($4::text[])`,
    [spaceId, date, slot, BLOCKING],
  );
  return rows;
}

/**
 * The building's hours on a date and per-slot availability inside them:
 * { day, slots }. A closed day has no slots; `day.note` says why (holiday, maintenance…).
 */
export async function slotAvailability(db, space, date, now = new Date()) {
  const day = hoursOn(space.hours, date);
  const { session } = await loadPolicy(db);
  const { rows } = await db.query(
    `SELECT b.slot, st.label AS "seatLabel", b.zone_id AS "zoneId"
     FROM bookings b LEFT JOIN seats st ON st.id = b.seat_id
     WHERE b.space_id = $1 AND b.booking_date = $2::date AND b.status = ANY($3::text[])`,
    [space.id, date, BLOCKING],
  );
  const slots = slotsFor(day).map((slot) => {
    const taken = rows.filter((r) => r.slot === slot);
    // Past for booking: self check-in hours close with their check-in window.
    const past = bookableUntil(space, date, slot, session) <= now;
    if (space.category === 'meeting') return { slot, past, remaining: taken.length ? 0 : 1 };
    // Seats, walk-in zones and seatless bookings all count against the space's capacity.
    const out = { slot, past, remaining: Math.max(0, space.capacity - taken.length) };
    // Not bookable although the hour is still running: its check-in window closed (the drawer says so).
    if (past && slotEnd(date, slot) > now) out.checkinClosed = true;
    if (usesSeats(space.seatingMode)) out.takenSeats = taken.map((r) => r.seatLabel).filter(Boolean);
    if (space.walkInZones.length) {
      out.zones = space.walkInZones.map((z) => ({
        id: z.id,
        capacity: z.capacity,
        remaining: Math.max(0, Math.min(out.remaining, z.capacity - taken.filter((r) => r.zoneId === z.id).length)),
      }));
    }
    return out;
  });
  return { day, slots };
}

// ---------- bookings ----------

const BOOKING_SQL = `
  SELECT b.id, b.owner_id, b.space_id, b.slot, b.status, b.invite_token, b.invite_expires_at,
         b.checked_in_at, b.created_at, b.updated_at,
         b.break_started_at, b.break_until, b.break_used, b.checked_out_at, b.end_reason,
         b.checkin_code, b.expected_members, b.checked_in_count,
         to_char(b.booking_date, 'YYYY-MM-DD') AS date,
         st.label AS seat_label, z.name AS zone_name, b.zone_id, z.image_id AS zone_image_id,
         sp.name, sp.category, sp.building, sp.floor, sp.capacity, ${GROUP_MIN('sp')} AS min_group_size,
         sp.image_id AS space_image_id, bd.image_id AS building_image_id,
         sp.name_en AS space_name_en, bd.name_en AS building_name_en,
         (SELECT json_agg(json_build_object('id', u.id, 'email', u.email) ORDER BY p.joined_at)
          FROM booking_participants p JOIN users u ON u.id = p.user_id
          WHERE p.booking_id = b.id) AS people
  FROM bookings b
  JOIN spaces sp ON sp.id = b.space_id
  LEFT JOIN seats st ON st.id = b.seat_id
  LEFT JOIN zones z ON z.id = COALESCE(st.zone_id, b.zone_id)
  LEFT JOIN buildings bd ON bd.id = sp.building_id`;

function toBooking(row) {
  const people = row.people ?? [];
  return {
    id: row.id,
    ownerId: row.owner_id,
    spaceId: row.space_id,
    category: row.category,
    date: row.date,
    slot: row.slot,
    seatId: row.seat_label,
    status: row.status,
    inviteToken: row.invite_token,
    inviteExpiresAt: row.invite_expires_at,
    checkedInAt: row.checked_in_at,
    breakStartedAt: row.break_started_at ?? null,
    breakUntil: row.break_until ?? null,
    breakUsed: Boolean(row.break_used),
    checkedOutAt: row.checked_out_at ?? null,
    endReason: row.end_reason ?? null,
    checkinCode: row.checkin_code,
    expectedMembers: row.expected_members,
    checkedInCount: row.checked_in_count,
    zoneName: row.zone_name,
    // A walk-in booking: counts against this zone's capacity, no seat number.
    walkInZoneId: row.zone_id ?? null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    participants: people.map((p) => p.id),
    participantEmails: people.map((p) => p.email),
    space: {
      id: row.space_id,
      name: row.name,
      nameEn: row.space_name_en || null,
      category: row.category,
      building: row.building,
      buildingEn: row.building_name_en || null,
      floor: row.floor,
      capacity: row.capacity,
      minGroupSize: row.min_group_size,
      imageUrl: imageUrl(row.space_image_id),
      buildingImageUrl: imageUrl(row.building_image_id),
      zoneImageUrl: imageUrl(row.zone_image_id),
    },
  };
}

const IS_PARTICIPANT = 'EXISTS (SELECT 1 FROM booking_participants p WHERE p.booking_id = b.id AND p.user_id = $1)';

export async function bookingsForUser(db, userId) {
  const { rows } = await db.query(`${BOOKING_SQL} WHERE ${IS_PARTICIPANT} ORDER BY b.created_at DESC`, [userId]);
  return rows.map(toBooking);
}

/** A booking the user takes part in, or null. */
export async function findBookingForUser(db, id, userId, { lock = false } = {}) {
  if (lock) await db.query('SELECT 1 FROM bookings WHERE id = $1 FOR UPDATE', [id]);
  const { rows } = await db.query(`${BOOKING_SQL} WHERE b.id = $2 AND ${IS_PARTICIPANT}`, [userId, id]);
  return rows[0] ? toBooking(rows[0]) : null;
}

/** Invite preview for someone not in the group yet: never includes the check-in code. */
export async function findBookingByInvite(db, token, { lock = false } = {}) {
  if (lock) await db.query('SELECT 1 FROM bookings WHERE invite_token = $1 FOR UPDATE', [token]);
  const { rows } = await db.query(`${BOOKING_SQL} WHERE b.invite_token = $1`, [token]);
  return rows[0] ? { ...toBooking(rows[0]), checkinCode: null } : null;
}

/** Staff check-in lookup by the code in the booking's QR (any participant's view). */
/**
 * Staff lookup: the QR's secret check-in code, or the booking code printed under the QR
 * (BK-2D553DE4, any case, with or without the BK- prefix) for when the camera can't scan.
 * Staff routes only; the person still has to be standing there with the pass.
 */
const CODE_MATCH = `(b.checkin_code = $1 OR b.id = upper($1) OR b.id = 'BK-' || upper($1))`;

export async function findBookingByCheckinCode(db, rawCode, { lock = false } = {}) {
  const code = String(rawCode ?? '').trim();
  if (!code) return null;
  if (lock) await db.query(`SELECT 1 FROM bookings b WHERE ${CODE_MATCH} FOR UPDATE`, [code]);
  const { rows } = await db.query(`${BOOKING_SQL} WHERE ${CODE_MATCH}`, [code]);
  return rows[0] ? toBooking(rows[0]) : null;
}

export async function userHasBookingInSlot(db, userId, date, slot) {
  const { rowCount } = await db.query(
    `SELECT 1 FROM bookings b
     WHERE b.booking_date = $2::date AND b.slot = $3 AND b.status = ANY($4::text[]) AND ${IS_PARTICIPANT}`,
    [userId, date, slot, BLOCKING],
  );
  return rowCount > 0;
}

/** Lock the user row so one person's parallel requests can't double-book a slot. */
export async function lockUser(db, userId) {
  await db.query('SELECT 1 FROM users WHERE id = $1 FOR UPDATE', [userId]);
}
