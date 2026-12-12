// Booking-rule checks. Run with: npm test (no database needed — the rules are pure functions).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  checkinClosed,
  configuredRole,
  describeRules,
  headcountLimits,
  isKmuttEmail,
  validateCapacity,
  validateCheckinOpen,
  validateDateAndSlot,
  validateJoin,
  validateStaffCheckin,
} from '../src/services/rules.js';
import { sniffImageType } from '../src/services/images.js';
import { addDays, currentSlot, todayBangkok } from '../src/dates.js';

const rejects = (fn, status) => assert.throws(fn, (error) => error.status === status);

test('library: one user per seat per slot', () => {
  const library = { category: 'library', seats: ['A1', 'A2'], capacity: 2 };
  assert.doesNotThrow(() => validateCapacity(library, [{ seatLabel: 'A1' }], 'A2'));
  rejects(() => validateCapacity(library, [{ seatLabel: 'A1' }], 'A1'), 409);
  rejects(() => validateCapacity(library, [], undefined), 400);
  rejects(() => validateCapacity(library, [], 'Z9'), 400);
});

test('co-working: individual bookings up to capacity', () => {
  const coworking = { category: 'coworking', capacity: 2 };
  assert.doesNotThrow(() => validateCapacity(coworking, [{}], undefined));
  rejects(() => validateCapacity(coworking, [{}, {}], undefined), 409);
});

test('meeting room: whole room per slot', () => {
  const meeting = { category: 'meeting', capacity: 8, minGroupSize: 3 };
  assert.doesNotThrow(() => validateCapacity(meeting, [], undefined));
  rejects(() => validateCapacity(meeting, [{}], undefined), 409);
});

test('meeting invite: join, duplicate, full, expired', () => {
  const now = new Date('2026-11-17T03:00:00Z');
  const booking = {
    status: 'pending_group',
    inviteExpiresAt: new Date(now.getTime() + 15 * 60 * 1000).toISOString(),
    participants: [1],
    space: { capacity: 3 },
  };
  assert.doesNotThrow(() => validateJoin(booking, 2, now));
  rejects(() => validateJoin(booking, 1, now), 409);
  rejects(() => validateJoin({ ...booking, participants: [1, 2, 3] }, 4, now), 409);
  rejects(() => validateJoin(booking, 2, new Date(now.getTime() + 16 * 60 * 1000)), 410);
  rejects(() => validateJoin({ ...booking, status: 'confirmed' }, 2, now), 404);
  rejects(() => validateJoin(null, 2, now), 404);
});

test('date/slot: 7-day window, real slots, not in the past', () => {
  const now = new Date('2026-11-17T03:30:00Z'); // 10:30 Bangkok
  const today = todayBangkok(now);
  assert.equal(currentSlot(now), '10:00');
  assert.doesNotThrow(() => validateDateAndSlot(today, '10:00', now)); // current slot still open
  assert.doesNotThrow(() => validateDateAndSlot(addDays(today, 7), '08:00', now));
  rejects(() => validateDateAndSlot(today, '09:00', now), 400); // already over
  rejects(() => validateDateAndSlot(addDays(today, 8), '08:00', now), 400);
  rejects(() => validateDateAndSlot(today, '24:00', now), 400); // not a slot
  rejects(() => validateDateAndSlot(today, '10:30', now), 400); // slots start on the hour
  rejects(() => validateDateAndSlot('2026-02-30', '10:00', now), 400);
});

test('self check-in spaces stop taking bookings for an hour once its check-in window closes', () => {
  const lib = { category: 'library' };
  const room = { category: 'meeting' };
  const at = (hhmm) => new Date(`2026-11-17T${hhmm}:00+07:00`);
  assert.equal(checkinClosed(lib, '2026-11-17', '10:00', at('09:55')), false); // before it starts
  assert.equal(checkinClosed(lib, '2026-11-17', '10:00', at('10:14')), false); // still inside the window
  assert.equal(checkinClosed(lib, '2026-11-17', '10:00', at('10:15')), true);  // window closed
  assert.equal(checkinClosed(lib, '2026-11-17', '11:00', at('10:15')), false); // the next hour is fine
  assert.equal(checkinClosed({ category: 'coworking' }, '2026-11-17', '10:00', at('10:40')), true);
  // Meeting rooms: staff check in by QR for the whole hour.
  assert.equal(checkinClosed(room, '2026-11-17', '10:00', at('10:40')), false);
  assert.doesNotThrow(() => validateCheckinOpen(lib, '2026-11-17', '10:00', at('10:14')));
  rejects(() => validateCheckinOpen(lib, '2026-11-17', '10:00', at('10:20')), 409);
  assert.doesNotThrow(() => validateCheckinOpen(room, '2026-11-17', '10:00', at('10:20')));
});

test('login: only @mail.kmutt.ac.th addresses', () => {
  assert.equal(isKmuttEmail('somchai.j@mail.kmutt.ac.th'), true);
  assert.equal(isKmuttEmail('  Somchai.J@MAIL.KMUTT.AC.TH '), true);
  assert.equal(isKmuttEmail('someone@gmail.com'), false);
  assert.equal(isKmuttEmail('someone@kmutt.ac.th'), false); // staff domain, not student mail
  assert.equal(isKmuttEmail('a@mail.kmutt.ac.th.evil.com'), false);
  assert.equal(isKmuttEmail('a@evilmail.kmutt.ac.th'), false);
  assert.equal(isKmuttEmail('@mail.kmutt.ac.th'), false);
  assert.equal(isKmuttEmail(undefined), false);
});

