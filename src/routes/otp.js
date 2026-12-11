// Email OTP: sign-up verification and password reset (services/otp.js holds the rules).
//   POST /api/auth/register/request  { name, email, password }  → code sent
//   POST /api/auth/register/verify   { email, code }            → account created, signed in
//   POST /api/auth/password/forgot   { email }                  → same answer whether or not the account exists
//   POST /api/auth/password/reset    { email, code, password }  → password changed, signed in
// createOtpRouter takes its dependencies so tests can run it on an in-process database.
import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { HttpError, wrap } from '../http.js';
import { isKmuttEmail } from '../services/rules.js';
import { OTP_POLICY, checkCode, clearCooldown, issueCode, markUsed, otpSecret } from '../services/otp.js';

export const PASSWORD_MIN = 8;
const PASSWORD_MAX = 72; // bcrypt ignores bytes past 72

const SENT = { ok: true, expiresInSec: OTP_POLICY.ttlMinutes * 60, resendInSec: OTP_POLICY.cooldownSeconds };

const publicUser = (row) => ({ id: row.id, email: row.email, name: row.name, role: row.role });

function readEmail(body) {
  const email = String(body?.email ?? '').trim().toLowerCase();
  if (!isKmuttEmail(email)) throw new HttpError(400, 'ใช้ได้เฉพาะอีเมล @mail.kmutt.ac.th เท่านั้น', { code: 'invalid_email' });
  return email;
}

function readCode(body) {
  const code = String(body?.code ?? '').replace(/\s/g, '');
  if (!/^\d{6}$/.test(code)) throw new HttpError(400, 'กรอกรหัส 6 หลักจากอีเมล', { code: 'otp_format' });
  return code;
}

function readPassword(body) {
  const password = String(body?.password ?? '');
  if (password.length < PASSWORD_MIN) throw new HttpError(400, `รหัสผ่านต้องมีอย่างน้อย ${PASSWORD_MIN} ตัวอักษร`, { code: 'weak_password' });
  if (Buffer.byteLength(password) > PASSWORD_MAX) throw new HttpError(400, 'รหัสผ่านยาวเกินไป', { code: 'long_password' });
  return password;
}

/** Maps a send-limit result to an HTTP error (undefined when the send went ahead). */
function limitError(result) {
  if (result.status === 'cooldown') {
    return new HttpError(429, `ขอรหัสใหม่ได้อีกครั้งใน ${result.retryAfter} วินาที`, { code: 'otp_cooldown', retryAfter: result.retryAfter });
  }
  if (result.status === 'email_limited' || result.status === 'ip_limited') {
    return new HttpError(429, 'ขอรหัสบ่อยเกินไป กรุณาลองใหม่ในอีก 1 ชั่วโมง', { code: 'otp_rate_limited' });
  }
  return undefined;
}

/** Maps a checkCode failure to an HTTP error. */
function codeError(result) {
  switch (result.error) {
    case 'missing': return new HttpError(400, 'ไม่พบรหัสยืนยันที่ใช้ได้ กรุณาขอรหัสใหม่', { code: 'otp_missing' });
    case 'expired': return new HttpError(400, 'รหัสหมดอายุแล้ว กรุณาขอรหัสใหม่', { code: 'otp_expired' });
    case 'locked': return new HttpError(429, `กรอกรหัสผิดครบ ${OTP_POLICY.maxAttempts} ครั้ง กรุณาขอรหัสใหม่`, { code: 'otp_locked' });
    case 'wrong': return new HttpError(400, `รหัสไม่ถูกต้อง เหลืออีก ${result.left} ครั้ง`, { code: 'otp_invalid', attemptsLeft: result.left });
    default: return new HttpError(400, result.message ?? 'ยืนยันรหัสไม่สำเร็จ', { code: result.code ?? 'otp_failed' });
  }
}

