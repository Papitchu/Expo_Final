// Admin booking policy (app_settings): validation, history, and the rules that read it — the
// sweep, slot availability, Break length, credit points, daily cap, admin exemption and the
// meeting-room minimum — on a real schema (PGlite).
import { after, before, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { PGlite } from '@electric-sql/pglite';

process.env.DATABASE_URL ??= 'postgres://unused@127.0.0.1:1/unused';
const { SETTING_DEFAULTS, loadPolicy, policyFrom, publicPolicy, settingsAudit, updateSettings, getSettings } = await import('../src/services/settings.js');
const { findSpace, slotAvailability, sweepStatuses } = await import('../src/services/data.js');
const { startBreak } = await import('../src/services/session.js');
const { creditFor } = await import('../src/services/credit.js');
const { enforceBookingLimits } = await import('../src/services/limits.js');
const { addDays, todayBangkok } = await import('../src/dates.js');

let pg;
let db;
const users = {};
const DATE = '2026-12-14';
const at = (hhmm) => new Date(`${DATE}T${hhmm}:00+07:00`);

before(async () => {
  pg = await PGlite.create();
  db = { query: (text, params) => pg.query(text, params) };
  await pg.exec(fs.readFileSync(new URL('../scripts/schema.sql', import.meta.url), 'utf8'));
  for (const [name, role] of [['stu', 'student'], ['boss', 'admin']]) {
    const { rows } = await pg.query('INSERT INTO users (email, name, role) VALUES ($1, $2, $3) RETURNING id', [`${name}@mail.kmutt.ac.th`, name, role]);
    users[name] = rows[0].id;
  }
  await pg.query(`INSERT INTO spaces (id, name, category, building, floor, lat, lng, capacity, min_group_size)
    VALUES ('lib', 'Lib', 'library', 'B', '1', 0, 0, 4, NULL), ('room', 'Room', 'meeting', 'B', '1', 0, 0, 6, NULL),
           ('tiny', 'Tiny', 'meeting', 'B', '1', 0, 0, 2, NULL), ('set', 'Set', 'meeting', 'B', '1', 0, 0, 6, 0)`);
  await pg.query("INSERT INTO seats (space_id, label) VALUES ('lib', 'A01'), ('lib', 'A02'), ('lib', 'A03')");
});

beforeEach(async () => {
  await pg.query('DELETE FROM bookings');
  await pg.query("DELETE FROM app_settings WHERE key <> 'credit_score_enabled'");
  await pg.query('DELETE FROM settings_audit');
});
after(() => pg?.close());

async function book(id, { slot = '10:00', status = 'confirmed', date = DATE, seat = 'A01', user = 'stu', ...extra } = {}) {
  const seatId = (await pg.query('SELECT id FROM seats WHERE label = $1', [seat])).rows[0].id;
  await pg.query(
    `INSERT INTO bookings (id, owner_id, space_id, seat_id, booking_date, slot, status, checked_in_at, end_reason, checkin_code)
     VALUES ($1, $2, 'lib', $3, $4, $5, $6, $7, $8, $1)`,
    [id, users[user], seatId, date, slot, status, extra.checkedIn ?? null, extra.endReason ?? null],
  );
}

test('defaults: the policy matches the rules the app always had', async () => {
  const p = await loadPolicy(db);
  assert.equal(p.session.checkinWindowMin, 15);
  assert.equal(p.session.breakMin, 30);
  assert.equal(p.session.mealBreakMin, 45);
  assert.equal(p.bookingWindowDays, 7);
  assert.equal(p.maxHoursPerDay, 0, 'no daily cap unless an admin sets one');
  assert.deepEqual(p.credit.points, { noShow: -10, lateCancel: -3, completed: 2, overtimeBreak: -5 });
  assert.equal(publicPolicy(p).checkinWindowMin, 15);
});

test('exam mode: shorter window, stricter of the two caps', () => {
  const base = { ...SETTING_DEFAULTS, exam_mode: true };
  assert.equal(policyFrom(base).bookingWindowDays, 3);
  assert.equal(policyFrom(base).maxHoursPerDay, 2, 'no normal cap → the exam cap');
  assert.equal(policyFrom({ ...base, max_hours_per_day: 1 }).maxHoursPerDay, 1);
  assert.equal(policyFrom({ ...base, max_hours_per_day: 5 }).maxHoursPerDay, 2);
  assert.equal(policyFrom({ ...base, exam_mode: false, max_hours_per_day: 5 }).maxHoursPerDay, 5);
});

test('updateSettings: validates ranges and cross rules, persists, and records history', async () => {
  assert.match((await updateSettings(db, { checkin_window_min: 45 }, users.boss)).error, /5 ถึง 30/);
  assert.match((await updateSettings(db, { break_min: 40, meal_break_min: 35 }, users.boss)).error, /มื้ออาหาร/);
  assert.ok((await updateSettings(db, { max_hours_per_day: 1.5 }, users.boss)).error);
  const r = await updateSettings(db, { checkin_window_min: 10, no_show_points: -20 }, users.boss);
  assert.equal(r.settings.checkin_window_min, 10);
  assert.equal((await getSettings(db)).no_show_points, -20, 'persisted');
  const audit = await settingsAudit(db);
  assert.deepEqual(audit.map((a) => [a.key, a.from, a.to, a.by]).sort(), [
    ['checkin_window_min', 15, 10, 'boss'],
    ['no_show_points', -10, -20, 'boss'],
  ]);
  await updateSettings(db, { checkin_window_min: 10 }, users.boss);
  assert.equal((await settingsAudit(db)).length, 2, 'an unchanged value is not logged again');
});

test('check-in window: the sweep and availability follow the setting', async () => {
  await updateSettings(db, { checkin_window_min: 10 }, users.boss);
  await book('B1');
  await sweepStatuses(db, { at: at('10:09') });
  assert.equal((await pg.query("SELECT status FROM bookings WHERE id = 'B1'")).rows[0].status, 'confirmed');
  await sweepStatuses(db, { at: at('10:10') });
  assert.equal((await pg.query("SELECT end_reason FROM bookings WHERE id = 'B1'")).rows[0].end_reason, 'NO_SHOW');
  const lib = await findSpace(db, 'lib');
  const ten = async (now) => (await slotAvailability(db, lib, DATE, now)).slots.find((s) => s.slot === '10:00');
  assert.equal((await ten(at('10:09'))).past, false);
  assert.equal((await ten(at('10:10'))).past, true);
});

test('Break length follows the setting', async () => {
  await updateSettings(db, { break_min: 20, meal_break_min: 60 }, users.boss);
  await book('B2', { status: 'checked_in', checkedIn: at('10:00') });
  const { session } = await loadPolicy(db);
  const { breakUntil } = await startBreak(db, 'B2', at('10:05').getTime(), session);
  assert.equal(breakUntil.getTime(), at('10:25').getTime());
});

test('credit points follow the setting (applied to the whole history)', async () => {
  await book('N1', { status: 'completed', endReason: 'NO_SHOW', date: '2026-12-01' });
  assert.equal((await creditFor(db, users.stu, at('12:00'), (await loadPolicy(db)).credit)).score, 90);
  await updateSettings(db, { no_show_points: -25 }, users.boss);
  assert.equal((await creditFor(db, users.stu, at('12:00'), (await loadPolicy(db)).credit)).score, 75);
});

test('daily cap: counts every hour held or used that day; admins are exempt', async () => {
  await updateSettings(db, { max_hours_per_day: 2 }, users.boss);
  const policy = await loadPolicy(db);
  await book('C1', { slot: '09:00' });
  await book('C2', { slot: '11:00', status: 'cancelled', seat: 'A02' }); // cancelled: does not count
  await enforceBookingLimits(db, users.stu, DATE, policy);
  await book('C3', { slot: '12:00', status: 'completed', endReason: 'TIME_UP', seat: 'A03' });
  await assert.rejects(enforceBookingLimits(db, users.stu, DATE, policy), { status: 403, message: /วันละ 2 ชั่วโมง/ });
  await enforceBookingLimits(db, users.stu, '2026-12-15', policy); // another day is fine
  for (const slot of ['13:00', '14:00', '15:00']) await book(`A${slot}`, { slot, user: 'boss', seat: 'A02' });
  await enforceBookingLimits(db, users.boss, DATE, policy); // admin: no cap
});

test('credit tiers: admins are exempt', async () => {
  for (let i = 0; i < 7; i++) {
    await book(`S${i}`, { status: 'completed', endReason: 'NO_SHOW', date: addDays(todayBangkok(), -1), slot: `0${i}:00`, user: 'boss' });
  }
  await enforceBookingLimits(db, users.boss, todayBangkok(), await loadPolicy(db));
  for (let i = 0; i < 7; i++) {
    await book(`T${i}`, { status: 'completed', endReason: 'NO_SHOW', date: addDays(todayBangkok(), -1), slot: `0${i}:00`, seat: 'A03' });
  }
  await assert.rejects(enforceBookingLimits(db, users.stu, todayBangkok(), await loadPolicy(db)), { status: 403, message: /งดจอง/ });
});

test('meeting rooms: unset minimum follows the admin default, capped by the room', async () => {
  assert.equal((await findSpace(db, 'room')).minGroupSize, 3);
  assert.equal((await findSpace(db, 'tiny')).minGroupSize, 2, 'never more than the room holds');
  assert.equal((await findSpace(db, 'set')).minGroupSize, 0, 'a room\'s own value wins (0 = none)');
  assert.equal((await findSpace(db, 'lib')).minGroupSize, null);
  await updateSettings(db, { default_group_min: 0 }, users.boss);
  assert.equal((await findSpace(db, 'room')).minGroupSize, 0);
});