test('roles from ADMIN_EMAILS / STAFF_EMAILS', () => {
  const env = { ADMIN_EMAILS: 'Boss@mail.kmutt.ac.th, other@mail.kmutt.ac.th', STAFF_EMAILS: 'desk@mail.kmutt.ac.th' };
  assert.equal(configuredRole('boss@mail.kmutt.ac.th', env), 'admin');
  assert.equal(configuredRole('desk@mail.kmutt.ac.th', env), 'staff');
  assert.equal(configuredRole('student@mail.kmutt.ac.th', env), null);
  assert.equal(configuredRole('student@mail.kmutt.ac.th', {}), null);
});

test('staff QR check-in: status, window and member count', () => {
  const now = new Date('2026-11-17T03:05:00Z');
  const window = { opensAt: new Date('2026-11-17T02:50:00Z'), endsAt: new Date('2026-11-17T04:00:00Z'), now };
  const meeting = {
    status: 'confirmed', category: 'meeting', expectedMembers: 4, space: { minGroupSize: 3, capacity: 6 },
  };
  assert.deepEqual(headcountLimits(meeting), { min: 3, max: 6 });
  assert.doesNotThrow(() => validateStaffCheckin(meeting, 3, window));
  assert.doesNotThrow(() => validateStaffCheckin(meeting, 6, window));
  rejects(() => validateStaffCheckin(meeting, 2, window), 422); // not enough people
  rejects(() => validateStaffCheckin(meeting, 7, window), 422); // more than the room holds
  rejects(() => validateStaffCheckin(meeting, 0, window), 400);
  rejects(() => validateStaffCheckin(meeting, 3.5, window), 400);
  rejects(() => validateStaffCheckin({ ...meeting, status: 'checked_in' }, 3, window), 409);
  rejects(() => validateStaffCheckin({ ...meeting, status: 'pending_group' }, 3, window), 409);
  rejects(() => validateStaffCheckin(meeting, 3, { ...window, now: new Date('2026-11-17T02:49:00Z') }), 409);
  rejects(() => validateStaffCheckin(meeting, 3, { ...window, now: window.endsAt }), 409);
  rejects(() => validateStaffCheckin(null, 3, window), 404);

  const seat = { status: 'confirmed', category: 'library', expectedMembers: 1, space: { capacity: 12 } };
  assert.doesNotThrow(() => validateStaffCheckin(seat, 1, window));
  rejects(() => validateStaffCheckin(seat, 2, window), 422);
});

test('image uploads: real type from the file bytes', () => {
  const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
  const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]);
  const webp = Buffer.from('RIFF\0\0\0\0WEBPVP8 ', 'binary');
  assert.equal(sniffImageType(png), 'image/png');
  assert.equal(sniffImageType(jpeg), 'image/jpeg');
  assert.equal(sniffImageType(webp), 'image/webp');
  assert.equal(sniffImageType(Buffer.from('<svg onload=alert(1)>')), null);
  assert.equal(sniffImageType(Buffer.from('GIF89a......')), null);
  assert.equal(sniffImageType('not a buffer'), null);
});

test('role lists tolerate quotes, spaces and other separators pasted into the dashboard', () => {
  const env = { ADMIN_EMAILS: '"Boss@mail.kmutt.ac.th" ; desk2@mail.kmutt.ac.th', STAFF_EMAILS: "'desk@mail.kmutt.ac.th'\nother@mail.kmutt.ac.th" };
  assert.equal(configuredRole('boss@mail.kmutt.ac.th', env), 'admin');
  assert.equal(configuredRole('desk2@mail.kmutt.ac.th', env), 'admin');
  assert.equal(configuredRole('desk@mail.kmutt.ac.th', env), 'staff');
  assert.equal(configuredRole('other@mail.kmutt.ac.th', env), 'staff');
});

test('meeting minimum is admin-configurable: 0 or 1 means no group requirement', async () => {
  const { groupMinimum, needsGroup } = await import('../shared/spaceOptions.js');
  assert.equal(groupMinimum({ minGroupSize: 0 }), 0);
  assert.equal(groupMinimum({ minGroupSize: 1 }), 1);
  assert.equal(groupMinimum({}), 3); // unset keeps the old default
  assert.equal(needsGroup({ minGroupSize: 0 }), false);
  assert.equal(needsGroup({ minGroupSize: 1 }), false);
  assert.equal(needsGroup({ minGroupSize: 2 }), true);
  const room = (n) => ({ status: 'confirmed', category: 'meeting', expectedMembers: 1, space: { minGroupSize: n, capacity: 6 } });
  assert.deepEqual(headcountLimits(room(0)), { min: 1, max: 6 }); // someone still has to show up
  assert.deepEqual(headcountLimits(room(1)), { min: 1, max: 6 });
  assert.match(describeRules({ category: 'meeting', minGroupSize: 0, capacity: 6 })[0], /ไม่กำหนดจำนวนผู้ใช้ขั้นต่ำ/);
});
