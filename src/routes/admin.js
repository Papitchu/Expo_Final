// Staff and admin API, mounted at /api/admin.
//   staff + admin: QR check-in (look up a booking by its code, verify the headcount), the live
//                  floor monitor (seat states from bookings) and booking analytics
//   admin only:    buildings, reading areas (spaces), zones, seats and their reference images,
//                  and the Staff access list (staff_emails)
import { randomBytes } from 'node:crypto';
import express, { Router } from 'express';
import { query, transaction } from '../db.js';
import { CHECKIN_EARLY_MINUTES, addDays, isValidDate, slotEnd, slotStart, todayBangkok } from '../dates.js';
import { WEEKDAYS, validateDay, validateOverride } from '../../shared/hours.js';
import { HttpError, wrap } from '../http.js';
import { affectedBookings, findBookingByCheckinCode, loadSchedules } from '../services/data.js';
import { IMAGE_TYPES, MAX_IMAGE_BYTES, deleteImage, imageUrl, saveImage } from '../services/images.js';
import { headcountLimits, validateStaffCheckin } from '../services/rules.js';
import { loadFloor, loadFloors, setCleared } from '../services/floor.js';
import { ANALYTICS_RANGES, loadAnalytics } from '../services/analytics.js';
import { addStaffEmail, listStaffAccess, removeStaffEmail } from '../services/staff.js';
import { getSettings, settingsAudit, updateSettings } from '../services/settings.js';
import { requireRole } from '../session.js';
import { assertNoLiveBookings, readSeatingMode, readZoneLayout, syncCapacity } from '../services/spaceLayout.js';
import { defaultSeatingMode, seatingModeOf, usesSeats } from '../../shared/seatingModes.js';

export const adminRouter = Router();
const db = { query };
const staffOnly = requireRole('staff', 'admin');
const adminOnly = requireRole('admin');

// ---------- input helpers ----------

function text(value, label, { max = 120, required = true } = {}) {
  const v = typeof value === 'string' ? value.trim() : '';
  if (!v && required) throw new HttpError(400, `กรุณากรอก${label}`);
  if (v.length > max) throw new HttpError(400, `${label}ยาวเกินไป (สูงสุด ${max} ตัวอักษร)`);
  return v || null;
}

function number(value, label, { min = -Infinity, max = Infinity, integer = false, required = true } = {}) {
  if ((value === undefined || value === null || value === '') && !required) return null;
  const n = Number(value);
  if (!Number.isFinite(n) || (integer && !Number.isInteger(n)) || n < min || n > max) {
    throw new HttpError(400, `${label}ไม่ถูกต้อง`);
  }
  return n;
}

/** Facilities / rules: preset keys (shared/spaceOptions.js) or custom text, trimmed and de-duplicated. */
function list(value, label) {
  if (value === undefined || value === null) return [];
  if (!Array.isArray(value) || value.length > 30) throw new HttpError(400, `${label}ไม่ถูกต้อง`);
  return [...new Set(value.map((item) => text(item, label, { max: 80, required: false })).filter(Boolean))];
}

/** An optional English display name: trimmed, empty → null (the app then shows the Thai name). */
const englishName = (value, label) => text(value, label, { max: 120, required: false });

/** Only the fields present in `body` (PATCH semantics). */
const has = (body, key) => Object.prototype.hasOwnProperty.call(body ?? {}, key);

const newId = (prefix) => `${prefix}-${randomBytes(3).toString('hex')}`;
const SPACE_PREFIX = { library: 'lib', coworking: 'cow', meeting: 'meet' };
const SEAT_LABEL = /^[A-Za-z0-9-]{1,12}$/;


async function requireSpace(client, id) {
  const { rows } = await client.query('SELECT * FROM spaces WHERE id = $1 AND archived_at IS NULL', [id]);
  if (!rows[0]) throw new HttpError(404, 'ไม่พบพื้นที่');
  return rows[0];
}

async function requireBuilding(client, id) {
  const { rows } = await client.query('SELECT * FROM buildings WHERE id = $1', [id]);
  if (!rows[0]) throw new HttpError(404, 'ไม่พบอาคาร');
  return rows[0];
}

const uniqueViolation = (message) => (error) => {
  if (error.code === '23505') throw new HttpError(409, message);
  throw error;
};

// ---------- QR check-in (staff) ----------

function checkinView(booking, now = new Date()) {
  const opensAt = new Date(slotStart(booking.date, booking.slot).getTime() - CHECKIN_EARLY_MINUTES * 60 * 1000);
  const endsAt = slotEnd(booking.date, booking.slot);
  return {
    booking: { ...booking, inviteToken: null },
    limits: headcountLimits(booking),
    window: { opensAt, endsAt, open: now >= opensAt && now < endsAt },
  };
}

adminRouter.get('/checkin/:code', staffOnly, wrap(async (req, res) => {
  const booking = await findBookingByCheckinCode(db, req.params.code);
  if (!booking) return res.status(404).json({ error: 'ไม่พบรายการจองจากรหัสนี้ · ตรวจรหัส BK- ใต้ QR ในบัตรผ่านอีกครั้ง' });
  res.json(checkinView(booking));
}));

