// Building opening hours (shared/hours.js). Pure functions, no database.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  defaultSchedule, hoursOn, isoWeekday, liveStatus, nextOpening, normalizeWeek, slotsFor,
  validateDay, validateOverride, validateRange,
} from '../shared/hours.js';

// 2026-12-14 is a Monday. Bangkok = UTC+7.
const at = (date, time) => new Date(`${date}T${time}:00+07:00`);

test('weekdays are ISO, Monday = 1', () => {
  assert.equal(isoWeekday('2026-12-14'), 1);
  assert.equal(isoWeekday('2026-12-20'), 7);
});

test('no rows → 08:00–20:00 every day (the old fixed hours)', () => {
  const day = hoursOn(defaultSchedule(), '2026-12-14');
  assert.deepEqual([day.open, day.from, day.to, day.status], [true, '08:00', '20:00', 'regular']);
  assert.equal(slotsFor(day).length, 12);
  assert.equal(slotsFor(day)[0], '08:00');
  assert.equal(slotsFor(day).at(-1), '19:00');
});

test('validation: close must be after open, whole hours only', () => {
  assert.equal(validateRange('08:00', '20:00'), null);
  assert.ok(validateRange('20:00', '20:00'));
  assert.ok(validateRange('21:00', '08:00'));
  assert.ok(validateRange('08:30', '20:00'));
  assert.ok(validateRange('24:00', '24:00'));
  assert.equal(validateDay({ mode: 'closed' }), null);
  assert.equal(validateDay({ mode: '24h' }), null);
  assert.ok(validateDay({ mode: 'open', open: '10:00', close: '09:00' }));
  assert.equal(validateOverride({ status: 'closed', note: 'วันหยุด' }), null);
  assert.ok(validateOverride({ status: 'extended', open: '00:00', close: '00:00' }));
  assert.ok(validateOverride({ status: 'nope' }));
});

test('precedence: maintenance > date exception > weekly', () => {
  const schedule = {
    weekly: normalizeWeek([{ weekday: 6, mode: 'closed' }, { weekday: 7, mode: '24h' }]),
    overrides: [
      { date: '2026-12-15', status: 'closed', note: 'วันหยุดราชการ' },
      { date: '2026-12-16', status: 'extended', open: '00:00', close: '24:00', note: 'สอบปลายภาค' },
    ],
    maintenance: null,
  };
  assert.equal(hoursOn(schedule, '2026-12-19').open, false); // Saturday closed
  assert.equal(slotsFor(hoursOn(schedule, '2026-12-20')).length, 24); // Sunday 24h
  assert.deepEqual(slotsFor(hoursOn(schedule, '2026-12-15')), []);
  assert.equal(hoursOn(schedule, '2026-12-15').note, 'วันหยุดราชการ');
  assert.equal(hoursOn(schedule, '2026-12-16').status, 'extended');
  const down = hoursOn({ ...schedule, maintenance: 'ซ่อมระบบไฟ' }, '2026-12-16');
  assert.deepEqual([down.open, down.status, down.note], [false, 'maintenance', 'ซ่อมระบบไฟ']);
});

test('live status: open, closing soon, closed with next opening', () => {
  const s = defaultSchedule();
  assert.equal(liveStatus(s, at('2026-12-14', '10:00')).state, 'open');
  assert.equal(liveStatus(s, at('2026-12-14', '19:15')).state, 'closing_soon');
  const night = liveStatus(s, at('2026-12-14', '21:00'));
  assert.equal(night.state, 'closed');
  assert.deepEqual(night.next, { date: '2026-12-15', from: '08:00' });
  assert.equal(night.detail, 'เปิด พรุ่งนี้ 08:00 น.');
  assert.equal(liveStatus(s, at('2026-12-14', '07:00')).detail, 'เปิด 08:00 น.');
});

test('live status: overnight 24h runs are not "closing soon" at 23:30', () => {
  const s = { ...defaultSchedule(), weekly: normalizeWeek([1, 2, 3, 4, 5, 6, 7].map((weekday) => ({ weekday, mode: '24h' }))) };
  const live = liveStatus(s, at('2026-12-14', '23:30'));
  assert.equal(live.state, 'open');
  assert.equal(live.detail, 'เปิด 24 ชม.');
});

test('next opening skips closed exception days', () => {
  const s = { ...defaultSchedule(), overrides: [{ date: '2026-12-15', status: 'closed' }] };
  assert.deepEqual(nextOpening(s, at('2026-12-14', '21:00')), { date: '2026-12-16', from: '08:00' });
});

test('booking rule: slot must be inside the building hours', async () => {
  const { validateOpeningHours } = await import('../src/services/rules.js');
  const space = { building: 'หอสมุด', hours: { ...defaultSchedule(), overrides: [{ date: '2026-12-15', status: 'closed', note: 'วันหยุดราชการ' }] } };
  assert.doesNotThrow(() => validateOpeningHours(space, '2026-12-14', '08:00'));
  assert.throws(() => validateOpeningHours(space, '2026-12-14', '20:00'), (e) => e.status === 409 && /08:00–20:00/.test(e.message));
  assert.throws(() => validateOpeningHours(space, '2026-12-15', '10:00'), (e) => e.status === 409 && /วันหยุดราชการ/.test(e.message));
});

test('live status: maintenance shows its reason instead of a next opening', () => {
  const live = liveStatus({ ...defaultSchedule(), maintenance: 'ไฟฟ้าขัดข้อง' }, at('2026-12-14', '10:00'));
  assert.deepEqual([live.state, live.label, live.detail], ['closed', 'ปิดปรับปรุง', 'ไฟฟ้าขัดข้อง']);
});
