// Continuous time range ⇄ fixed 1-hour slots (client/src/utils/slotRange.ts).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { busyRanges, firstFreeRange, mergeSlots, rangeBookable, slotsInRange } from '../client/src/utils/slotRange.ts';

const slots = [
  { slot: '08:00', remaining: 0, takenSeats: ['A01'] },
  { slot: '09:00', remaining: 3, takenSeats: ['A02'] },
  { slot: '10:00', remaining: 2, takenSeats: ['A03'] },
  { slot: '11:00', remaining: 5, past: true },
  { slot: '12:00', remaining: 5 },
];
const none = new Set();

test('a range of whole hours maps to consecutive slots', () => {
  assert.deepEqual(slotsInRange({ start: 540, end: 720 }), ['09:00', '10:00', '11:00']);
  assert.deepEqual(slotsInRange(null), []);
});

test('busy ranges merge full, past and held hours', () => {
  assert.deepEqual(busyRanges(slots, new Set(['10:00'])), [{ start: 480, end: 540 }, { start: 600, end: 720 }]);
});

test('first free hour and bookability', () => {
  assert.deepEqual(firstFreeRange(slots, none), { start: 540, end: 600 });
  assert.equal(rangeBookable({ start: 540, end: 660 }, slots, none), true);
  assert.equal(rangeBookable({ start: 540, end: 720 }, slots, none), false); // 11:00 is past
});

test('a multi-hour range needs a seat free in every hour', () => {
  assert.deepEqual(mergeSlots(slots, ['09:00', '10:00']), { slot: '09:00', remaining: 2, past: false, takenSeats: ['A02', 'A03'] });
  assert.equal(mergeSlots(slots, ['09:00', '13:00']), undefined);
});