adminRouter.post('/checkin/:code', staffOnly, wrap(async (req, res) => {
  const headcount = Number(req.body?.headcount);
  const booking = await transaction(async (client) => {
    const current = await findBookingByCheckinCode(client, req.params.code, { lock: true });
    const view = current && checkinView(current);
    validateStaffCheckin(current, headcount, { opensAt: view?.window.opensAt, endsAt: view?.window.endsAt });
    await client.query(
      `UPDATE bookings SET status = 'checked_in', checked_in_at = now(), checked_in_count = $2,
         checked_in_by = $3, updated_at = now()
       WHERE id = $1`,
      [current.id, headcount, req.user.id],
    );
    return findBookingByCheckinCode(client, req.params.code);
  });
  res.json(checkinView(booking));
}));

// ---------- Floor monitor, Patrol and analytics (staff) ----------

// Seat and walk-in zone states for the current Bangkok hour (src/services/floor.js):
// one space for the floor monitor, every seat-level space for the Patrol queue.
adminRouter.get('/floor', staffOnly, wrap(async (req, res) => {
  res.json(await loadFloors(db));
}));

adminRouter.get('/floor/:spaceId', staffOnly, wrap(async (req, res) => {
  res.json(await loadFloor(db, req.params.spaceId));
}));

// A seat the system released (Break overrun / no-show) was checked and is clear; DELETE undoes it.
adminRouter.post('/floor/cleared/:bookingId', staffOnly, wrap(async (req, res) => {
  res.json(await setCleared(db, req.params.bookingId, req.user.id, true));
}));

adminRouter.delete('/floor/cleared/:bookingId', staffOnly, wrap(async (req, res) => {
  res.json(await setCleared(db, req.params.bookingId, req.user.id, false));
}));

adminRouter.get('/analytics', staffOnly, wrap(async (req, res) => {
  const days = Number(req.query.days ?? 7);
  if (!ANALYTICS_RANGES.includes(days)) throw new HttpError(400, 'ช่วงเวลาไม่ถูกต้อง (7 หรือ 30 วัน)');
  res.json(await loadAnalytics(db, days));
}));

// ---------- Staff access list (admin) ----------

// App-wide feature switches (credit score on/off).
adminRouter.get('/settings', adminOnly, wrap(async (req, res) => {
  res.json({ settings: await getSettings({ query }), audit: await settingsAudit({ query }) });
}));

adminRouter.put('/settings', adminOnly, wrap(async (req, res) => {
  // One transaction: every key and its audit row are saved together, or nothing is.
  const result = await transaction(async (client) => {
    const out = await updateSettings(client, req.body?.settings, req.user.id);
    if (out.error) throw new HttpError(400, out.error);
    return out;
  });
  res.json({ ...result, audit: await settingsAudit({ query }) });
}));

adminRouter.get('/staff', adminOnly, wrap(async (req, res) => {
  res.json({ staff: await listStaffAccess(db), me: req.user.email });
}));

adminRouter.post('/staff', adminOnly, wrap(async (req, res) => {
  const email = await transaction((client) => addStaffEmail(client, req.body?.email, req.user.id));
  res.status(201).json({ email });
}));

adminRouter.delete('/staff/:email', adminOnly, wrap(async (req, res) => {
  const result = await transaction((client) => removeStaffEmail(client, req.params.email, req.user.id));
  res.json({ ok: true, ...result });
}));

// ---------- catalog (admin) ----------

adminRouter.get('/catalog', adminOnly, wrap(async (req, res) => {
  const schedules = await loadSchedules(db, calendarRange());
  const [buildings, spaces, zones, seats] = await Promise.all([
    query(`SELECT b.*, (SELECT COUNT(*)::int FROM spaces s WHERE s.building_id = b.id AND s.archived_at IS NULL) AS space_count
           FROM buildings b ORDER BY b.name`),
    query(`SELECT s.*, bd.name_en AS building_name_en FROM spaces s LEFT JOIN buildings bd ON bd.id = s.building_id
           WHERE s.archived_at IS NULL ORDER BY s.building, s.name`),
    query('SELECT * FROM zones ORDER BY sort_order, id'),
    query('SELECT id, space_id, zone_id, label FROM seats WHERE retired_at IS NULL ORDER BY label'),
  ]);
  res.json({
    buildings: buildings.rows.map((b) => ({
      id: b.id, name: b.name, nameEn: b.name_en || null, description: b.description, lat: b.lat, lng: b.lng,
      imageUrl: imageUrl(b.image_id), spaceCount: b.space_count, hours: schedules.get(b.id),
    })),
    spaces: spaces.rows.map((s) => ({
      id: s.id, name: s.name, nameEn: s.name_en || null, category: s.category, seatingMode: seatingModeOf(s),
      buildingId: s.building_id, building: s.building, buildingEn: s.building_name_en || null,
      floor: s.floor, lat: s.lat, lng: s.lng, capacity: s.capacity, minGroupSize: s.min_group_size,
      amenities: s.amenities, rules: s.rules, description: s.description, imageUrl: imageUrl(s.image_id),
      zones: zones.rows.filter((z) => z.space_id === s.id).map((z) => ({
        id: z.id, name: z.name, description: z.description, sortOrder: z.sort_order, imageUrl: imageUrl(z.image_id),
        seatingMode: z.seating_mode, capacity: z.capacity,
      })),
      seats: seats.rows.filter((st) => st.space_id === s.id).map((st) => ({ id: st.id, label: st.label, zoneId: st.zone_id })),
    })),
  });
}));

// ---------- buildings ----------

