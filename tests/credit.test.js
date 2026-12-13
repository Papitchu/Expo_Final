import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CREDIT_POLICY, scoreFrom } from '../src/services/credit.js';
import { SETTING_DEFAULTS, updateSettings } from '../src/services/settings.js';

const at = (iso) => new Date(iso);
const now = at('2026-12-11T12:00:00Z');
const { noShow, lateCancel, completed } = CREDIT_POLICY.points;

test('scoreFrom: no history is 100 / normal', () => {
  assert.deepEqual(scoreFrom([], now), { score: 100, tier: 'normal', suspendedUntil: null });
});

test('scoreFrom: capped at 100, penalties lower the tier to limited', () => {
  const events = [
    { at: at('2026-12-01T00:00:00Z'), points: completed },
    ...Array.from({ length: 4 }, (_, i) => ({ at: at(`2026-12-0${i + 2}T00:00:00Z`), points: noShow })),
  ];
  assert.equal(scoreFrom(events, now).score, 60);
  assert.equal(scoreFrom(events, now).tier, 'limited');
});

test('scoreFrom: below 40 suspends for 7 days, then resets to 50', () => {
  const events = Array.from({ length: 7 }, (_, i) => ({ at: at(`2026-12-0${i + 1}T00:00:00Z`), points: noShow }));
  const during = scoreFrom(events, at('2026-12-08T00:00:00Z'));
  assert.equal(during.tier, 'suspended');
  assert.equal(during.score, 30);
  assert.equal(during.suspendedUntil.toISOString(), '2026-12-14T00:00:00.000Z');
  const after = scoreFrom(events, at('2026-12-15T00:00:00Z'));
  assert.deepEqual(after, { score: CREDIT_POLICY.resetScore, tier: 'limited', suspendedUntil: null });
});

test('scoreFrom: late cancel costs points', () => {
  assert.equal(scoreFrom([{ at: now, points: lateCancel }], now).score, 97);
});

test('updateSettings: refuses unknown keys and wrong types, saves known ones', async () => {
  const calls = [];
  const db = { query: async (sql, params) => (calls.push(params), { rows: sql.startsWith('SELECT') ? [{ key: 'credit_score_enabled', value: false }] : [] }) };
  assert.ok((await updateSettings(db, { nope: true }, 1)).error);
  assert.ok((await updateSettings(db, { credit_score_enabled: 'no' }, 1)).error);
  assert.ok((await updateSettings(db, {}, 1)).error);
  assert.ok((await updateSettings(db, { checkin_window_min: 99 }, 1)).error, 'out of range');
  assert.equal(calls.length, 0, 'nothing is read or written for a refused change');
  // The mock database holds credit_score_enabled = false; switching it on writes it and logs it.
  await updateSettings(db, { credit_score_enabled: true }, 1);
  assert.deepEqual(calls.find((p) => p?.[0] === 'credit_score_enabled' && p.length === 3), ['credit_score_enabled', 'true', 1]);
  assert.deepEqual(calls.find((p) => p?.length === 4), ['credit_score_enabled', 'false', 'true', 1]);
  // Saving the value it already has writes nothing.
  calls.length = 0;
  const same = await updateSettings(db, { credit_score_enabled: false }, 1);
  assert.deepEqual(same.settings, { ...SETTING_DEFAULTS, credit_score_enabled: false });
  assert.ok(calls.every((p) => p?.length !== 3 && p?.length !== 4));
});
