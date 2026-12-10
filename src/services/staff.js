// Staff access granted from the admin portal (/admin/staff), stored in staff_emails.
// Works next to the ADMIN_EMAILS / STAFF_EMAILS settings (see configuredRole in rules.js).
//
// users.role is what every request checks (session.js › requireRole reads it from the
// database each time), so adding or removing an email updates that account's role in the
// same transaction: the change applies on the person's next request, without signing out.
import { HttpError } from '../http.js';
import { configuredRole, isKmuttEmail } from './rules.js';

const normalize = (email) => String(email ?? '').trim().toLowerCase();

/** The role sign-in should give this email, or null to keep the stored one. */
export async function grantedRole(db, email, env = process.env) {
  const fromSettings = configuredRole(email, env);
  if (fromSettings) return fromSettings;
  const { rowCount } = await db.query('SELECT 1 FROM staff_emails WHERE email = $1', [normalize(email)]);
  return rowCount ? 'staff' : null;
}

/**
 * Brings users.role in line with ADMIN_EMAILS / STAFF_EMAILS (authoritative) and the staff
 * list kept in /admin/staff (promotes a student only, never demotes an admin). Runs on every
 * sign-in, on /api/auth/me and in requireRole, so an env change applies without a new account.
 */
export async function syncRole(db, user, env = process.env) {
  const fromSettings = configuredRole(user.email, env);
  const role = fromSettings ?? (user.role === 'student' ? await grantedRole(db, user.email, env) : null);
  if (!role || role === user.role) return user;
  const { rows } = await db.query('UPDATE users SET role = $2 WHERE id = $1 RETURNING *', [user.id, role]);
  return rows[0] ?? user;
}

/**
 * Everyone with Staff or Admin access and where it comes from:
 *   portal   — added in /admin/staff (removable there)
 *   settings — STAFF_EMAILS / ADMIN_EMAILS (change those in .env or on Vercel)
 *   database — users.role set by hand in SQL (removable: demotes to student)
 */
export async function listStaffAccess(db, env = process.env) {
  const { rows } = await db.query(`
    SELECT e.email, e.created_at, a.email AS added_by_email, u.name, u.role
    FROM staff_emails e
    LEFT JOIN users a ON a.id = e.added_by
    LEFT JOIN users u ON u.email = e.email
    UNION ALL
    SELECT u.email, NULL, NULL, u.name, u.role
    FROM users u
    WHERE u.role IN ('staff', 'admin') AND NOT EXISTS (SELECT 1 FROM staff_emails e WHERE e.email = u.email)`);

  const entries = new Map();
  for (const row of rows) {
    const setting = configuredRole(row.email, env);
    entries.set(row.email, {
      email: row.email,
      name: row.name ?? null,
      role: setting ?? row.role ?? 'staff',
      source: row.created_at ? 'portal' : setting ? 'settings' : 'database',
      inSettings: Boolean(setting),
      hasSignedIn: Boolean(row.role),
      addedBy: row.added_by_email ?? null,
      addedAt: row.created_at ?? null,
    });
  }
  // Settings entries that have never signed in have no users row yet.
  const listed = (value) => String(value || '').split(',').map(normalize).filter(Boolean);
  for (const email of [...listed(env.ADMIN_EMAILS), ...listed(env.STAFF_EMAILS)]) {
    if (entries.has(email)) continue;
    entries.set(email, {
      email, name: null, role: configuredRole(email, env), source: 'settings', inSettings: true,
      hasSignedIn: false, addedBy: null, addedAt: null,
    });
  }
  const order = { admin: 0, staff: 1 };
  return [...entries.values()].sort((a, b) => (order[a.role] ?? 2) - (order[b.role] ?? 2) || a.email.localeCompare(b.email));
}

export async function addStaffEmail(client, rawEmail, adminId, env = process.env) {
  const email = normalize(rawEmail);
  if (!isKmuttEmail(email)) throw new HttpError(400, 'ใช้ได้เฉพาะอีเมล @mail.kmutt.ac.th เท่านั้น');
  if (configuredRole(email, env) === 'admin') throw new HttpError(409, 'อีเมลนี้เป็นผู้ดูแลระบบอยู่แล้ว');
  const { rows: users } = await client.query('SELECT role FROM users WHERE email = $1', [email]);
  if (users[0]?.role === 'admin') throw new HttpError(409, 'อีเมลนี้เป็นผู้ดูแลระบบอยู่แล้ว');

  const { rowCount } = await client.query(
    'INSERT INTO staff_emails (email, added_by) VALUES ($1, $2) ON CONFLICT (email) DO NOTHING',
    [email, adminId],
  );
  if (!rowCount) throw new HttpError(409, 'อีเมลนี้มีสิทธิ์เจ้าหน้าที่อยู่แล้ว');
  // Already signed in before: promote now. Otherwise sign-in does it (auth.js › syncRole).
  await client.query(`UPDATE users SET role = 'staff' WHERE email = $1 AND role = 'student'`, [email]);
  return email;
}

/** Removes portal access, and demotes the account unless the settings still grant it. */
export async function removeStaffEmail(client, rawEmail, actingUserId, env = process.env) {
  const email = normalize(rawEmail);
  const setting = configuredRole(email, env);
  const { rows: users } = await client.query('SELECT id, role FROM users WHERE email = $1', [email]);
  const user = users[0];
  if (user?.id === actingUserId) throw new HttpError(409, 'ลบสิทธิ์ของตัวเองไม่ได้');
  if (setting) {
    throw new HttpError(409, 'อีเมลนี้ได้สิทธิ์จาก STAFF_EMAILS / ADMIN_EMAILS ให้นำออกจากการตั้งค่านั้นแทน');
  }

  const { rowCount } = await client.query('DELETE FROM staff_emails WHERE email = $1', [email]);
  // A role set by hand in SQL can be removed here too.
  const demoted = await client.query(
    `UPDATE users SET role = 'student' WHERE email = $1 AND role = 'staff' RETURNING id`,
    [email],
  );
  if (!rowCount && !demoted.rowCount) {
    if (user?.role === 'admin') throw new HttpError(409, 'สิทธิ์ผู้ดูแลระบบเปลี่ยนจากหน้านี้ไม่ได้');
    throw new HttpError(404, 'ไม่พบอีเมลนี้ในรายชื่อเจ้าหน้าที่');
  }
  return { email, demoted: demoted.rowCount > 0 };
}
