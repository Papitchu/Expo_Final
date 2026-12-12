import { query } from './db.js';
import { syncRole } from './services/staff.js';

/** The logged-in user's id (from the signed session cookie), or null. */
export function currentUserId(req) {
  return req.session?.userId ?? null;
}

export function requireLogin(req, res, next) {
  if (currentUserId(req)) return next();
  res.status(401).json({ error: 'กรุณาเข้าสู่ระบบ' });
}

/**
 * Only signed-in users with one of `roles`. The role is read from the database on every
 * request (not the cookie), so a demotion takes effect immediately. Sets req.user.
 */
export const requireRole = (...roles) => roleGuard({ query })(...roles);

/** requireRole against a given database (tests pass an in-process one). */
export function roleGuard(db) {
  return (...roles) => (req, res, next) => {
    const userId = currentUserId(req);
    if (!userId) return res.status(401).json({ error: 'กรุณาเข้าสู่ระบบ' });
    db.query('SELECT id, email, name, role FROM users WHERE id = $1', [userId])
      .then(async ({ rows }) => {
        if (!rows[0]) return res.status(401).json({ error: 'กรุณาเข้าสู่ระบบ' });
        // ADMIN_EMAILS / STAFF_EMAILS win even if this session never hit /login or /me since they changed.
        const user = await syncRole(db, rows[0]);
        if (!roles.includes(user.role)) {
          return res.status(403).json({ error: roles.includes('staff') ? 'เฉพาะเจ้าหน้าที่เท่านั้น' : 'เฉพาะผู้ดูแลระบบเท่านั้น' });
        }
        req.user = { id: user.id, email: user.email, name: user.name, role: user.role };
        next();
      })
      .catch(next);
  };
}