adminRouter.post('/buildings', adminOnly, wrap(async (req, res) => {
  const b = req.body ?? {};
  const { rows } = await query(
    'INSERT INTO buildings (id, name, description, lat, lng, name_en) VALUES ($1, $2, $3, $4, $5, $6) RETURNING id',
    [
      newId('bld'), text(b.name, 'ชื่ออาคาร'), text(b.description, 'คำอธิบาย', { max: 500, required: false }),
      number(b.lat, 'ละติจูด', { min: -90, max: 90, required: false }),
      number(b.lng, 'ลองจิจูด', { min: -180, max: 180, required: false }),
      englishName(b.nameEn, 'ชื่ออาคารภาษาอังกฤษ'),
    ],
  ).catch(uniqueViolation('มีอาคารชื่อนี้แล้ว'));
  res.status(201).json({ id: rows[0].id });
}));

adminRouter.patch('/buildings/:id', adminOnly, wrap(async (req, res) => {
  const b = req.body ?? {};
  await transaction(async (client) => {
    const current = await requireBuilding(client, req.params.id);
    const name = has(b, 'name') ? text(b.name, 'ชื่ออาคาร') : current.name;
    await client.query(
      'UPDATE buildings SET name = $2, description = $3, lat = $4, lng = $5, name_en = $6 WHERE id = $1',
      [
        current.id, name,
        has(b, 'description') ? text(b.description, 'คำอธิบาย', { max: 500, required: false }) : current.description,
        has(b, 'lat') ? number(b.lat, 'ละติจูด', { min: -90, max: 90, required: false }) : current.lat,
        has(b, 'lng') ? number(b.lng, 'ลองจิจูด', { min: -180, max: 180, required: false }) : current.lng,
        has(b, 'nameEn') ? englishName(b.nameEn, 'ชื่ออาคารภาษาอังกฤษ') : current.name_en ?? null,
      ],
    );
    // Spaces carry the building name for the map and booking screens.
    await client.query('UPDATE spaces SET building = $2 WHERE building_id = $1', [current.id, name]);
  }).catch(uniqueViolation('มีอาคารชื่อนี้แล้ว'));
  res.json({ ok: true });
}));

/**
 * Bookings that still matter: today or later and not finished. Past `confirmed` rows that were
 * never closed out (no-shows) must not block deleting a space forever.
 */
const LIVE_BOOKINGS = `status IN ('pending_group', 'confirmed', 'checked_in') AND booking_date >= $2`;

/** Deletes a space, or archives it when past bookings still point at it. */
async function removeSpace(client, space) {
  const history = await client.query('SELECT 1 FROM bookings WHERE space_id = $1 LIMIT 1', [space.id]);
  if (history.rowCount) {
    await client.query('UPDATE spaces SET archived_at = now() WHERE id = $1', [space.id]);
    return { archived: true };
  }
  const images = await client.query('SELECT image_id FROM zones WHERE space_id = $1', [space.id]);
  await client.query('DELETE FROM spaces WHERE id = $1', [space.id]); // zones and seats cascade
  for (const id of [space.image_id, ...images.rows.map((r) => r.image_id)]) await deleteImage(client, id);
  return { archived: false };
}

/**
 * Deletes a building with its reading areas in one step. Refused (409) while any area has a
 * booking from today on; areas with booking history are archived instead of deleted.
 */
adminRouter.delete('/buildings/:id', adminOnly, wrap(async (req, res) => {
  const result = await transaction(async (client) => {
    const current = await requireBuilding(client, req.params.id);
    const { rows: [live] } = await client.query(
      `SELECT count(*)::int AS n FROM bookings
       WHERE space_id IN (SELECT id FROM spaces WHERE building_id = $1) AND ${LIVE_BOOKINGS}`,
      [current.id, todayBangkok()],
    );
    if (live.n) throw new HttpError(409, `ยังมีการจองที่ใช้งานอยู่ ${live.n} รายการในอาคารนี้ ยกเลิกหรือรอให้จบก่อนจึงลบได้`);
    const { rows: spaces } = await client.query(
      'SELECT id, image_id FROM spaces WHERE building_id = $1 AND archived_at IS NULL FOR UPDATE',
      [current.id],
    );
    let archived = 0;
    for (const space of spaces) if ((await removeSpace(client, space)).archived) archived += 1;
    // Archived spaces keep their booking history; detach them so the building can go.
    await client.query('UPDATE spaces SET building_id = NULL WHERE building_id = $1', [current.id]);
    await client.query('DELETE FROM buildings WHERE id = $1', [current.id]); // hours cascade
    await deleteImage(client, current.image_id);
    return { removedSpaces: spaces.length, archivedSpaces: archived };
  });
  res.json({ ok: true, ...result });
}));

// ---------- opening hours (admin) ----------
// Weekly schedule, date exceptions and the maintenance switch. Every change first works out
// which active bookings it would leave outside opening hours: the admin must acknowledge
// them (409 until `acknowledgeConflicts: true`) and may cancel them in the same request.

/** Date exceptions the admin calendar shows: last month to a year ahead. */
function calendarRange() {
  const today = todayBangkok();
  return { from: addDays(today, -31), to: addDays(today, 366) };
}

/** Bookings only exist up to the booking window, but look a little further to be safe. */
function bookingRange() {
  const today = todayBangkok();
  return { from: today, to: addDays(today, 31) };
}

