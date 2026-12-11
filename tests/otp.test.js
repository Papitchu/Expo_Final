// Email OTP: hashing, cooldown, attempt limit, expiry, and the sign-up / password-reset flows over
// HTTP. Runs the real schema on an in-process Postgres (PGlite), so no database server is needed.
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import bcrypt from 'bcryptjs';
import express from 'express';
import { PGlite } from '@electric-sql/pglite';
import { HttpError } from '../src/http.js';
import { createOtpRouter } from '../src/routes/otp.js';
import { OTP_POLICY, codesMatch, generateCode, hashCode } from '../src/services/otp.js';

const SECRET = 'test-secret';
const schema = fs.readFileSync(new URL('../scripts/schema.sql', import.meta.url), 'utf8');

let pg;
let server;
let base;
const mail = []; // { to, code, purpose } | { to, exists: true }
const sessions = new Map();

before(async () => {
  pg = await PGlite.create();
  await pg.exec(schema);
  const db = {
    query: (text, params) => pg.query(text, params),
    transaction: (fn) => pg.transaction((tx) => fn({ query: (text, params) => tx.query(text, params) })),
  };
  const mailer = {
    sendOtpEmail: async (to, code, purpose) => void mail.push({ to, code, purpose }),
    sendAccountExistsEmail: async (to) => void mail.push({ to, exists: true }),
  };
  const app = express();
  app.use(express.json());
  // One session object per test client (header), standing in for cookie-session.
  app.use((req, res, next) => {
    const id = req.get('x-client') ?? 'anon';
    if (!sessions.has(id)) sessions.set(id, {});
    req.session = sessions.get(id);
    next();
  });
  app.use('/api/auth', createOtpRouter({ db, mailer, secret: () => SECRET }));
  // eslint-disable-next-line no-unused-vars
  app.use((error, req, res, next) => {
    if (error instanceof HttpError) return res.status(error.status).json({ ...error.extra, error: error.message });
    res.status(500).json({ error: error.message });
  });
  await new Promise((resolve) => {
    server = app.listen(0, '127.0.0.1', resolve);
  });
  base = `http://127.0.0.1:${server.address().port}/api/auth`;
});

after(async () => {
  server?.close();
  await pg?.close();
});

async function post(path, body, client = 'anon') {
  const res = await fetch(base + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-client': client },
    body: JSON.stringify(body),
  });
  return { status: res.status, body: await res.json() };
}

const lastCode = (to) => mail.findLast((m) => m.to === to && m.code)?.code;
const wrongCode = (code) => String((Number(code) + 1) % 1_000_000).padStart(6, '0');
const row = async (email, purpose) =>
  (await pg.query('SELECT * FROM otp_verifications WHERE email = $1 AND purpose = $2 ORDER BY id DESC LIMIT 1', [email, purpose])).rows[0];

test('codes: 6 digits, hashed with HMAC, compared in constant time', () => {
  for (let i = 0; i < 50; i++) assert.match(generateCode(), /^\d{6}$/);
  const h = hashCode(SECRET, 'register', 'a@mail.kmutt.ac.th', '123456');
  assert.equal(h.length, 64);
  assert.equal(h, hashCode(SECRET, 'register', 'a@mail.kmutt.ac.th', '123456'));
  assert.notEqual(h, hashCode(SECRET, 'reset_password', 'a@mail.kmutt.ac.th', '123456'), 'purpose is part of the hash');
  assert.ok(codesMatch(h, h));
  assert.ok(!codesMatch(h, hashCode(SECRET, 'register', 'a@mail.kmutt.ac.th', '123457')));
  assert.ok(!codesMatch(h, 'zz'));
});

test('register: request → wrong code → right code creates a verified account and signs in', async () => {
  const email = 'reg1@mail.kmutt.ac.th';
  const sent = await post('/register/request', { name: 'Reg One', email, password: 'longpass1' });
  assert.equal(sent.status, 200);
  assert.equal(sent.body.expiresInSec, OTP_POLICY.ttlMinutes * 60);
  const code = lastCode(email);
  assert.match(code, /^\d{6}$/);

  const stored = await row(email, 'register');
  assert.notEqual(stored.code_hash, code, 'the code is never stored');
  assert.ok(await bcrypt.compare('longpass1', stored.pending_password_hash));
  assert.equal((await pg.query('SELECT 1 FROM users WHERE email = $1', [email])).rows.length, 0, 'no account before verification');

  const wrong = await post('/register/verify', { email, code: wrongCode(code) }, 'c1');
  assert.equal(wrong.status, 400);
  assert.equal(wrong.body.code, 'otp_invalid');
  assert.equal(wrong.body.attemptsLeft, OTP_POLICY.maxAttempts - 1);

  const ok = await post('/register/verify', { email, code }, 'c1');
  assert.equal(ok.status, 201);
  assert.equal(ok.body.user.email, email);
  assert.equal(ok.body.user.name, 'Reg One');
  assert.equal(sessions.get('c1').userId, ok.body.user.id);
  const user = (await pg.query('SELECT email_verified_at FROM users WHERE email = $1', [email])).rows[0];
  assert.ok(user.email_verified_at);

  const reuse = await post('/register/verify', { email, code }, 'c1');
  assert.equal(reuse.body.code, 'otp_missing', 'a code works once');
});

test('register: rejects non-KMUTT email and short passwords', async () => {
  assert.equal((await post('/register/request', { name: 'X', email: 'x@gmail.com', password: 'longpass1' })).body.code, 'invalid_email');
  assert.equal((await post('/register/request', { name: 'X', email: 'x@mail.kmutt.ac.th', password: 'short' })).body.code, 'weak_password');
});

