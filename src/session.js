import { query } from './db.js';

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
export function requireRole(...roles) {
  return (req, res, next) => {
    const userId = currentUserId(req);
    if (!userId) return res.status(401).json({ error: 'กรุณาเข้าสู่ระบบ' });
    query('SELECT id, email, name, role FROM users WHERE id = $1', [userId]).then(({ rows }) => {
      if (!rows[0]) return res.status(401).json({ error: 'กรุณาเข้าสู่ระบบ' });
      if (!roles.includes(rows[0].role)) {
        return res.status(403).json({ error: roles.includes('staff') ? 'เฉพาะเจ้าหน้าที่เท่านั้น' : 'เฉพาะผู้ดูแลระบบเท่านั้น' });
      }
      req.user = rows[0];
      next();
    }, next);
  };
}