function weeklyInput(value) {
  if (!Array.isArray(value) || value.length !== 7) throw new HttpError(400, 'ต้องระบุเวลาครบทั้ง 7 วัน');
  return WEEKDAYS.map(({ key, label }) => {
    const d = value.find((x) => Number(x?.weekday) === key) ?? {};
    const day = d.mode === 'open'
      ? { weekday: key, mode: 'open', open: d.open, close: d.close }
      : { weekday: key, mode: d.mode, open: null, close: null };
    const error = validateDay(day);
    if (error) throw new HttpError(400, `วัน${label}: ${error}`);
    return day;
  });
}

function dateParam(value) {
  if (!isValidDate(value)) throw new HttpError(400, 'วันที่ไม่ถูกต้อง');
  if (value < todayBangkok()) throw new HttpError(400, 'แก้ไขวันที่ผ่านมาแล้วไม่ได้');
  return value;
}

function overrideInput(body, date) {
  const closed = body?.status === 'closed';
  const o = {
    date,
    status: body?.status,
    open: closed ? null : body?.open,
    close: closed ? null : body?.close,
    note: text(body?.note, 'เหตุผล', { max: 120, required: false }),
  };
  const error = validateOverride(o);
  if (error) throw new HttpError(400, error);
  return o;
}

/** The building's schedule after `change` ({ weekly } | { override } | { removeDate } | { maintenance }). */
function applyChange(current, change) {
  const next = { ...current, overrides: [...current.overrides] };
  if (change.weekly) next.weekly = change.weekly;
  if (change.override) next.overrides = [...next.overrides.filter((o) => o.date !== change.override.date), change.override];
  if (change.removeDate) next.overrides = next.overrides.filter((o) => o.date !== change.removeDate);
  if (has(change, 'maintenance')) next.maintenance = change.maintenance;
  return next;
}

async function scheduleOf(client, buildingId) {
  await client.query('SELECT 1 FROM buildings WHERE id = $1 FOR UPDATE', [buildingId]);
  const schedule = (await loadSchedules(client, { buildingId, ...bookingRange() })).get(buildingId);
  if (!schedule) throw new HttpError(404, 'ไม่พบอาคาร');
  return schedule;
}

/** Stops (409) until the admin has seen the stranded bookings; optionally cancels them. */
async function guardBookings(client, buildingId, next, body) {
  const affected = await affectedBookings(client, buildingId, next, bookingRange());
  if (affected.length && body?.acknowledgeConflicts !== true) {
    throw new HttpError(409, `มีการจอง ${affected.length} รายการที่จะอยู่นอกเวลาเปิด ตรวจสอบรายการแล้วยืนยันอีกครั้ง`);
  }
  if (affected.length && body?.cancelAffected === true) {
    await client.query(
      `UPDATE bookings SET status = 'cancelled', invite_token = NULL, updated_at = now() WHERE id = ANY($1::text[])`,
      [affected.map((a) => a.id)],
    );
  }
  return { affected: affected.length, cancelled: body?.cancelAffected === true ? affected.length : 0 };
}

/** Preview: which active bookings a change would strand, without saving anything. */
adminRouter.post('/buildings/:id/hours/impact', adminOnly, wrap(async (req, res) => {
  const b = req.body ?? {};
  const change = {};
  if (has(b, 'weekly')) change.weekly = weeklyInput(b.weekly);
  if (has(b, 'override')) change.override = overrideInput(b.override, dateParam(b.override?.date));
  if (has(b, 'removeDate')) change.removeDate = dateParam(b.removeDate);
  if (has(b, 'maintenance')) change.maintenance = b.maintenance ? text(b.maintenance, 'เหตุผล', { max: 120 }) : null;
  const affected = await transaction(async (client) => {
    const current = await scheduleOf(client, req.params.id);
    return affectedBookings(client, req.params.id, applyChange(current, change), bookingRange());
  });
  res.json({ affected: affected.slice(0, 50), total: affected.length });
}));

/** Active bookings per date (for the calendar's "has bookings" marks). */
adminRouter.get('/buildings/:id/booking-load', adminOnly, wrap(async (req, res) => {
  const { from, to } = calendarRange();
  const { rows } = await query(
    `SELECT to_char(b.booking_date, 'YYYY-MM-DD') AS date, COUNT(*)::int AS bookings
     FROM bookings b JOIN spaces sp ON sp.id = b.space_id
     WHERE sp.building_id = $1 AND b.booking_date BETWEEN $2::date AND $3::date
       AND b.status IN ('pending_group', 'confirmed', 'checked_in')
     GROUP BY b.booking_date ORDER BY b.booking_date`,
    [req.params.id, from, to],
  );
  res.json({ load: rows });
}));

adminRouter.put('/buildings/:id/hours', adminOnly, wrap(async (req, res) => {
  const weekly = weeklyInput(req.body?.weekly);
  const result = await transaction(async (client) => {
    const current = await scheduleOf(client, req.params.id);
    const outcome = await guardBookings(client, req.params.id, applyChange(current, { weekly }), req.body);
    await client.query('DELETE FROM building_hours WHERE building_id = $1', [req.params.id]);
    for (const d of weekly) {
      await client.query(
        'INSERT INTO building_hours (building_id, weekday, mode, open_time, close_time) VALUES ($1, $2, $3, $4, $5)',
        [req.params.id, d.weekday, d.mode, d.open, d.close],
      );
    }
    return outcome;
  });
  res.json({ ok: true, ...result });
}));

