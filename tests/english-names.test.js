// English display names for buildings and spaces, through the real admin and spaces routers
// on an in-memory PGlite database (the pg pool is pointed at it before any route runs).
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import express from 'express';
import { PGlite } from '@electric-sql/pglite';

process.env.DATABASE_URL ??= 'postgres://unused@127.0.0.1:1/unused'; // the pool is replaced below
process.env.ADMIN_EMAILS = 'boss@mail.kmutt.ac.th';
process.env.STAFF_EMAILS = '';
const { pool } = await import('../src/db.js');
const { adminRouter } = await import('../src/routes/admin.js');
const { spacesRouter } = await import('../src/routes/spaces.js');
const { bookingsForUser } = await import('../src/services/data.js');
const { HttpError } = await import('../src/http.js');

let pg;
let server;
let base;
const ids = {};

before(async () => {
  pg = await PGlite.create();
  await pg.exec(fs.readFileSync(new URL('../scripts/schema.sql', import.meta.url), 'utf8'));
  // Route every pool call to PGlite (one connection, so transactions run in order).
  pool.query = (text, params) => pg.query(text, params);
  pool.connect = async () => ({ query: (text, params) => pg.query(text, params), release() {} });
  for (const name of ['boss', 'kid']) {
    const { rows } = await pg.query(
      'INSERT INTO users (email, name, email_verified_at) VALUES ($1, $2, now()) RETURNING id',
      [`${name}@mail.kmutt.ac.th`, name]);
    ids[name] = rows[0].id;
  }
  const app = express();
  app.use(express.json());
  app.use((req, res, next) => { req.session = { userId: ids[req.get('x-user')] }; next(); });
  app.use('/api/spaces', spacesRouter);
  app.use('/api/admin', adminRouter);
  app.use((error, req, res, next) => {
    if (error instanceof HttpError) return res.status(error.status).json({ error: error.message });
    res.status(500).json({ error: error.message });
  });
  server = app.listen(0);
  base = `http://127.0.0.1:${server.address().port}/api`;
});

after(async () => {
  server?.close();
  await pg?.close();
});

