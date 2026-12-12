// Seating layout of a space (shared/seatingModes.js): its mode, its zones (numbered-seat or
// walk-in with a capacity) and the capacity that follows from them. Every function takes a
// transaction client; the admin routes call them, the tests call them on PGlite.
import { HttpError } from '../http.js';
import { todayBangkok } from '../dates.js';
import { isSeatingMode, isZoneMode, seatingModeOf } from '../../shared/seatingModes.js';

export const MAX_ZONE_CAPACITY = 500;
const LIVE = `status IN ('pending_group', 'confirmed', 'checked_in') AND booking_date >= $2::date`;

export function readSeatingMode(value) {
  if (!isSeatingMode(value)) throw new HttpError(400, 'รูปแบบที่นั่งไม่ถูกต้อง (FIXED_SEAT, FREE_SEATING หรือ HYBRID)');
  return value;
}

/** Zone mode and capacity from a request, checked against the space's mode. */
export function readZoneLayout(body, spaceMode, current = null) {
  const has = (key) => Object.prototype.hasOwnProperty.call(body ?? {}, key);
  let zoneMode = has('seatingMode') ? body.seatingMode : current?.seating_mode ?? (spaceMode === 'FREE_SEATING' ? 'FREE_SEATING' : 'FIXED_SEAT');
  if (!isZoneMode(zoneMode)) throw new HttpError(400, 'รูปแบบโซนไม่ถูกต้อง (FIXED_SEAT หรือ FREE_SEATING)');
  if (spaceMode === 'FREE_SEATING') zoneMode = 'FREE_SEATING';
  if (spaceMode === 'FIXED_SEAT' && zoneMode === 'FREE_SEATING') {
    throw new HttpError(400, 'พื้นที่แบบจองระบุที่นั่งมีได้เฉพาะโซนที่นั่งตามหมายเลข เปลี่ยนเป็น Hybrid ก่อน');
  }
  let capacity = has('capacity') ? body.capacity : current?.capacity ?? null;
  if (zoneMode === 'FREE_SEATING') {
    const n = Number(capacity);
    if (!Number.isInteger(n) || n < 1 || n > MAX_ZONE_CAPACITY) {
      throw new HttpError(400, `โซน Walk-in ต้องมีความจุ 1–${MAX_ZONE_CAPACITY} ที่`);
    }
    capacity = n;
  } else {
    capacity = null; // numbered-seat zones hold as many people as they have seats
  }
  return { seatingMode: zoneMode, capacity };
}

/**
 * What the space can hold: numbered seats people can book, and walk-in places by zone.
 * Mirrors toSpace() in services/data.js.
 */
export async function layoutCounts(client, spaceId) {
  const { rows: [space] } = await client.query('SELECT id, category, seating_mode, capacity FROM spaces WHERE id = $1', [spaceId]);
  if (!space) throw new HttpError(404, 'ไม่พบพื้นที่');
  const mode = seatingModeOf(space);
  const { rows: [counts] } = await client.query(
    `SELECT
       (SELECT COUNT(*)::int FROM seats s LEFT JOIN zones z ON z.id = s.zone_id
        WHERE s.space_id = $1 AND s.retired_at IS NULL AND ($2 OR z.id IS NULL OR z.seating_mode = 'FIXED_SEAT')) AS seats,
       (SELECT COALESCE(SUM(capacity), 0)::int FROM zones
        WHERE space_id = $1 AND capacity IS NOT NULL AND ($3 OR seating_mode = 'FREE_SEATING')) AS walk_in`,
    [spaceId, mode === 'FIXED_SEAT', mode === 'FREE_SEATING'],
  );
  return {
    mode,
    category: space.category,
    capacity: space.capacity,
    seats: mode === 'FREE_SEATING' ? 0 : counts.seats,
    walkIn: mode === 'FIXED_SEAT' ? 0 : counts.walk_in,
  };
}

/**
 * Capacity follows the layout: numbered seats + walk-in zone places. A walk-in space without
 * walk-in zones keeps the capacity the admin typed. Throws if the mode has nothing to book.
 */
export async function syncCapacity(client, spaceId) {
  const c = await layoutCounts(client, spaceId);
  if (c.category === 'meeting') return c;
  if (c.mode === 'FIXED_SEAT' && c.seats < 1) {
    throw new HttpError(400, 'พื้นที่แบบจองระบุที่นั่งต้องมีที่นั่งอย่างน้อย 1 ที่');
  }
  if (c.mode === 'HYBRID' && c.seats + c.walkIn < 1) {
    throw new HttpError(400, 'พื้นที่แบบ Hybrid ต้องมีที่นั่งตามหมายเลขหรือโซน Walk-in อย่างน้อย 1 ที่');
  }
  const total = c.mode === 'FREE_SEATING' ? (c.walkIn || c.capacity) : c.seats + c.walkIn;
  await client.query('UPDATE spaces SET capacity = $2 WHERE id = $1', [spaceId, Math.max(1, total)]);
  return { ...c, capacity: Math.max(1, total) };
}

/** Refuse a layout change while bookings that depend on the current layout are still live. */
export async function assertNoLiveBookings(client, spaceId, { zoneId = null, message } = {}) {
  const zoneFilter = zoneId === null
    ? ''
    : 'AND (zone_id = $3 OR seat_id IN (SELECT id FROM seats WHERE zone_id = $3))';
  const params = zoneId === null ? [spaceId, todayBangkok()] : [spaceId, todayBangkok(), zoneId];
  const { rowCount } = await client.query(`SELECT 1 FROM bookings WHERE space_id = $1 AND ${LIVE} ${zoneFilter} LIMIT 1`, params);
  if (rowCount) {
    throw new HttpError(409, message ?? 'ยังมีการจองที่ใช้งานอยู่หรือกำลังจะมาถึง เปลี่ยนรูปแบบที่นั่งได้เมื่อไม่มีการจองค้าง');
  }
}
