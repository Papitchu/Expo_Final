// Admin Portal access: the role guard used by every /api/admin route, on a real schema (PGlite).
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import express from 'express';
import { PGlite } from '@electric-sql/pglite';

process.env.DATABASE_URL ??= 'postgres://unused@127.0.0.1:1/unused'; // db.js needs it; never connected here
process.env.ADMIN_EMAILS = 'boss@mail.kmutt.ac.th';
process.env.STAFF_EMAILS = '"desk@mail.kmutt.ac.th"; other@mail.kmutt.ac.th';
const { roleGuard } = await import('../src/session.js');

let pg;
let server;
let base;
const ids = {};

before(async () => {
  pg = await PGlite.create();
  await pg.exec(fs.readFileSync(new URL('../scripts/schema.sql', import.meta.url), 'utf8'));
  // Everyone starts as a student: the guard must promote from ADMIN_EMAILS / STAFF_EMAILS itself.
  for (const name of ['boss', 'desk', 'kid']) {
    const { rows } = await pg.query(
      "INSERT INTO users (email, name, email_verified_at) VALUES ($1, $2, now()) RETURNING id",
      [`${name}@mail.kmutt.ac.th`, name]);
    ids[name] = rows[0].id;
  }
  const guard = roleGuard({ query: (text, params) => pg.query(text, params) });
  const app = express();
  app.use((req, res, next) => { req.session = { userId: ids[req.get('x-user')] }; next(); });
  app.get('/staff-area', guard('staff', 'admin'), (req, res) => res.json({ role: req.user.role }));
  app.get('/admin-area', guard('admin'), (req, res) => res.json({ role: req.user.role }));
  app.use((error, req, res, next) => res.status(500).json({ error: error.message }));
  server = app.listen(0);
  base = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  server?.close();
  await pg?.close();
});

const status = async (path, user) => (await fetch(base + path, { headers: user ? { 'x-user': user } : {} })).status;

test('admin (ADMIN_EMAILS) reaches staff and admin areas', async () => {
  assert.equal(await status('/staff-area', 'boss'), 200);
  assert.equal(await status('/admin-area', 'boss'), 200);
  const { rows } = await pg.query('SELECT role FROM users WHERE id = $1', [ids.boss]);
  assert.equal(rows[0].role, 'admin'); // promoted in the database, not just for this request
});

test('staff (STAFF_EMAILS, quoted and ;-separated) reaches staff area only', async () => {
  assert.equal(await status('/staff-area', 'desk'), 200);
  assert.equal(await status('/admin-area', 'desk'), 403);
});

test('student is blocked from both areas', async () => {
  assert.equal(await status('/staff-area', 'kid'), 403);
  assert.equal(await status('/admin-area', 'kid'), 403);
});

test('signed-out visitor gets 401', async () => {
  assert.equal(await status('/staff-area'), 401);
  assert.equal(await status('/admin-area'), 401);
});
