// Seating modes on a real schema (PGlite): capacity sync, walk-in zones, availability and
// booking checks for FIXED_SEAT, FREE_SEATING and HYBRID spaces.
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { PGlite } from '@electric-sql/pglite';

process.env.DATABASE_URL ??= 'postgres://unused@127.0.0.1:1/unused';
const { findSpace, slotAvailability } = await import('../src/services/data.js');
const { assertNoLiveBookings, readZoneLayout, syncCapacity } = await import('../src/services/spaceLayout.js');
const { validateCapacity } = await import('../src/services/rules.js');
const { addDays, todayBangkok } = await import('../src/dates.js');

let pg;
let db;
const DATE = addDays(todayBangkok(), 1);

before(async () => {
  pg = await PGlite.create();
  db = { query: (text, params) => pg.query(text, params) };
  await pg.exec(fs.readFileSync(new URL('../scripts/schema.sql', import.meta.url), 'utf8'));
  await pg.query("INSERT INTO users (email, name) VALUES ('s@mail.kmutt.ac.th', 's')");
  await pg.query(`INSERT INTO spaces (id, name, category, building, floor, lat, lng, capacity, seating_mode) VALUES
    ('fix', 'Fixed', 'library', 'B', '1', 0, 0, 1, 'FIXED_SEAT'),
    ('free', 'Free', 'coworking', 'B', '1', 0, 0, 20, 'FREE_SEATING'),
    ('hyb', 'Hybrid', 'library', 'B', '1', 0, 0, 1, 'HYBRID'),
    ('old', 'Legacy', 'coworking', 'B', '1', 0, 0, 7, NULL)`);
  await pg.query("INSERT INTO seats (space_id, label) VALUES ('fix', 'A01'), ('fix', 'A02')");
  const fixedZone = (await pg.query("INSERT INTO zones (space_id, name) VALUES ('hyb', 'Desks') RETURNING id")).rows[0].id;
  await pg.query("INSERT INTO seats (space_id, label, zone_id) VALUES ('hyb', 'H01', $1), ('hyb', 'H02', $1)", [fixedZone]);
  await pg.query("INSERT INTO zones (space_id, name, seating_mode, capacity) VALUES ('hyb', 'Lounge', 'FREE_SEATING', 3)");
});
after(() => pg?.close());

const zoneId = async (space, name) => (await pg.query('SELECT id FROM zones WHERE space_id = $1 AND name = $2', [space, name])).rows[0].id;

test('the migration gives older spaces the mode of their category', async () => {
  await pg.exec(fs.readFileSync(new URL('../scripts/schema.sql', import.meta.url), 'utf8'));
  const { rows } = await pg.query("SELECT seating_mode FROM spaces WHERE id = 'old'");
  assert.equal(rows[0].seating_mode, 'FREE_SEATING');
});

test('capacity follows the layout in every mode', async () => {
  assert.equal((await syncCapacity(db, 'fix')).capacity, 2);
  assert.equal((await syncCapacity(db, 'free')).capacity, 20); // typed, no walk-in zones
  assert.equal((await syncCapacity(db, 'hyb')).capacity, 5); // 2 seats + lounge 3
});

test('zone layout input is checked against the space mode', () => {
  assert.deepEqual(readZoneLayout({ seatingMode: 'FREE_SEATING', capacity: 12 }, 'HYBRID'), { seatingMode: 'FREE_SEATING', capacity: 12 });
  assert.deepEqual(readZoneLayout({ capacity: 8 }, 'FREE_SEATING'), { seatingMode: 'FREE_SEATING', capacity: 8 });
  assert.deepEqual(readZoneLayout({ capacity: 8 }, 'FIXED_SEAT'), { seatingMode: 'FIXED_SEAT', capacity: null });
  assert.throws(() => readZoneLayout({ seatingMode: 'FREE_SEATING', capacity: 5 }, 'FIXED_SEAT'), /Hybrid/);
  assert.throws(() => readZoneLayout({ seatingMode: 'FREE_SEATING' }, 'HYBRID'), /ความจุ/);
});