adminRouter.put('/buildings/:id/overrides/:date', adminOnly, wrap(async (req, res) => {
  const override = overrideInput(req.body, dateParam(req.params.date));
  const result = await transaction(async (client) => {
    const current = await scheduleOf(client, req.params.id);
    const outcome = await guardBookings(client, req.params.id, applyChange(current, { override }), req.body);
    await client.query(
      `INSERT INTO building_hour_overrides (building_id, on_date, status, open_time, close_time, note, updated_by)
       VALUES ($1, $2::date, $3, $4, $5, $6, $7)
       ON CONFLICT (building_id, on_date) DO UPDATE SET status = $3, open_time = $4, close_time = $5, note = $6,
         updated_by = $7, updated_at = now()`,
      [req.params.id, override.date, override.status, override.open, override.close, override.note, req.user.id],
    );
    return outcome;
  });
  res.json({ ok: true, ...result });
}));

adminRouter.delete('/buildings/:id/overrides/:date', adminOnly, wrap(async (req, res) => {
  const date = dateParam(req.params.date);
  const result = await transaction(async (client) => {
    const current = await scheduleOf(client, req.params.id);
    const outcome = await guardBookings(client, req.params.id, applyChange(current, { removeDate: date }), req.body);
    await client.query('DELETE FROM building_hour_overrides WHERE building_id = $1 AND on_date = $2::date', [req.params.id, date]);
    return outcome;
  });
  res.json({ ok: true, ...result });
}));

/** Bulk emergency switch: { ids, on, note }. Closed buildings take no bookings until switched back. */
adminRouter.post('/buildings/maintenance', adminOnly, wrap(async (req, res) => {
  const b = req.body ?? {};
  const ids = Array.isArray(b.ids) ? [...new Set(b.ids.map(String))] : [];
  if (!ids.length || ids.length > 100) throw new HttpError(400, 'เลือกอาคารอย่างน้อย 1 แห่ง');
  const note = b.on ? text(b.note, 'เหตุผลที่ปิด', { max: 120 }) : null;
  const result = await transaction(async (client) => {
    // Check every building first, so nothing is saved unless all of them pass.
    const totals = { affected: 0, cancelled: 0 };
    for (const id of ids) {
      const current = await scheduleOf(client, id);
      const stranded = await affectedBookings(client, id, applyChange(current, { maintenance: note }), bookingRange());
      totals.affected += stranded.length;
    }
    if (totals.affected && b.acknowledgeConflicts !== true) {
      throw new HttpError(409, `มีการจอง ${totals.affected} รายการในอาคารที่เลือก ตรวจสอบแล้วยืนยันอีกครั้ง`);
    }
    for (const id of ids) {
      const current = await scheduleOf(client, id);
      const outcome = await guardBookings(client, id, applyChange(current, { maintenance: note }), b);
      totals.cancelled += outcome.cancelled;
      await client.query('UPDATE buildings SET maintenance_note = $2 WHERE id = $1', [id, note]);
    }
    return totals;
  });
  res.json({ ok: true, ...result });
}));

// ---------- reading areas (spaces) ----------

/** A new space's category: as sent, or from its seating mode (walk-in → co-working). */
const categoryFor = (body) => body.category ?? (body.seatingMode === 'FREE_SEATING' ? 'coworking' : body.seatingMode ? 'library' : undefined);

function spaceFields(body, current, building) {
  const pick = (key, read) => (has(body, key) || !current ? read(body[key]) : current[key]);
  const category = current?.category ?? categoryFor(body);
  if (!SPACE_PREFIX[category]) throw new HttpError(400, 'ประเภทพื้นที่ไม่ถูกต้อง');
  // Meeting rooms are booked whole: no seating mode.
  const seatingMode = category === 'meeting'
    ? null
    : has(body, 'seatingMode') || !current ? readSeatingMode(body.seatingMode ?? defaultSeatingMode(category)) : seatingModeOf(current);
  const fields = {
    name: pick('name', (v) => text(v, 'ชื่อพื้นที่')),
    name_en: has(body, 'nameEn') || !current ? englishName(body.nameEn, 'ชื่อพื้นที่ภาษาอังกฤษ') : current.name_en ?? null,
    floor: pick('floor', (v) => text(v, 'ชั้น', { max: 40 })),
    description: pick('description', (v) => text(v, 'คำอธิบาย', { max: 500, required: false })),
    amenities: pick('amenities', (v) => list(v, 'สิ่งอำนวยความสะดวก')),
    rules: pick('rules', (v) => list(v, 'กฎการใช้งาน')),
    lat: has(body, 'lat') || !current ? number(body.lat ?? building?.lat, 'ละติจูด', { min: -90, max: 90 }) : current.lat,
    lng: has(body, 'lng') || !current ? number(body.lng ?? building?.lng, 'ลองจิจูด', { min: -180, max: 180 }) : current.lng,
    capacity: current?.capacity ?? 1,
    min_group_size: current?.min_group_size ?? null,
    seating_mode: seatingMode,
    category,
  };
  // Typed capacity: meeting rooms and walk-in spaces. Seats and walk-in zones set it otherwise
  // (syncCapacity), so a walk-in space built from zones may leave it out.
  const typed = category === 'meeting' || seatingMode === 'FREE_SEATING';
  const fromZones = !current && Array.isArray(body.zones) && body.zones.length > 0;
  if (typed && (has(body, 'capacity') || (!current && !fromZones))) {
    fields.capacity = number(body.capacity, 'ความจุ', { min: 1, max: 500, integer: true });
  }
  if (category === 'meeting' && (has(body, 'minGroupSize') || !current)) {
    // 0 or 1 = no minimum. Left empty: the room follows the admin's default (Policies › default_group_min).
    fields.min_group_size = number(body.minGroupSize, 'จำนวนขั้นต่ำ', { min: 0, max: 50, integer: true, required: false });
  }
  if (category === 'meeting' && fields.min_group_size > fields.capacity) {
    throw new HttpError(400, 'จำนวนขั้นต่ำต้องไม่เกินความจุของห้อง');
  }
  return fields;
}

