// Seat-session lifecycle rules (client/src/hooks/useSeatSessionLogic.ts): check-in window, breaks,
// check-out / re-entry, overstay, unattended seats and the monitor states. Pure functions only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  aggregateCapacity, bangkokMinuteOfDay, breakLengthMin, monitorOf, transition,
} from '../client/src/hooks/useSeatSessionLogic.ts';

const MIN = 60_000;
// 2026-12-14 09:00 Bangkok = 02:00 UTC.
const at = (hhmm) => {
  const [h, m] = hhmm.split(':').map(Number);
  return Date.UTC(2026, 11, 14, h - 7, m);
};
const booking = (over = {}) => ({ id: 'BK-1', seatId: 'A01', startAt: at('09:00'), endAt: at('11:00'), status: 'RESERVED', ...over });
const run = (s, steps) => steps.reduce((acc, [action, time]) => {
  const r = transition(acc.session, action, at(time));
  return { session: r.session, effects: [...acc.effects, ...r.effects], error: r.error };
}, { session: s, effects: [] });
const codes = (effects) => effects.filter((e) => e.type === 'VIOLATION').map((e) => e.code);
const released = (effects) => effects.some((e) => e.type === 'RELEASE');

test('Bangkok clock and meal-window break length (30 / 45 min)', () => {
  assert.equal(bangkokMinuteOfDay(at('11:30')), 11 * 60 + 30);
  assert.equal(breakLengthMin(at('10:00')), 30);
  assert.equal(breakLengthMin(at('11:30')), 45);
  assert.equal(breakLengthMin(at('13:29')), 45);
  assert.equal(breakLengthMin(at('13:30')), 30);
  assert.equal(breakLengthMin(at('17:00')), 45);
  assert.equal(breakLengthMin(at('19:00')), 30);
});

test('check-in within 15 minutes works; minute 15 is a no-show that frees the seat', () => {
  const ok = run(booking(), [[{ type: 'CHECK_IN' }, '09:14']]);
  assert.equal(ok.session.status, 'CHECKED_IN');

  const late = run(booking(), [[{ type: 'TICK' }, '09:15']]);
  assert.equal(late.session.status, 'CANCELLED');
  assert.equal(late.session.endReason, 'NO_SHOW');
  assert.deepEqual(codes(late.effects), ['NO_SHOW']);
  assert.ok(released(late.effects));

  const scanTooLate = run(booking(), [[{ type: 'CHECK_IN' }, '09:16']]);
  assert.equal(scanTooLate.session.status, 'CANCELLED');
  assert.ok(scanTooLate.error);
});

test('break: resume in time is free; overrunning auto-checks-out with OVERTIME_BREAK', () => {
  const resumed = run(booking(), [[{ type: 'CHECK_IN' }, '09:00'], [{ type: 'START_BREAK' }, '09:30'], [{ type: 'RESUME' }, '09:59']]);
  assert.equal(resumed.session.status, 'CHECKED_IN');
  assert.deepEqual(codes(resumed.effects), []);

  const over = run(booking(), [[{ type: 'CHECK_IN' }, '09:00'], [{ type: 'START_BREAK' }, '09:30'], [{ type: 'TICK' }, '10:00']]);
  assert.equal(over.session.status, 'COMPLETED');
  assert.deepEqual(codes(over.effects), ['OVERTIME_BREAK']);
  assert.ok(released(over.effects));
});

test('meal-window break lasts 45 minutes', () => {
  const s = booking({ startAt: at('11:00'), endAt: at('14:00') });
  const r = run(s, [[{ type: 'CHECK_IN' }, '11:00'], [{ type: 'START_BREAK' }, '12:00'], [{ type: 'TICK' }, '12:40']]);
  assert.equal(r.session.status, 'ON_BREAK');
  assert.equal(r.session.breakEndsAt, at('12:45'));
});

test('early check-out: COMPLETED, no penalty, seat free, immediate re-entry', () => {
  const r = run(booking(), [[{ type: 'CHECK_IN' }, '09:00'], [{ type: 'CHECK_OUT' }, '09:40']]);
  assert.equal(r.session.status, 'COMPLETED');
  assert.equal(r.session.endReason, 'CHECKED_OUT');
  assert.deepEqual(codes(r.effects), []);
  assert.ok(released(r.effects));
  assert.equal(monitorOf(r.session, at('09:40')).state, 'AVAILABLE');
  // No cooldown: a new booking for the same seat at once is accepted and checks in.
  const again = run(booking({ id: 'BK-2', startAt: at('09:40'), endAt: at('11:00') }), [[{ type: 'CHECK_IN' }, '09:41']]);
  assert.equal(again.session.status, 'CHECKED_IN');
});

