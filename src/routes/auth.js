import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { query } from '../db.js';
import { wrap } from '../http.js';
import { isKmuttEmail } from '../services/rules.js';
import { loadPolicy, publicPolicy } from '../services/settings.js';
import { syncRole as syncWith } from '../services/staff.js';
import { currentUserId, requireLogin } from '../session.js';

export const authRouter = Router();

const publicUser = (row) => ({ id: row.id, email: row.email, name: row.name, role: row.role });

// Removing someone from the staff list demotes them right away (services/staff.js).
const syncRole = (user) => syncWith({ query }, user);
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', 10);

/**
 * Signs in an existing account. New accounts are created only by /register/verify (email OTP),
 * so an unknown email gets the same answer as a wrong password.
 */
authRouter.post('/login', wrap(async (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');
  // Only KMUTT mailboxes: the same rule as the login form, enforced here for any client.
  if (!isKmuttEmail(email)) return res.status(400).json({ error: 'เข้าสู่ระบบได้เฉพาะอีเมล @mail.kmutt.ac.th เท่านั้น' });
  if (!password) return res.status(400).json({ error: 'กรอกรหัสผ่าน' });

  const { rows } = await query('SELECT * FROM users WHERE email = $1', [email]);
  let user = rows[0];
  // Compare against a dummy hash for unknown emails so response time does not reveal accounts.
  const ok = (await bcrypt.compare(password, user?.password_hash || DUMMY_HASH)) && Boolean(user?.password_hash);
  if (!ok) return res.status(401).json({ error: 'อีเมลหรือรหัสผ่านไม่ถูกต้อง', code: 'bad_credentials' });
  // Only reachable with the right password, so it reveals nothing to someone guessing.
  if (!user.email_verified_at) {
    return res.status(403).json({ error: 'ยืนยันอีเมลก่อนเข้าสู่ระบบ สมัครด้วยอีเมลนี้อีกครั้งเพื่อรับรหัสยืนยัน', code: 'email_unverified' });
  }

  user = await syncRole(user);
  req.session.userId = user.id;
  res.json({ user: publicUser(user) });
}));

authRouter.post('/logout', (req, res) => {
  req.session = null; // cookie-session: clears the cookie
  res.json({ ok: true });
});

authRouter.get('/me', requireLogin, wrap(async (req, res) => {
  const { rows } = await query('SELECT id, email, name, role FROM users WHERE id = $1', [currentUserId(req)]);
  // Cookie for a user that no longer exists, or from before the email rule: sign out.
  if (!rows[0] || !isKmuttEmail(rows[0].email)) {
    req.session = null;
    return res.status(401).json({ error: 'กรุณาเข้าสู่ระบบ' });
  }
  res.json({ user: publicUser(await syncRole(rows[0])) });
}));

// Feature switches and the booking policy every signed-in screen needs to show the rules
// (read-only; admins change them in /admin/policies).
authRouter.get('/features', requireLogin, wrap(async (req, res) => {
  const policy = await loadPolicy({ query });
  res.json({ features: { creditScore: policy.creditEnabled, policy: publicPolicy(policy) } });
}));