async function call(method, path, body, user = 'boss') {
  const res = await fetch(base + path, {
    method,
    headers: { 'content-type': 'application/json', 'x-user': user },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: res.status, body: await res.json() };
}

const catalog = async () => (await call('GET', '/admin/catalog')).body;

test('the migration adds nullable name_en columns and is safe to re-run', async () => {
  await pg.exec(fs.readFileSync(new URL('../scripts/schema.sql', import.meta.url), 'utf8'));
  const { rows } = await pg.query(
    `SELECT table_name, is_nullable FROM information_schema.columns
     WHERE column_name = 'name_en' AND table_name IN ('buildings', 'spaces') ORDER BY table_name`);
  assert.deepEqual(rows, [{ table_name: 'buildings', is_nullable: 'YES' }, { table_name: 'spaces', is_nullable: 'YES' }]);
});

test('buildings: create and edit the English name; empty clears it', async () => {
  const made = await call('POST', '/admin/buildings', { name: 'หอสมุด', nameEn: '  Central Library  ', lat: 13.65, lng: 100.49 });
  assert.equal(made.status, 201);
  ids.lib = made.body.id;
  let b = (await catalog()).buildings.find((x) => x.id === ids.lib);
  assert.equal(b.nameEn, 'Central Library', 'trimmed');

  // A PATCH without nameEn keeps it.
  assert.equal((await call('PATCH', `/admin/buildings/${ids.lib}`, { description: 'ชั้น 1–4' })).status, 200);
  b = (await catalog()).buildings.find((x) => x.id === ids.lib);
  assert.equal(b.nameEn, 'Central Library');

  assert.equal((await call('PATCH', `/admin/buildings/${ids.lib}`, { nameEn: '' })).status, 200);
  b = (await catalog()).buildings.find((x) => x.id === ids.lib);
  assert.equal(b.nameEn, null, 'empty → null, the app falls back to the Thai name');

  await call('PATCH', `/admin/buildings/${ids.lib}`, { nameEn: 'KMUTT Library' });
  const tooLong = await call('PATCH', `/admin/buildings/${ids.lib}`, { nameEn: 'x'.repeat(121) });
  assert.equal(tooLong.status, 400);
  assert.equal((await catalog()).buildings.find((x) => x.id === ids.lib).nameEn, 'KMUTT Library');
});

test('a building without an English name is still created', async () => {
  const made = await call('POST', '/admin/buildings', { name: 'อาคารเรียนรวม 2' });
  assert.equal(made.status, 201);
  ids.cb2 = made.body.id;
  assert.equal((await catalog()).buildings.find((x) => x.id === ids.cb2).nameEn, null);
});

test('spaces: create and edit the English name; catalog and /api/spaces carry both names', async () => {
  const made = await call('POST', '/admin/spaces', {
    buildingId: ids.lib, name: 'ห้องอ่านหนังสือกลาง', nameEn: 'Main Reading Room', floor: 'ชั้น 2',
    category: 'library', seats: { prefix: 'A', count: 4 },
  });
  assert.equal(made.status, 201, JSON.stringify(made.body));
  ids.space = made.body.id;
  const quiet = await call('POST', '/admin/spaces', {
    buildingId: ids.cb2, name: 'โซนเงียบ', floor: 'ชั้น 4', category: 'library', seats: { prefix: 'Q', count: 2 },
  });
  ids.quiet = quiet.body.id;

  let s = (await catalog()).spaces.find((x) => x.id === ids.space);
  assert.deepEqual([s.name, s.nameEn, s.building, s.buildingEn], ['ห้องอ่านหนังสือกลาง', 'Main Reading Room', 'หอสมุด', 'KMUTT Library']);

  const list = (await call('GET', '/spaces', undefined, 'kid')).body.spaces;
  const main = list.find((x) => x.id === ids.space);
  assert.deepEqual([main.nameEn, main.buildingEn], ['Main Reading Room', 'KMUTT Library']);
  const q = list.find((x) => x.id === ids.quiet);
  assert.deepEqual([q.name, q.nameEn, q.buildingEn], ['โซนเงียบ', null, null], 'no English names → null, never blank');

  const one = (await call('GET', `/spaces/${ids.space}`, undefined, 'kid')).body.space;
  assert.equal(one.nameEn, 'Main Reading Room');

  assert.equal((await call('PATCH', `/admin/spaces/${ids.space}`, { nameEn: 'Central Reading Room' })).status, 200);
  assert.equal((await call('PATCH', `/admin/spaces/${ids.space}`, { floor: 'ชั้น 3' })).status, 200, 'PATCH without nameEn');
  s = (await catalog()).spaces.find((x) => x.id === ids.space);
  assert.deepEqual([s.nameEn, s.floor], ['Central Reading Room', 'ชั้น 3']);

  // Moving the space to another building follows that building's English name (or none).
  await call('PATCH', `/admin/spaces/${ids.space}`, { buildingId: ids.cb2 });
  s = (await catalog()).spaces.find((x) => x.id === ids.space);
  assert.deepEqual([s.building, s.buildingEn], ['อาคารเรียนรวม 2', null]);
  await call('PATCH', `/admin/spaces/${ids.space}`, { buildingId: ids.lib });
});

test('renaming a building in English shows up on its spaces and bookings at once', async () => {
  await call('PATCH', `/admin/buildings/${ids.lib}`, { nameEn: 'Library' });
  const space = (await call('GET', `/spaces/${ids.space}`, undefined, 'kid')).body.space;
  assert.equal(space.buildingEn, 'Library');

  const { rows } = await pg.query(
    `INSERT INTO bookings (id, owner_id, space_id, booking_date, slot, status)
     VALUES ('BK-EN000001', $1, $2, '2026-12-20', '10:00', 'confirmed') RETURNING id`, [ids.kid, ids.space]);
  await pg.query('INSERT INTO booking_participants (booking_id, user_id) VALUES ($1, $2)', [rows[0].id, ids.kid]);
  const [booking] = await bookingsForUser({ query: (t, p) => pg.query(t, p) }, ids.kid);
  assert.deepEqual([booking.space.nameEn, booking.space.buildingEn], ['Central Reading Room', 'Library']);
});

test('students cannot write English names', async () => {
  const res = await call('PATCH', `/admin/spaces/${ids.space}`, { nameEn: 'Hacked' }, 'kid');
  assert.equal(res.status, 403);
});