/** Labels like A01…A12 from a prefix and a count, or an explicit list (`{ labels }` or a bare array). */
function seatLabels(input) {
  const body = Array.isArray(input) ? { labels: input } : input;
  let labels = body.labels;
  if (!Array.isArray(labels)) {
    const prefix = typeof body.prefix === 'string' ? body.prefix.trim().toUpperCase() : '';
    const count = number(body.count, 'จำนวนที่นั่ง', { min: 1, max: 200, integer: true });
    const start = number(body.start ?? 1, 'เลขเริ่มต้น', { min: 0, max: 999, integer: true });
    labels = Array.from({ length: count }, (_, i) => `${prefix}${String(start + i).padStart(2, '0')}`);
  }
  labels = [...new Set(labels.map((l) => String(l).trim().toUpperCase()))];
  if (!labels.length || labels.length > 200) throw new HttpError(400, 'จำนวนที่นั่งไม่ถูกต้อง');
  const bad = labels.find((l) => !SEAT_LABEL.test(l));
  if (bad !== undefined) throw new HttpError(400, `รหัสที่นั่ง "${bad}" ไม่ถูกต้อง (ใช้ A–Z, 0–9, - ไม่เกิน 12 ตัว)`);
  return labels;
}

async function addSeats(client, spaceId, labels, zoneId) {
  for (const label of labels) {
    // Adding a retired label brings that seat back (its booking history stays attached).
    await client.query(
      `INSERT INTO seats (space_id, label, zone_id) VALUES ($1, $2, $3)
       ON CONFLICT (space_id, label) DO UPDATE SET retired_at = NULL, zone_id = EXCLUDED.zone_id`,
      [spaceId, label, zoneId],
    );
  }
}