test('a hybrid space offers fixed seats and walk-in zones separately', async () => {
  const space = await findSpace(db, 'hyb');
  assert.equal(space.seatingMode, 'HYBRID');
  assert.deepEqual(space.seats, ['H01', 'H02']);
  assert.deepEqual(space.walkInZones.map((z) => [z.name, z.capacity]), [['Lounge', 3]]);
  const lounge = await zoneId('hyb', 'Lounge');

  assert.deepEqual(validateCapacity(space, [], 'H01'), { seatLabel: 'H01' });
  assert.deepEqual(validateCapacity(space, [], null, lounge), { zoneId: lounge });
  assert.throws(() => validateCapacity(space, [], null), /Walk-in/);
  const fullLounge = [1, 2, 3].map(() => ({ zoneId: lounge }));
  assert.throws(() => validateCapacity(space, fullLounge, null, lounge), /เต็ม/);
  assert.doesNotThrow(() => validateCapacity(space, fullLounge, 'H02'));

  await pg.query(
    `INSERT INTO bookings (id, owner_id, space_id, zone_id, booking_date, slot, status, checkin_code)
     VALUES ('W1', 1, 'hyb', $1, $2, '10:00', 'confirmed', 'W1')`, [lounge, DATE]);
  const { slots } = await slotAvailability(db, space, DATE);
  const ten = slots.find((s) => s.slot === '10:00');
  assert.equal(ten.remaining, 4);
  assert.deepEqual(ten.zones, [{ id: lounge, capacity: 3, remaining: 2 }]);
  assert.deepEqual(ten.takenSeats, []);
});

test('availability: a started hour closes once self check-in closes (not for meeting rooms)', async () => {
  const space = await findSpace(db, 'hyb');
  const at = (hhmm) => new Date(`${DATE}T${hhmm}:00+07:00`);
  const slotAt = async (s, now, slot) => (await slotAvailability(db, s, DATE, now)).slots.find((x) => x.slot === slot);
  assert.equal((await slotAt(space, at('10:10'), '10:00')).past, false);
  const closed = await slotAt(space, at('10:20'), '10:00');
  assert.equal(closed.past, true);
  assert.equal(closed.checkinClosed, true);
  assert.equal((await slotAt(space, at('10:20'), '11:00')).past, false);
  const ended = await slotAt(space, at('11:30'), '10:00');
  assert.equal(ended.past, true);
  assert.equal(ended.checkinClosed, undefined, 'an hour that is over is just past');
  const room = await slotAt({ ...space, category: 'meeting' }, at('10:20'), '10:00');
  assert.equal(room.past, false);
});

test('a walk-in space needs no seat; with walk-in zones it needs a zone', async () => {
  const free = await findSpace(db, 'free');
  assert.deepEqual(validateCapacity(free, [], null), {});
  assert.throws(() => validateCapacity(free, [], 'A01'), /Walk-in/);
  await pg.query("INSERT INTO zones (space_id, name, seating_mode, capacity) VALUES ('free', 'Garden', 'FREE_SEATING', 6)");
  assert.equal((await syncCapacity(db, 'free')).capacity, 6);
  const withZone = await findSpace(db, 'free');
  assert.throws(() => validateCapacity(withZone, [], null), /โซน/);
  assert.ok(validateCapacity(withZone, [], null, await zoneId('free', 'Garden')).zoneId);
});

test('a fixed-seat space needs a seat, and at least one seat to exist', async () => {
  const fix = await findSpace(db, 'fix');
  assert.throws(() => validateCapacity(fix, [], null), /เลือกที่นั่ง/);
  await pg.query("UPDATE seats SET retired_at = now() WHERE space_id = 'fix'");
  await assert.rejects(syncCapacity(db, 'fix'), /อย่างน้อย 1/);
  await pg.query("UPDATE seats SET retired_at = NULL WHERE space_id = 'fix'");
});

test('mode switches are refused while bookings are live', async () => {
  await assert.rejects(assertNoLiveBookings(db, 'hyb'), /การจอง/);
  await assert.rejects(assertNoLiveBookings(db, 'hyb', { zoneId: await zoneId('hyb', 'Lounge') }), /การจอง/);
  await assertNoLiveBookings(db, 'hyb', { zoneId: await zoneId('hyb', 'Desks') });
  await assertNoLiveBookings(db, 'fix');
});