test('cooldown: a second request inside 60 s is refused with retryAfter', async () => {
  const email = 'cool@mail.kmutt.ac.th';
  assert.equal((await post('/register/request', { name: 'C', email, password: 'longpass1' })).status, 200);
  const again = await post('/register/request', { name: 'C', email, password: 'longpass1' });
  assert.equal(again.status, 429);
  assert.equal(again.body.code, 'otp_cooldown');
  assert.ok(again.body.retryAfter > 0 && again.body.retryAfter <= OTP_POLICY.cooldownSeconds);

  // After the cooldown a resend replaces the code and resets attempts.
  await pg.query(`UPDATE otp_verifications SET last_sent_at = now() - interval '61 seconds', attempts = 3 WHERE email = $1`, [email]);
  assert.equal((await post('/register/request', { name: 'C', email, password: 'longpass1' })).status, 200);
  const r = await row(email, 'register');
  assert.equal(r.resend_count, 1);
  assert.equal(r.attempts, 0);
});

test('hourly limit: the 6th send for one email within an hour is refused', async () => {
  const email = 'busy@mail.kmutt.ac.th';
  for (let i = 0; i < OTP_POLICY.maxSendsPerEmailPerHour; i++) {
    await pg.query('INSERT INTO otp_send_log (email, ip) VALUES ($1, $2)', [email, `10.0.0.${i}`]);
  }
  const res = await post('/register/request', { name: 'B', email, password: 'longpass1' });
  assert.equal(res.status, 429);
  assert.equal(res.body.code, 'otp_rate_limited');
});

test('attempt limit: 5 wrong codes lock it, even the right code then fails', async () => {
  const email = 'lock@mail.kmutt.ac.th';
  await post('/register/request', { name: 'L', email, password: 'longpass1' });
  const code = lastCode(email);
  let res;
  for (let i = 0; i < OTP_POLICY.maxAttempts; i++) res = await post('/register/verify', { email, code: wrongCode(code) });
  assert.equal(res.status, 429);
  assert.equal(res.body.code, 'otp_locked');
  const right = await post('/register/verify', { email, code });
  assert.equal(right.body.code, 'otp_locked');
  assert.equal((await pg.query('SELECT 1 FROM users WHERE email = $1', [email])).rows.length, 0);
});

test('expiry: a code past its 10-minute TTL is refused', async () => {
  const email = 'late@mail.kmutt.ac.th';
  await post('/register/request', { name: 'T', email, password: 'longpass1' });
  await pg.query(`UPDATE otp_verifications SET expires_at = now() - interval '1 second' WHERE email = $1`, [email]);
  const res = await post('/register/verify', { email, code: lastCode(email) });
  assert.equal(res.body.code, 'otp_expired');
});

test('register for an existing account: same answer, a notice instead of a code', async () => {
  const email = 'have@mail.kmutt.ac.th';
  await pg.query(`INSERT INTO users (email, name, password_hash, email_verified_at) VALUES ($1, 'H', 'x', now())`, [email]);
  const res = await post('/register/request', { name: 'H', email, password: 'longpass1' });
  assert.equal(res.status, 200);
  assert.deepEqual(mail.at(-1), { to: email, exists: true });
  assert.equal(await row(email, 'register'), undefined);
});

test('forgot: uniform answer; reset changes the password and signs in', async () => {
  const unknown = await post('/password/forgot', { email: 'nobody@mail.kmutt.ac.th' });
  const email = 'forgot@mail.kmutt.ac.th';
  await pg.query(
    `INSERT INTO users (email, name, password_hash, email_verified_at) VALUES ($1, 'F', $2, now())`,
    [email, await bcrypt.hash('oldpass11', 4)],
  );
  const mailsBefore = mail.length;
  const known = await post('/password/forgot', { email });
  assert.deepEqual(unknown, known, 'same status and body whether or not the account exists');
  assert.equal(mail.filter((m) => m.to === 'nobody@mail.kmutt.ac.th').length, 0, 'no email for unknown accounts');
  assert.equal(mail.length, mailsBefore + 1);

  // A cooldown is not revealed either.
  assert.deepEqual(await post('/password/forgot', { email }), known);

  const code = lastCode(email);
  const weak = await post('/password/reset', { email, code, password: 'short' });
  assert.equal(weak.body.code, 'weak_password');
  const wrong = await post('/password/reset', { email, code: wrongCode(code), password: 'newpass11' });
  assert.equal(wrong.body.code, 'otp_invalid');

  const ok = await post('/password/reset', { email, code, password: 'newpass11' }, 'c2');
  assert.equal(ok.status, 200);
  assert.equal(sessions.get('c2').userId, ok.body.user.id);
  const { password_hash: hash } = (await pg.query('SELECT password_hash FROM users WHERE email = $1', [email])).rows[0];
  assert.ok(await bcrypt.compare('newpass11', hash));
  assert.equal((await post('/password/reset', { email, code, password: 'again1234' })).body.code, 'otp_missing');
});

test('migration: re-running the schema never verifies an unverified account', async () => {
  const email = 'unverified@mail.kmutt.ac.th';
  await pg.query(`INSERT INTO users (email, name) VALUES ($1, 'U')`, [email]);
  await pg.exec(schema);
  const { email_verified_at: at } = (await pg.query('SELECT email_verified_at FROM users WHERE email = $1', [email])).rows[0];
  assert.equal(at, null);
});