adminRouter.post('/spaces', adminOnly, wrap(async (req, res) => {
  const body = req.body ?? {};
  const id = await transaction(async (client) => {
    const building = await requireBuilding(client, String(body.buildingId ?? ''));
    const f = spaceFields(body, null, building);
    const spaceId = newId(SPACE_PREFIX[f.category]);
    // Layout in one request: `zones` [{ name, seatingMode, capacity | seats }] and/or `seats`
    // (numbered seats outside any zone, the older single-zone form).
    const zones = Array.isArray(body.zones) ? body.zones : [];
    if (zones.length > 30) throw new HttpError(400, 'โซนมากเกินไป (สูงสุด 30)');
    const looseSeats = usesSeats(f.seating_mode) && (body.seats || !zones.length) ? seatLabels(body.seats ?? {}) : [];
    await client.query(
      `INSERT INTO spaces (id, name, category, building, building_id, floor, lat, lng, capacity, min_group_size,
                           amenities, rules, description, seating_mode, name_en)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)`,
      [spaceId, f.name, f.category, building.name, building.id, f.floor, f.lat, f.lng,
        f.capacity, f.min_group_size, f.amenities, f.rules, f.description, f.seating_mode, f.name_en],
    );
    if (f.category !== 'meeting') {
      const used = new Set(looseSeats);
      for (const [i, z] of zones.entries()) {
        const layout = readZoneLayout(z, f.seating_mode);
        const { rows } = await client.query(
          `INSERT INTO zones (space_id, name, description, sort_order, seating_mode, capacity)
           VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
          [spaceId, text(z.name, 'ชื่อโซน', { max: 80 }), text(z.description, 'คำอธิบาย', { max: 500, required: false }),
            i, layout.seatingMode, layout.capacity],
        ).catch(uniqueViolation('ชื่อโซนซ้ำกันในพื้นที่นี้'));
        if (layout.seatingMode === 'FIXED_SEAT') {
          const labels = seatLabels(z.seats ?? {});
          const dup = labels.find((l) => used.has(l));
          if (dup) throw new HttpError(400, `รหัสที่นั่ง ${dup} ซ้ำกันระหว่างโซน เปลี่ยนอักษรนำหรือเลขเริ่ม`);
          labels.forEach((l) => used.add(l));
          await addSeats(client, spaceId, labels, rows[0].id);
        }
      }
      if (looseSeats.length) await addSeats(client, spaceId, looseSeats, null);
      await syncCapacity(client, spaceId);
    }
    return spaceId;
  });
  res.status(201).json({ id });
}));

adminRouter.patch('/spaces/:id', adminOnly, wrap(async (req, res) => {
  const body = req.body ?? {};
  await transaction(async (client) => {
    const current = await requireSpace(client, req.params.id);
    const building = has(body, 'buildingId') ? await requireBuilding(client, String(body.buildingId)) : null;
    const f = spaceFields(body, current, building);
    // Switching the seating mode re-shapes what bookings hold, so only with no live bookings.
    if (f.seating_mode !== seatingModeOf(current)) await assertNoLiveBookings(client, current.id);
    await client.query(
      `UPDATE spaces SET name = $2, floor = $3, lat = $4, lng = $5, capacity = $6, min_group_size = $7,
         amenities = $8, rules = $9, description = $10,
         building_id = COALESCE($11, building_id), building = COALESCE($12, building), seating_mode = $13,
         name_en = $14
       WHERE id = $1`,
      [current.id, f.name, f.floor, f.lat, f.lng, f.capacity, f.min_group_size, f.amenities, f.rules, f.description,
        building?.id ?? null, building?.name ?? null, f.seating_mode, f.name_en],
    );
    if (current.category !== 'meeting') await syncCapacity(client, current.id);
  });
  res.json({ ok: true });
}));

adminRouter.delete('/spaces/:id', adminOnly, wrap(async (req, res) => {
  const result = await transaction(async (client) => {
    const current = await requireSpace(client, req.params.id);
    const live = await client.query(`SELECT 1 FROM bookings WHERE space_id = $1 AND ${LIVE_BOOKINGS} LIMIT 1`, [current.id, todayBangkok()]);
    if (live.rowCount) throw new HttpError(409, 'ยังมีการจองที่ใช้งานอยู่ ยกเลิกหรือรอให้จบก่อนจึงลบได้');
    return removeSpace(client, current);
  });
  res.json({ ok: true, ...result });
}));

// ---------- zones ----------

adminRouter.post('/spaces/:id/zones', adminOnly, wrap(async (req, res) => {
  const body = req.body ?? {};
  const id = await transaction(async (client) => {
    const space = await requireSpace(client, req.params.id);
    if (space.category === 'meeting') throw new HttpError(400, 'ห้องประชุมไม่มีโซน');
    const layout = readZoneLayout(body, seatingModeOf(space));
    const { rows } = await client.query(
      `INSERT INTO zones (space_id, name, description, sort_order, seating_mode, capacity)
       VALUES ($1, $2, $3, (SELECT COALESCE(MAX(sort_order) + 1, 0) FROM zones WHERE space_id = $1), $4, $5) RETURNING id`,
      [space.id, text(body.name, 'ชื่อโซน', { max: 80 }), text(body.description, 'คำอธิบาย', { max: 500, required: false }),
        layout.seatingMode, layout.capacity],
    ).catch(uniqueViolation('มีโซนชื่อนี้ในพื้นที่นี้แล้ว'));
    await syncCapacity(client, space.id);
    return rows[0].id;
  });
  res.status(201).json({ id });
}));

async function requireZone(client, id) {
  const { rows } = await client.query('SELECT * FROM zones WHERE id = $1', [Number(id) || 0]);
  if (!rows[0]) throw new HttpError(404, 'ไม่พบโซน');
  return rows[0];
}

adminRouter.patch('/zones/:id', adminOnly, wrap(async (req, res) => {
  const body = req.body ?? {};
  await transaction(async (client) => {
    const zone = await requireZone(client, req.params.id);
    const space = await requireSpace(client, zone.space_id);
    const layout = has(body, 'seatingMode') || has(body, 'capacity')
      ? readZoneLayout(body, seatingModeOf(space), zone)
      : { seatingMode: zone.seating_mode, capacity: zone.capacity };
    if (layout.seatingMode !== zone.seating_mode) {
      await assertNoLiveBookings(client, space.id, { zoneId: zone.id, message: 'โซนนี้ยังมีการจองที่ใช้งานอยู่ เปลี่ยนรูปแบบโซนได้เมื่อไม่มีการจองค้าง' });
    }
    await client.query('UPDATE zones SET name = $2, description = $3, sort_order = $4, seating_mode = $5, capacity = $6 WHERE id = $1', [
      zone.id,
      has(body, 'name') ? text(body.name, 'ชื่อโซน', { max: 80 }) : zone.name,
      has(body, 'description') ? text(body.description, 'คำอธิบาย', { max: 500, required: false }) : zone.description,
      has(body, 'sortOrder') ? number(body.sortOrder, 'ลำดับ', { min: 0, max: 999, integer: true }) : zone.sort_order,
      layout.seatingMode,
      layout.capacity,
    ]).catch(uniqueViolation('มีโซนชื่อนี้ในพื้นที่นี้แล้ว'));
    await syncCapacity(client, space.id);
  });
  res.json({ ok: true });
}));

adminRouter.delete('/zones/:id', adminOnly, wrap(async (req, res) => {
  await transaction(async (client) => {
    const zone = await requireZone(client, req.params.id);
    const live = await client.query(
      `SELECT 1 FROM bookings WHERE zone_id = $1 AND status IN ('pending_group', 'confirmed', 'checked_in') LIMIT 1`, [zone.id],
    );
    if (live.rowCount) throw new HttpError(409, 'โซน Walk-in นี้ยังมีการจองที่ใช้งานอยู่');
    await client.query('DELETE FROM zones WHERE id = $1', [zone.id]); // its seats become "no zone"
    await deleteImage(client, zone.image_id);
    await syncCapacity(client, zone.space_id);
  });
  res.json({ ok: true });
}));

// ---------- seats ----------

async function zoneForSpace(client, spaceId, zoneId) {
  if (zoneId === null || zoneId === undefined || zoneId === '') return null;
  const zone = await requireZone(client, zoneId);
  if (zone.space_id !== spaceId) throw new HttpError(400, 'โซนนี้ไม่ได้อยู่ในพื้นที่เดียวกัน');
  if (zone.seating_mode === 'FREE_SEATING') throw new HttpError(400, 'โซน Walk-in ไม่มีที่นั่งตามหมายเลข');
  return zone.id;
}

adminRouter.post('/spaces/:id/seats', adminOnly, wrap(async (req, res) => {
  const body = req.body ?? {};
  await transaction(async (client) => {
    const space = await requireSpace(client, req.params.id);
    if (!usesSeats(seatingModeOf(space))) throw new HttpError(400, 'พื้นที่นี้ไม่มีที่นั่งตามหมายเลข (ห้องประชุมหรือ Walk-in ใช้ความจุ)');
    const zoneId = await zoneForSpace(client, space.id, body.zoneId);
    await addSeats(client, space.id, seatLabels(body), zoneId);
    await syncCapacity(client, space.id);
  });
  res.status(201).json({ ok: true });
}));

async function requireSeat(client, id) {
  const { rows } = await client.query('SELECT * FROM seats WHERE id = $1 AND retired_at IS NULL', [Number(id) || 0]);
  if (!rows[0]) throw new HttpError(404, 'ไม่พบที่นั่ง');
  return rows[0];
}

adminRouter.patch('/seats/:id', adminOnly, wrap(async (req, res) => {
  const body = req.body ?? {};
  await transaction(async (client) => {
    const seat = await requireSeat(client, req.params.id);
    const label = has(body, 'label') ? seatLabels({ labels: [body.label] })[0] : seat.label;
    const zoneId = has(body, 'zoneId') ? await zoneForSpace(client, seat.space_id, body.zoneId) : seat.zone_id;
    if (label !== seat.label) {
      const used = await client.query('SELECT 1 FROM bookings WHERE seat_id = $1 LIMIT 1', [seat.id]);
      if (used.rowCount) throw new HttpError(409, 'ที่นั่งนี้มีประวัติการจองแล้ว เปลี่ยนรหัสไม่ได้ ให้เพิ่มที่นั่งใหม่แทน');
    }
    await client.query('UPDATE seats SET label = $2, zone_id = $3 WHERE id = $1', [seat.id, label, zoneId]);
    await syncCapacity(client, seat.space_id);
  }).catch(uniqueViolation('มีรหัสที่นั่งนี้แล้ว'));
  res.json({ ok: true });
}));

adminRouter.delete('/seats/:id', adminOnly, wrap(async (req, res) => {
  const result = await transaction(async (client) => {
    const seat = await requireSeat(client, req.params.id);
    const active = await client.query(
      `SELECT 1 FROM bookings WHERE seat_id = $1 AND status IN ('pending_group', 'confirmed', 'checked_in') LIMIT 1`,
      [seat.id],
    );
    if (active.rowCount) throw new HttpError(409, 'ที่นั่งนี้ยังมีการจองที่ใช้งานอยู่');
    const history = await client.query('SELECT 1 FROM bookings WHERE seat_id = $1 LIMIT 1', [seat.id]);
    if (history.rowCount) await client.query('UPDATE seats SET retired_at = now() WHERE id = $1', [seat.id]);
    else await client.query('DELETE FROM seats WHERE id = $1', [seat.id]);
    // Throws (and rolls back) when this was the last seat of a fixed-seat space.
    await syncCapacity(client, seat.space_id).catch((error) => {
      throw error.status === 400 ? new HttpError(409, 'พื้นที่ต้องมีอย่างน้อย 1 ที่นั่ง ลบพื้นที่แทนหากไม่ใช้แล้ว') : error;
    });
    return { retired: history.rowCount > 0 };
  });
  res.json({ ok: true, ...result });
}));

// ---------- reference images ----------
// PUT  /api/admin/{buildings|spaces|zones}/:id/image   body = the image file (Content-Type image/*)
// DELETE same path                                       removes the photo

const IMAGE_OWNERS = {
  buildings: { table: 'buildings', find: requireBuilding },
  spaces: { table: 'spaces', find: requireSpace },
  zones: { table: 'zones', find: requireZone },
};

const rawImage = express.raw({ type: IMAGE_TYPES, limit: MAX_IMAGE_BYTES });

adminRouter.put('/:kind/:id/image', adminOnly, rawImage, wrap(async (req, res) => {
  const owner = IMAGE_OWNERS[req.params.kind];
  if (!owner) return res.status(404).json({ error: 'ไม่พบเส้นทางนี้' });
  if (!Buffer.isBuffer(req.body)) throw new HttpError(415, 'รองรับเฉพาะไฟล์ JPG, PNG หรือ WebP');
  const id = await transaction(async (client) => {
    const current = await owner.find(client, req.params.id);
    const imageId = await saveImage(client, req.body);
    await client.query(`UPDATE ${owner.table} SET image_id = $2 WHERE id = $1`, [current.id, imageId]);
    await deleteImage(client, current.image_id); // replaced photo
    return imageId;
  });
  res.json({ imageUrl: imageUrl(id) });
}));

adminRouter.delete('/:kind/:id/image', adminOnly, wrap(async (req, res) => {
  const owner = IMAGE_OWNERS[req.params.kind];
  if (!owner) return res.status(404).json({ error: 'ไม่พบเส้นทางนี้' });
  await transaction(async (client) => {
    const current = await owner.find(client, req.params.id);
    await client.query(`UPDATE ${owner.table} SET image_id = NULL WHERE id = $1`, [current.id]);
    await deleteImage(client, current.image_id);
  });
  res.json({ ok: true });
}));
