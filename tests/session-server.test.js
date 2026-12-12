// Server seat-session rules on a real schema (PGlite): Break, resume, check-out and the sweep.
import { after, before, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { PGlite } from '@electric-sql/pglite';

process.env.DATABASE_URL ??= 'postgres://unused@127.0.0.1:1/unused';
const { sweepStatuses, BLOCKING } = await import('../src/services/data.js');
const { breakMinutesAt, checkOut, resumeBreak, startBreak } = await import('../src/services/session.js');
const { creditEvents } = await import('../src/services/credit.js');

let pg;
let db;
let userId;
const DATE = '2026-12-14';
const at = (hhmm) => new Date(`${DATE}T${hhmm}:00+07:00`);

before(async () => {
  pg = await PGlite.create();
  db = { query: (text, params) => pg.query(text, params) };
  await pg.exec(fs.readFileSync(new URL('../scripts/schema.sql', import.meta.url), 'utf8'));
  const { rows } = await pg.query("INSERT INTO users (email, name) VALUES ('s@mail.kmutt.ac.th', 's') RETURNING id");
  userId = rows[0].id;
  await pg.query(`INSERT INTO spaces (id, name, category, building, floor, lat, lng, capacity)
    VALUES ('lib', 'Lib', 'library', 'B', '1', 0, 0, 4), ('room', 'Room', 'meeting', 'B', '1', 0, 0, 6)`);
  await pg.query("INSERT INTO seats (space_id, label) VALUES ('lib', 'A01')");
});

beforeEach(() => pg.query('DELETE FROM bookings'));
after(() => pg?.close());

async function book(id, slot, status = 'confirmed', extra = {}) {
  const seat = extra.space === 'room' ? null : (await pg.query("SELECT id FROM seats WHERE label = 'A01'")).rows[0].id;
  await pg.query(
    `INSERT INTO bookings (id, owner_id, space_id, seat_id, booking_date, slot, status, checked_in_at, checkin_code)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $1)`,
    [id, userId, extra.space ?? 'lib', seat, DATE, slot, status, status === 'checked_in' ? at(slot) : null],
  );
  await pg.query('INSERT INTO booking_participants (booking_id, user_id) VALUES ($1, $2)', [id, userId]);
}
const row = async (id) => (await pg.query('SELECT status, end_reason, break_until FROM bookings WHERE id = $1', [id])).rows[0];

test('break length: 30 minutes, 45 at meal times', () => {
  assert.equal(breakMinutesAt(at('10:00').getTime()), 30);
  assert.equal(breakMinutesAt(at('12:00').getTime()), 45);
  assert.equal(breakMinutesAt(at('17:30').getTime()), 45);
});

test('check-out frees the seat at once with no penalty', async () => {
  await book('B1', '10:00', 'checked_in');
  await checkOut(db, 'B1', at('10:20').getTime());
  const r = await row('B1');
  assert.equal(r.status, 'completed');
  assert.equal(r.end_reason, 'CHECKED_OUT');
  assert.ok(!BLOCKING.includes(r.status), 'seat and slot are free for a new booking');
  const [event] = await creditEvents(db, userId);
  assert.equal(event.kind, 'completed');
  assert.ok(event.points > 0);
});

test('one Break; resuming in time keeps the seat', async () => {
  await book('B2', '10:00', 'checked_in');
  await startBreak(db, 'B2', at('10:10').getTime());
  await assert.rejects(startBreak(db, 'B2', at('10:12').getTime()), /ใช้สิทธิ์พัก/);
  await sweepStatuses(db, { at: at('10:30') });
  assert.equal((await row('B2')).status, 'checked_in');
  await resumeBreak(db, 'B2');
  await sweepStatuses(db, { at: at('10:50') });
  assert.equal((await row('B2')).status, 'checked_in');
});

test('a Break that runs out releases the seat with the overtime penalty', async () => {
  await book('B3', '10:00', 'checked_in');
  await startBreak(db, 'B3', at('10:05').getTime()); // until 10:35
  await sweepStatuses(db, { at: at('10:36') });
  assert.deepEqual({ ...(await row('B3')), break_until: undefined }, { status: 'completed', end_reason: 'OVERTIME_BREAK', break_until: undefined });
  await assert.rejects(resumeBreak(db, 'B3'), /ไม่ได้อยู่ระหว่างพัก/);
  const [event] = await creditEvents(db, userId);
  assert.equal(event.kind, 'overtimeBreak');
});

test('the hour ending during a Break is not a penalty', async () => {
  await book('B4', '10:00', 'checked_in');
  await startBreak(db, 'B4', at('10:45').getTime()); // until 11:15, after the hour
  await sweepStatuses(db, { at: at('11:01') });
  assert.equal((await row('B4')).end_reason, 'ENDED_ON_BREAK');
});

test('no-show after 15 minutes releases a self check-in seat; meeting rooms wait for staff', async () => {
  await book('B5', '10:00');
  await book('B6', '10:00', 'confirmed', { space: 'room' });
  await sweepStatuses(db, { at: at('10:14') });
  assert.equal((await row('B5')).status, 'confirmed');
  await sweepStatuses(db, { at: at('10:15') });
  assert.equal((await row('B5')).end_reason, 'NO_SHOW');
  assert.equal((await row('B6')).status, 'confirmed');
});

test('back-to-back hours on the same seat carry the check-in over', async () => {
  await book('B7', '10:00', 'checked_in');
  await book('B8', '11:00');
  await sweepStatuses(db, { at: at('11:20') });
  assert.equal((await row('B7')).end_reason, 'TIME_UP');
  assert.equal((await row('B8')).status, 'checked_in');
});

test('no carry-over after a check-out', async () => {
  await book('B9', '10:00', 'checked_in');
  await book('B10', '11:00');
  await checkOut(db, 'B9', at('10:40').getTime());
  await sweepStatuses(db, { at: at('11:05') });
  assert.equal((await row('B10')).status, 'confirmed');
});
