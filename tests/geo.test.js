import assert from 'node:assert/strict';
import { test } from 'node:test';
import { groupByBuilding } from '../client/src/utils/density.js';
import { buildingPosition, fromPlan, parseLatLng, planFrame, roundCoord, toPlan } from '../client/src/utils/geo.js';

test('plan projection round-trips a click back to the same coordinates', () => {
  for (const [w, h] of [[800, 500], [360, 480], [1200, 300]]) {
    const frame = planFrame([{ lat: 13.65155, lng: 100.49395 }], w, h);
    for (const p of [{ lat: 13.65155, lng: 100.49395 }, { lat: 13.6498, lng: 100.4941 }, { lat: 13.6521, lng: 100.4947 }]) {
      const { x, y } = toPlan(p, frame);
      assert.deepEqual(fromPlan(x, y, frame), { lat: roundCoord(p.lat), lng: roundCoord(p.lng) });
    }
  }
});

test('plan uses the same metres per pixel on both axes (no stretching)', () => {
  const frame = planFrame([], 900, 300);
  const origin = toPlan({ lat: 13.65, lng: 100.494 }, frame);
  const north = toPlan({ lat: 13.65 + 100 / 111_320, lng: 100.494 }, frame); // 100 m north
  const east = toPlan({ lat: 13.65, lng: 100.494 + 100 / (111_320 * Math.cos((frame.centerLat * Math.PI) / 180)) }, frame);
  assert.ok(Math.abs((origin.y - north.y) - (east.x - origin.x)) < 0.01);
  assert.ok(north.y < origin.y, 'north is up');
});

test('one building moving does not move the others on the plan', () => {
  const a = { lat: 13.6515, lng: 100.4939 };
  const before = planFrame([a, { lat: 13.6505, lng: 100.4952 }], 800, 500);
  const after = planFrame([a, { lat: 13.6510, lng: 100.4945 }], 800, 500);
  assert.deepEqual(toPlan(a, before), toPlan(a, after));
});

test('building pins use the building coordinates, falling back to its areas', () => {
  assert.deepEqual(buildingPosition({ lat: 13.65, lng: 100.49 }, [{ lat: 1, lng: 2 }]), { lat: 13.65, lng: 100.49 });
  assert.deepEqual(buildingPosition({ lat: null, lng: null }, [{ lat: 13.6, lng: 100.4 }, { lat: 13.8, lng: 100.6 }]), { lat: 13.7, lng: 100.5 });
  assert.equal(buildingPosition({}, []), null);
  const space = (id, lat, lng) => ({ id, building: 'B', buildingLat: 13.652, buildingLng: 100.4947, lat, lng, activeCount: 0, capacity: 10 });
  const [b] = groupByBuilding([space('x', 13.6, 100.4), space('y', 13.7, 100.5)]);
  assert.equal(b.lat, 13.652);
  assert.equal(b.lng, 100.4947);
});

test('coordinate inputs: both blank, both valid, or invalid', () => {
  assert.deepEqual(parseLatLng('13.651550', ' 100.49395 '), { lat: 13.65155, lng: 100.49395 });
  assert.equal(parseLatLng('', '100.4'), null);
  assert.equal(parseLatLng('95', '100'), null);
  assert.equal(parseLatLng('13.6a', '100'), null);
});
