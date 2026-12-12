// Email one-time codes (OTP) for sign-up and password reset. Codes are 6 digits from
// crypto.randomInt, stored only as HMAC-SHA256(secret, "purpose:email:code"), live for 10 minutes
// and allow 5 wrong tries. Send limits live in Postgres (otp_send_log) because serverless
// instances share no memory. Every function takes `db` (pool or transaction client).
import { createHmac, randomInt, timingSafeEqual } from 'node:crypto';

export const OTP_POLICY = {
  ttlMinutes: 10,
  cooldownSeconds: 60,
  maxAttempts: 5,
  maxSendsPerEmailPerHour: 5,
  maxSendsPerIpPerHour: 100, // shared campus Wi-Fi: many users behind one NAT IP
};

export const PURPOSES = ['register', 'reset_password'];

export function otpSecret(env = process.env) {
  const secret = env.OTP_SECRET || env.SESSION_SECRET;
  if (!secret) throw new Error('OTP_SECRET (or SESSION_SECRET) is not set.');
  return secret;
}

export const generateCode = () => String(randomInt(0, 1_000_000)).padStart(6, '0');

export function hashCode(secret, purpose, email, code) {
  return createHmac('sha256', secret).update(`${purpose}:${email}:${code}`).digest('hex');
}

/** Constant-time comparison of two hex digests. */
export function codesMatch(storedHex, candidateHex) {
  const a = Buffer.from(String(storedHex), 'hex');
  const b = Buffer.from(String(candidateHex), 'hex');
  return a.length === b.length && a.length > 0 && timingSafeEqual(a, b);
}

/** Serialises every OTP operation on one mailbox for the rest of the transaction. */
const lockEmail = (db, email) => db.query('SELECT pg_advisory_xact_lock(hashtext($1))', [`otp:${email}`]);

/**
 * Checks the cooldown and hourly limits, logs the send, and (when `createCode`) stores a fresh
 * hashed code for (email, purpose), replacing the live one. Run inside a transaction.
 * Returns { status: 'ok', code? } | { status: 'cooldown', retryAfter } | { status: 'email_limited' | 'ip_limited' }.
 */
export async function issueCode(db, { email, purpose, ip, secret, createCode = true, pendingName = null, pendingPasswordHash = null }) {
  await lockEmail(db, email);
  await db.query(`DELETE FROM otp_send_log WHERE sent_at < now() - interval '1 day'`);

  const live = (await db.query(
    `SELECT id, CEIL(EXTRACT(EPOCH FROM (last_sent_at + make_interval(secs => $3) - now())))::int AS wait
     FROM otp_verifications WHERE email = $1 AND purpose = $2 AND used_at IS NULL`,
    [email, purpose, OTP_POLICY.cooldownSeconds],
  )).rows[0];
  if (live && live.wait > 0) return { status: 'cooldown', retryAfter: live.wait };

  const counts = (await db.query(
    `SELECT COUNT(*) FILTER (WHERE email = $1)::int AS by_email, COUNT(*) FILTER (WHERE ip = $2)::int AS by_ip
     FROM otp_send_log WHERE sent_at > now() - interval '1 hour' AND (email = $1 OR ip = $2)`,
    [email, ip ?? null],
  )).rows[0];
  if (ip && counts.by_ip >= OTP_POLICY.maxSendsPerIpPerHour) return { status: 'ip_limited' };
  if (counts.by_email >= OTP_POLICY.maxSendsPerEmailPerHour) return { status: 'email_limited' };
  await db.query('INSERT INTO otp_send_log (email, ip) VALUES ($1, $2)', [email, ip ?? null]);
  if (!createCode) return { status: 'ok' };

  const code = generateCode();
  const codeHash = hashCode(secret, purpose, email, code);
  const ttl = OTP_POLICY.ttlMinutes * 60;
  if (live) {
    await db.query(
      `UPDATE otp_verifications
       SET code_hash = $2, pending_name = $3, pending_password_hash = $4, expires_at = now() + make_interval(secs => $5),
           attempts = 0, resend_count = resend_count + 1, last_sent_at = now()
       WHERE id = $1`,
      [live.id, codeHash, pendingName, pendingPasswordHash, ttl],
    );
  } else {
    await db.query(
      `INSERT INTO otp_verifications (email, purpose, code_hash, pending_name, pending_password_hash, expires_at)
       VALUES ($1, $2, $3, $4, $5, now() + make_interval(secs => $6))`,
      [email, purpose, codeHash, pendingName, pendingPasswordHash, ttl],
    );
  }
  return { status: 'ok', code };
}

/** After a failed delivery: lets the user ask again at once instead of waiting out the cooldown. */
export async function clearCooldown(db, email, purpose) {
  await db.query(
    `UPDATE otp_verifications SET last_sent_at = now() - make_interval(secs => $3)
     WHERE email = $1 AND purpose = $2 AND used_at IS NULL`,
    [email, purpose, OTP_POLICY.cooldownSeconds],
  );
}

/**
 * Checks `code` against the live row and counts a wrong try. Run inside a transaction; the caller
 * must COMMIT even on failure so the attempt counter sticks (so this returns instead of throwing).
 * Returns { row } | { error: 'missing' | 'expired' | 'locked' } | { error: 'wrong', left }.
 */
export async function checkCode(db, { email, purpose, code, secret }) {
  await lockEmail(db, email);
  const row = (await db.query(
    `SELECT *, expires_at <= now() AS expired FROM otp_verifications
     WHERE email = $1 AND purpose = $2 AND used_at IS NULL FOR UPDATE`,
    [email, purpose],
  )).rows[0];
  if (!row) return { error: 'missing' };
  if (row.expired) return { error: 'expired' };
  if (row.attempts >= OTP_POLICY.maxAttempts) return { error: 'locked' };
  if (!codesMatch(row.code_hash, hashCode(secret, purpose, email, code))) {
    const { attempts } = (await db.query(
      'UPDATE otp_verifications SET attempts = attempts + 1 WHERE id = $1 RETURNING attempts',
      [row.id],
    )).rows[0];
    const left = OTP_POLICY.maxAttempts - attempts;
    return left > 0 ? { error: 'wrong', left } : { error: 'locked' };
  }
  return { row };
}

export const markUsed = (db, id) => db.query('UPDATE otp_verifications SET used_at = now() WHERE id = $1', [id]);
