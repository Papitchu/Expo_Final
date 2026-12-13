// Staff floor monitor and analytics: seat states derived from bookings (pure), then the same
// derivation through loadFloor / setCleared / loadAnalytics on a real schema (PGlite).
import { after, before, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { PGlite } from '@electric-sql/pglite';

process.env.DATABASE_URL ??= 'postgres://unused@127.0.0.1:1/unused';
const { buildFloor, floorLayout, loadFloor, loadFloors, seatState, setCleared } = await import('../src/services/floor.js');
const { computeAnalytics, loadAnalytics } = await import('../src/services/analytics.js');

const DATE = '2026-12-14';
const at = (hhmm, date = DATE) => new Date(`${date}T${hhmm}:00+07:00`);
const ms = (hhmm) => at(hhmm).getTime();
const booking = (over = {}) => ({ id: 'B', date: DATE, slot: '10:00', status: 'confirmed', ...over });

/* ---------------- pure derivation ---------------- */

test('confirmed: reserved inside the check-in window, alert (noshow) once it has passed', () => {
  assert.deepEqual(seatState(booking(), ms('10:05')), { state: 'reserved', kind: null, minutes: 5, limitMin: null, released: false });
  assert.equal(seatState(booking(), ms('10:14')).state, 'reserved');
  const late = seatState(booking(), ms('10:15'));
  assert.equal(late.state, 'alert');
  assert.equal(late.kind, 'noshow');
  assert.equal(late.minutes, 15);
  assert.equal(late.limitMin, 15);
  assert.equal(late.released, false);
});

test('checked in: occupied, break while break_until is ahead, alert (break) once it passes', () => {
  const inUse = booking({ status: 'checked_in', checkedInAt: at('10:02') });
  assert.deepEqual(seatState(inUse, ms('10:32')), { state: 'occupied', kind: null, minutes: 30, limitMin: null, released: false });
  const onBreak = { ...inUse, breakStartedAt: at('10:10'), breakUntil: at('10:40') };
  assert.equal(seatState(onBreak, ms('10:39')).state, 'break');
  const over = seatState(onBreak, ms('10:41'));
  assert.equal(over.state, 'alert');
  assert.equal(over.kind, 'break');
  assert.equal(over.minutes, 31);
  assert.equal(over.limitMin, 30);
  // Resumed (break_until cleared): back to occupied.
  assert.equal(seatState({ ...onBreak, breakUntil: null }, ms('10:41')).state, 'occupied');
});

test('swept bookings: released alerts until staff clear them; other endings free the seat', () => {
  const overrun = booking({ status: 'completed', endReason: 'OVERTIME_BREAK', checkedInAt: at('10:00'), breakStartedAt: at('10:10'), breakUntil: at('10:40') });
  assert.deepEqual(seatState(overrun, ms('10:45')), { state: 'alert', kind: 'break', minutes: 35, limitMin: 30, released: true });
  assert.equal(seatState(overrun, ms('11:20')).state, 'alert', 'still listed in the next hour');
  assert.equal(seatState(overrun, ms('11:40')), null, 'dropped an hour after the Break ran out');
  assert.equal(seatState({ ...overrun, clearedAt: at('10:50') }, ms('10:55')), null);

  const noShow = booking({ status: 'completed', endReason: 'NO_SHOW' });
  assert.equal(seatState(noShow, ms('10:20')).kind, 'noshow');
  assert.equal(seatState(noShow, ms('10:20')).released, true);
  assert.equal(seatState(noShow, ms('11:00')), null);

  for (const endReason of ['CHECKED_OUT', 'TIME_UP', 'ENDED_ON_BREAK']) {
    assert.equal(seatState(booking({ status: 'completed', endReason }), ms('10:30')), null, endReason);
  }
  assert.equal(seatState(booking({ status: 'cancelled' }), ms('10:30')), null);
});

test('buildFloor: one entry per seat, live bookings win over released alerts, walk-in counts', () => {
  const seats = [{ label: 'A01' }, { label: 'A02' }, { label: 'A03' }, { label: 'A04' }];
  const walkIn = [{ id: 7, name: 'Lounge', capacity: 5 }];
  const bookings = [
    { ...booking({ id: 'r', seatLabel: 'A01' }) },
    { ...booking({ id: 'o', seatLabel: 'A02', status: 'checked_in', checkedInAt: at('10:00') }) },
    // A03: released for a Break overrun, then booked again by someone else.
    { ...booking({ id: 'x', seatLabel: 'A03', status: 'completed', endReason: 'OVERTIME_BREAK', breakStartedAt: at('09:50'), breakUntil: at('10:20') }) },
    { ...booking({ id: 'y', seatLabel: 'A03' }) },
    { ...booking({ id: 'w1', zoneId: 7 }) },
    { ...booking({ id: 'w2', zoneId: 7, status: 'checked_in', checkedInAt: at('10:00'), breakStartedAt: at('10:10'), breakUntil: at('10:50') }) },
    { ...booking({ id: 'w3', zoneId: 7, status: 'completed', endReason: 'NO_SHOW' }) },
  ];
  const floor = buildFloor({ seats, walkIn, bookings, now: ms('10:25') });
  assert.deepEqual(floor.seats.map((s) => [s.label, s.index, s.state, s.bookingId]), [
    ['A01', 0, 'alert', 'r'],
    ['A02', 1, 'occupied', 'o'],
    ['A03', 2, 'alert', 'y'],
    ['A04', 3, 'available', null],
  ]);
  assert.equal(floor.seats[0].kind, 'noshow');
  assert.deepEqual(floor.walkIn[0].counts, { available: 3, reserved: 0, occupied: 0, break: 1, alert: 1 });
});

test('floorLayout: seat zones, walk-in zones, and a zone-less walk-in space', () => {
  const fixed = floorLayout({ seatingMode: 'FIXED_SEAT', seats: ['A01', 'B01'], zones: [{ id: 3, seats: ['B01'] }], walkInZones: [] });
  assert.deepEqual(fixed, { seats: [{ label: 'A01', zoneId: null }, { label: 'B01', zoneId: 3 }], walkIn: [] });
  const free = floorLayout({ seatingMode: 'FREE_SEATING', seats: [], zones: [], walkInZones: [], capacity: 40 });
  assert.deepEqual(free.walkIn, [{ id: 'all', name: 'ทั้งพื้นที่ (Walk-in)', capacity: 40 }]);
});

test('computeAnalytics: rates from end_reason, density per open hour', () => {
  const now = at('12:30');
  const spaces = [{ id: 'lib', name: 'Lib', building: 'B', capacity: 2, hours: null }]; // default 08:00–20:00
  const row = (slot, over) => ({ spaceId: 'lib', date: DATE, slot, status: 'completed', breakUsed: false, ...over });
  const bookings = [
    row('09:00', { endReason: 'NO_SHOW' }),
    row('10:00', { endReason: 'TIME_UP', checkedInAt: at('10:00') }),
    row('10:00', { endReason: 'CHECKED_OUT', checkedInAt: at('10:00'), checkedOutAt: at('10:20') }),
    row('11:00', { endReason: 'OVERTIME_BREAK', checkedInAt: at('11:00'), breakUsed: true, breakStartedAt: at('11:30') }),
    row('08:00', { endReason: 'TIME_UP', checkedInAt: at('08:00'), breakUsed: true, breakStartedAt: at('08:10') }),
    row('10:00', { endReason: 'TIME_UP', date: '2026-11-01', checkedInAt: at('10:00', '2026-11-01') }), // out of range
    { spaceId: 'lib', date: DATE, slot: '12:00', status: 'checked_in', checkedInAt: at('12:00') },
  ];
  const { rates, heatmap, from, to } = computeAnalytics({ bookings, spaces, days: 7, now });
  assert.equal(from, '2026-12-08');
  assert.equal(to, DATE);
  assert.equal(rates.ended, 5);
  assert.equal(rates.noShow, 20);
  assert.equal(rates.overtimeBreak, 50); // 1 of 2 Breaks
  assert.equal(rates.avgSessionMin, Math.round((60 + 20 + 30 + 60) / 4));
  assert.equal(rates.releasedToday, 2);
  assert.deepEqual(heatmap.hours, [8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19]);
  const [lib] = heatmap.rows;
  // 7 open days at 10:00, capacity 2 → 2 checked in / 14 places ≈ 14%.
  assert.equal(lib.values[heatmap.hours.indexOf(10)], 14);
  assert.equal(lib.values[heatmap.hours.indexOf(12)], 7, 'today 12:00 has started; 1 / 14');
  assert.equal(lib.values[heatmap.hours.indexOf(9)], 0);
});

test('computeAnalytics: hourly occupancy, utilization by category, outcomes', () => {
  const now = at('12:30');
  const spaces = [
    { id: 'lib', name: 'Lib', building: 'B', capacity: 2, category: 'library', hours: null },
    { id: 'cow', name: 'Cow', building: 'B', capacity: 4, category: 'coworking', hours: null },
    { id: 'room', name: 'Room', building: 'B', capacity: 6, category: 'meeting', hours: null },
  ];
  const row = (spaceId, slot, over) => ({ spaceId, date: DATE, slot, status: 'completed', breakUsed: false, ...over });
  const bookings = [
    row('lib', '10:00', { endReason: 'TIME_UP', checkedInAt: at('10:00'), category: 'library' }),
    row('cow', '10:00', { endReason: 'TIME_UP', checkedInAt: at('10:00'), category: 'coworking' }),
    row('lib', '09:00', { endReason: 'NO_SHOW', category: 'library' }),
    row('cow', '11:00', { endReason: 'OVERTIME_BREAK', checkedInAt: at('11:00'), breakUsed: true, breakStartedAt: at('11:20'), category: 'coworking' }),
    // A meeting room counts once however many people came, and stays out of rates and outcomes.
    row('room', '10:00', { endReason: 'NO_SHOW', category: 'meeting' }),
    row('room', '11:00', { endReason: 'TIME_UP', checkedInAt: at('11:00'), category: 'meeting' }),
  ];
  const a = computeAnalytics({ bookings, spaces, days: 7, now });
  assert.deepEqual(a.outcomes, { completed: 2, noShow: 1, overtimeBreak: 1 });
  assert.equal(a.rates.ended, 4);
  assert.deepEqual(a.hourly.map((h) => h.hour), [8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19]);
  // 10:00 over 7 days: (2 + 4) places × 7 = 42 places, 2 checked in → 5%.
  const ten = a.hourly.find((h) => h.hour === 10);
  assert.deepEqual([ten.used, ten.places, ten.value], [2, 42, 5]);
  // Today's 13:00 has not started: only the 6 past days count.
  assert.deepEqual(a.hourly.find((h) => h.hour === 13), { hour: 13, value: 0, used: 0, places: 36 });
  assert.deepEqual(a.heatmap.rows.map((r) => r.id), ['lib', 'cow'], 'meeting rooms stay out of the heatmap');
  const cat = Object.fromEntries(a.utilization.categories.map((c) => [c.category, c.value]));
  assert.deepEqual(Object.keys(cat), ['library', 'coworking', 'meeting']);
  assert.ok(cat.meeting > 0, 'a checked-in meeting counts as one room-hour');
  assert.equal(a.utilization.spaces.find((s) => s.id === 'room').category, 'meeting');
});

test('computeAnalytics: nothing open gives null, not 0', () => {
  const a = computeAnalytics({ bookings: [], spaces: [], days: 7, now: at('12:00') });
  assert.ok(a.hourly.every((h) => h.value === null));
  assert.deepEqual(a.utilization, { spaces: [], categories: [] });
  assert.deepEqual(a.outcomes, { completed: 0, noShow: 0, overtimeBreak: 0 });
});

test('computeAnalytics: empty data gives no rates (not 0%)', () => {
  const { rates } = computeAnalytics({ bookings: [], spaces: [], days: 30, now: at('12:00') });
  assert.equal(rates.noShow, null);
  assert.equal(rates.overtimeBreak, null);
  assert.equal(rates.avgSessionMin, null);
  assert.equal(rates.releasedToday, 0);
});

/* ---------------- through the database ---------------- */

let pg;
let db;
let userId;
let seat = {};

before(async () => {
  pg = await PGlite.create();
  db = { query: (text, params) => pg.query(text, params) };
  await pg.exec(fs.readFileSync(new URL('../scripts/schema.sql', import.meta.url), 'utf8'));
  const { rows } = await pg.query("INSERT INTO users (email, name) VALUES ('s@mail.kmutt.ac.th', 's') RETURNING id");
  userId = rows[0].id;
  await pg.query(`INSERT INTO spaces (id, name, category, building, floor, lat, lng, capacity, seating_mode)
    VALUES ('lib', 'Lib', 'library', 'B', '1', 0, 0, 13, 'HYBRID'), ('room', 'Room', 'meeting', 'B', '1', 0, 0, 6, NULL)`);
  const z = await pg.query("INSERT INTO zones (space_id, name, seating_mode, capacity) VALUES ('lib', 'Lounge', 'FREE_SEATING', 10) RETURNING id");
  seat.zone = z.rows[0].id;
  for (const label of ['A01', 'A02', 'A03']) {
    const r = await pg.query("INSERT INTO seats (space_id, label) VALUES ('lib', $1) RETURNING id", [label]);
    seat[label] = r.rows[0].id;
  }
});

beforeEach(() => pg.query('DELETE FROM bookings'));
after(() => pg?.close());

async function book(id, { seatLabel = null, zone = null, slot = '10:00', status = 'confirmed', checkedIn = null } = {}) {
  await pg.query(
    `INSERT INTO bookings (id, owner_id, space_id, seat_id, zone_id, booking_date, slot, status, checked_in_at, checkin_code)
     VALUES ($1, $2, 'lib', $3, $4, $5, $6, $7, $8, $1)`,
    [id, userId, seatLabel ? seat[seatLabel] : null, zone, DATE, slot, status, checkedIn],
  );
}

test('loadFloor: sweeps first, then reflects bookings for the current hour', async () => {
  await book('R1', { seatLabel: 'A01' });                                   // reserved
  await book('O1', { seatLabel: 'A02', status: 'checked_in', checkedIn: at('10:01') });
  await pg.query(`UPDATE bookings SET break_started_at = $2, break_until = $3, break_used = true WHERE id = $1`,
    ['O1', at('10:05'), at('10:35')]);                                       // on Break
  await book('W1', { zone: seat.zone, status: 'checked_in', checkedIn: at('10:00') });
  await book('X9', { seatLabel: 'A03', slot: '09:00' });                     // earlier hour: ignored

  const f = await loadFloor(db, 'lib', at('10:10'));
  assert.equal(f.slot, '10:00');
  assert.deepEqual(f.seats.map((s) => [s.label, s.state]), [['A01', 'reserved'], ['A02', 'break'], ['A03', 'available']]);
  assert.deepEqual(f.walkIn, [{ id: seat.zone, name: 'Lounge', capacity: 10, counts: { available: 9, reserved: 0, occupied: 1, break: 0, alert: 0 } }]);

  // 10:40: the sweep releases the no-show and the Break overrun; both wait for a staff check.
  const later = await loadFloor(db, 'lib', at('10:40'));
  assert.deepEqual(later.seats.map((s) => [s.label, s.state, s.kind, s.released]), [
    ['A01', 'alert', 'noshow', true],
    ['A02', 'alert', 'break', true],
    ['A03', 'available', null, false],
  ]);
  const { rows } = await pg.query("SELECT id, status, end_reason FROM bookings WHERE id IN ('R1', 'O1') ORDER BY id");
  assert.deepEqual(rows.map((r) => [r.id, r.status, r.end_reason]), [['O1', 'completed', 'OVERTIME_BREAK'], ['R1', 'completed', 'NO_SHOW']]);

  // Staff clear A02 → available; undo brings it back.
  await setCleared(db, 'O1', userId, true, at('10:41'));
  assert.equal((await loadFloor(db, 'lib', at('10:42'))).seats[1].state, 'available');
  await setCleared(db, 'O1', userId, false, at('10:43'));
  assert.equal((await loadFloor(db, 'lib', at('10:44'))).seats[1].state, 'alert');

  // Live bookings cannot be cleared by staff.
  await book('L1', { seatLabel: 'A03', status: 'checked_in', checkedIn: at('10:00') });
  await assert.rejects(setCleared(db, 'L1', userId, true, at('10:45')), { status: 409 });
});

test('loadFloors: every seat-level space, meeting rooms left out', async () => {
  await book('R2', { seatLabel: 'A02' });
  const { floors } = await loadFloors(db, at('10:05'));
  assert.deepEqual(floors.map((f) => f.spaceId), ['lib']);
  assert.equal(floors[0].seats[1].state, 'reserved');
});

test('loadFloor: unknown spaces and meeting rooms are 404', async () => {
  await assert.rejects(loadFloor(db, 'nope', at('10:00')), { status: 404 });
  await assert.rejects(loadFloor(db, 'room', at('10:00')), { status: 404 });
});

test('loadAnalytics: reads ended bookings for the range', async () => {
  await book('A', { slot: '09:00' });                                         // swept to NO_SHOW
  await book('B', { seatLabel: 'A01', slot: '09:00', status: 'checked_in', checkedIn: at('09:00') }); // TIME_UP
  const a = await loadAnalytics(db, 7, at('11:00'));
  assert.equal(a.rates.ended, 2);
  assert.equal(a.rates.noShow, 50);
  assert.equal(a.rates.releasedToday, 1);
  assert.deepEqual(a.heatmap.rows.map((r) => r.id), ['lib']);
});