test('overstay: warning 10 minutes before the end, auto check-out with OVERSTAY at the end', () => {
  const warned = run(booking(), [[{ type: 'CHECK_IN' }, '09:00'], [{ type: 'TICK' }, '10:50']]);
  assert.deepEqual(warned.effects.filter((e) => e.type === 'WARNING').map((e) => e.kind), ['OVERSTAY_SOON']);
  assert.equal(monitorOf(warned.session, at('10:50')).endingSoon, true);
  const twice = run(warned.session, [[{ type: 'TICK' }, '10:51']]);
  assert.equal(twice.effects.length, 0, 'warning fires once');

  const ended = run(warned.session, [[{ type: 'TICK' }, '11:00']]);
  assert.equal(ended.session.status, 'COMPLETED');
  assert.deepEqual(codes(ended.effects), ['OVERSTAY']);
  assert.ok(released(ended.effects));
});

test('away without Break: WARNING at 15 min, seat released with penalty at 20 min', () => {
  const s = run(booking(), [[{ type: 'CHECK_IN' }, '09:00'], [{ type: 'PRESENCE', present: false }, '09:10']]);
  assert.equal(monitorOf(s.session, at('09:24')).state, 'OCCUPIED');
  const warn = run(s.session, [[{ type: 'TICK' }, '09:25']]);
  assert.equal(monitorOf(warn.session, at('09:25')).state, 'WARNING');
  assert.deepEqual(warn.effects.map((e) => e.type), ['WARNING']);
  const back = run(warn.session, [[{ type: 'PRESENCE', present: true }, '09:27']]);
  assert.equal(monitorOf(back.session, at('09:27')).state, 'OCCUPIED');
  const gone = run(warn.session, [[{ type: 'TICK' }, '09:30']]);
  assert.deepEqual(codes(gone.effects), ['ABANDONED_SEAT']);
  assert.equal(monitorOf(gone.session, at('09:30')).state, 'AVAILABLE');
});

test('monitor states and free-seating aggregate', () => {
  const reserved = booking();
  const occupied = { ...booking({ id: 'b2' }), status: 'CHECKED_IN', checkedInAt: at('09:00') };
  const onBreak = { ...booking({ id: 'b3' }), status: 'ON_BREAK', breakEndsAt: at('09:40') };
  assert.equal(monitorOf(null, at('09:05')).state, 'AVAILABLE');
  assert.equal(monitorOf(reserved, at('09:05')).state, 'RESERVED');
  assert.equal(monitorOf(reserved, at('09:05')).remainingMs, 10 * MIN);
  assert.equal(monitorOf(occupied, at('09:05')).remainingMs, 115 * MIN);
  assert.equal(monitorOf(onBreak, at('09:10')).state, 'ON_BREAK');
  const sum = aggregateCapacity([reserved, occupied, onBreak], 100, at('09:10'));
  assert.equal(sum.label, '3/100 ที่นั่ง');
  assert.equal(sum.available, 97);
});

test('no lockouts: refused actions leave the session unchanged and never block later ones', () => {
  const s = booking();
  const r = transition(s, { type: 'CHECK_OUT' }, at('09:05'));
  assert.equal(r.session, s);
  assert.ok(r.error);
  assert.equal(transition(s, { type: 'CHECK_IN' }, at('09:06')).session.status, 'CHECKED_IN');
});

test('a self check-in hour stops being bookable when its check-in window closes', async () => {
  const { bookableUntil } = await import('../src/services/session.js');
  const { validateStillBookable } = await import('../src/services/rules.js');
  const lib = { category: 'library' };
  const room = { category: 'meeting' };
  const at = (hhmm) => new Date(`2026-12-13T${hhmm}:00+07:00`);
  assert.equal(bookableUntil(lib, '2026-12-13', '10:00').getTime(), at('10:15').getTime());
  assert.equal(bookableUntil(room, '2026-12-13', '10:00').getTime(), at('11:00').getTime());
  assert.doesNotThrow(() => validateStillBookable(lib, '2026-12-13', '10:00', at('10:14')));
  assert.throws(() => validateStillBookable(lib, '2026-12-13', '10:00', at('10:15')), (e) => e.status === 409);
  assert.doesNotThrow(() => validateStillBookable(room, '2026-12-13', '10:00', at('10:52')));
});

test('the scanner accepts the BK- id printed under the pass QR', async () => {
  const { scanMatches } = await import('../client/src/utils/session.ts');
  const b = { id: 'BK-8112E619', checkinCode: 'zLRmfeFH6-gcMxsP', seatId: 'F01', spaceId: 'lib-x' };
  assert.equal(scanMatches('bk-8112e619 ', b), true);
  assert.equal(scanMatches('zLRmfeFH6-gcMxsP', b), true);
  assert.equal(scanMatches('F01', b, 'LIB-F3-F01'), true);
  assert.equal(scanMatches('LIB-F3-F01', b, 'LIB-F3-F01'), true);
  assert.equal(scanMatches('BK-00000000', b), false);
  assert.equal(scanMatches('lib-x', b), false); // has a seat: the space code alone is not enough
});
