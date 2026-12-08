import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { query } from '../db.js';
import { wrap } from '../http.js';
import { configuredRole, isKmuttEmail } from '../services/rules.js';
import { grantedRole } from '../services/staff.js';
import { currentUserId, requireLogin } from '../session.js';

export const authRouter = Router();

const publicUser = (row) => ({ id: row.id, email: row.email, name: row.name, role: row.role });

/**
 * Applies ADMIN_EMAILS / STAFF_EMAILS (authoritative) and the staff list kept in /admin/staff
 * (promotes a student only, never demotes an admin). Removing someone from the staff list
 * demotes them right away (services/staff.js), so nothing here needs to undo it.
 */
async function syncRole(user) {
  const fromSettings = configuredRole(user.email);
  const role = fromSettings ?? (user.role === 'student' ? await grantedRole({ query }, user.email) : null);
  if (!role || role === user.role) return user;
  const { rows } = await query('UPDATE users SET role = $2 WHERE id = $1 RETURNING *', [user.id, role]);
  return rows[0];
}

/**
 * Demo login: the first sign-in with a KMUTT email creates the account; later sign-ins
 * must use the same password. Replace with university OAuth when it is available.
 */
authRouter.post('/login', wrap(async (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');
  // Only KMUTT mailboxes: the same rule as the login form, enforced here for any client.
  if (!isKmuttEmail(email)) return res.status(400).json({ error: 'เข้าสู่ระบบได้เฉพาะอีเมล @mail.kmutt.ac.th เท่านั้น' });
  if (password.length < 6) return res.status(400).json({ error: 'รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร' });

  let { rows } = await query('SELECT * FROM users WHERE email = $1', [email]);
  let user = rows[0];

  if (user) {
    const ok = user.password_hash && (await bcrypt.compare(password, user.password_hash));
    if (!ok) return res.status(401).json({ error: 'อีเมลหรือรหัสผ่านไม่ถูกต้อง' });
  } else {
    const hash = await bcrypt.hash(password, 10);
    ({ rows } = await query(
      `INSERT INTO users (email, name, password_hash) VALUES ($1, $2, $3)
       ON CONFLICT (email) DO NOTHING RETURNING *`,
      [email, email.split('@')[0], hash],
    ));
    user = rows[0];
    // Lost a race with a parallel first login for the same email: ask them to retry.
    if (!user) return res.status(409).json({ error: 'กรุณาลองเข้าสู่ระบบอีกครั้ง' });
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