export function createOtpRouter({ db, mailer, syncRole = async (user) => user, secret = () => otpSecret() }) {
  const router = Router();

  /** Sends the code after the transaction committed; on failure lets the user retry at once. */
  async function deliver(email, purpose, result) {
    if (!result.code) return;
    try {
      await mailer.sendOtpEmail(email, result.code, purpose, OTP_POLICY.ttlMinutes);
    } catch (error) {
      console.error('OTP email failed:', error.message);
      await clearCooldown(db, email, purpose).catch(() => {});
      throw new HttpError(502, 'ส่งอีเมลไม่สำเร็จ กรุณาลองใหม่อีกครั้ง', { code: 'mail_failed' });
    }
  }

  async function signIn(req, user) {
    const synced = await syncRole(user);
    req.session.userId = synced.id;
    return publicUser(synced);
  }

  router.post('/register/request', wrap(async (req, res) => {
    const email = readEmail(req.body);
    const name = String(req.body?.name ?? '').trim().replace(/\s+/g, ' ');
    if (!name || name.length > 80) throw new HttpError(400, 'กรอกชื่อ (ไม่เกิน 80 ตัวอักษร)', { code: 'invalid_name' });
    const passwordHash = await bcrypt.hash(readPassword(req.body), 10);

    const { result, exists } = await db.transaction(async (tx) => {
      const user = (await tx.query('SELECT email_verified_at FROM users WHERE email = $1', [email])).rows[0];
      const verified = Boolean(user?.email_verified_at);
      // A verified account gets a notice instead of a code; the answer below is the same either way.
      const r = await issueCode(tx, {
        email, purpose: 'register', ip: req.ip, secret: secret(), createCode: !verified,
        pendingName: name, pendingPasswordHash: passwordHash,
      });
      return { result: r, exists: verified };
    });
    const limited = limitError(result);
    if (limited) throw limited;
    if (exists) await mailer.sendAccountExistsEmail(email).catch((e) => console.error('Notice email failed:', e.message));
    else await deliver(email, 'register', result);
    res.json(SENT);
  }));

  router.post('/register/verify', wrap(async (req, res) => {
    const email = readEmail(req.body);
    const code = readCode(req.body);
    const outcome = await db.transaction(async (tx) => {
      const check = await checkCode(tx, { email, purpose: 'register', code, secret: secret() });
      if (!check.row) return check;
      const { row } = check;
      await markUsed(tx, row.id);
      const existing = (await tx.query('SELECT id, email_verified_at FROM users WHERE email = $1 FOR UPDATE', [email])).rows[0];
      if (existing?.email_verified_at) {
        return { error: 'exists', code: 'account_exists', message: 'อีเมลนี้มีบัญชีอยู่แล้ว กรุณาเข้าสู่ระบบ' };
      }
      const user = existing
        ? (await tx.query(
            'UPDATE users SET name = $2, password_hash = $3, email_verified_at = now() WHERE id = $1 RETURNING *',
            [existing.id, row.pending_name, row.pending_password_hash],
          )).rows[0]
        : (await tx.query(
            'INSERT INTO users (email, name, password_hash, email_verified_at) VALUES ($1, $2, $3, now()) RETURNING *',
            [email, row.pending_name, row.pending_password_hash],
          )).rows[0];
      return { user };
    });
    if (!outcome.user) throw outcome.error === 'exists' ? new HttpError(409, outcome.message, { code: outcome.code }) : codeError(outcome);
    res.status(201).json({ user: await signIn(req, outcome.user) });
  }));

  router.post('/password/forgot', wrap(async (req, res) => {
    const email = readEmail(req.body);
    const result = await db.transaction(async (tx) => {
      const user = (await tx.query('SELECT id FROM users WHERE email = $1', [email])).rows[0];
      return issueCode(tx, { email, purpose: 'reset_password', ip: req.ip, secret: secret(), createCode: Boolean(user) });
    });
    // Only the per-IP limit is reported: cooldowns and per-email limits would reveal which
    // addresses have accounts, so those requests get the normal answer and no email.
    if (result.status === 'ip_limited') throw limitError(result);
    if (result.status === 'ok') await deliver(email, 'reset_password', result);
    res.json(SENT);
  }));

  router.post('/password/reset', wrap(async (req, res) => {
    const email = readEmail(req.body);
    const code = readCode(req.body);
    const passwordHash = await bcrypt.hash(readPassword(req.body), 10);
    const outcome = await db.transaction(async (tx) => {
      const check = await checkCode(tx, { email, purpose: 'reset_password', code, secret: secret() });
      if (!check.row) return check;
      await markUsed(tx, check.row.id);
      const user = (await tx.query(
        // A reset code proves the mailbox, so it also verifies the account.
        'UPDATE users SET password_hash = $2, email_verified_at = COALESCE(email_verified_at, now()) WHERE email = $1 RETURNING *',
        [email, passwordHash],
      )).rows[0];
      return user ? { user } : { error: 'gone', code: 'otp_missing', message: 'ไม่พบบัญชีนี้แล้ว' };
    });
    if (!outcome.user) throw codeError(outcome);
    res.json({ user: await signIn(req, outcome.user) });
  }));

  return router;
}
