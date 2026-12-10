// Staff access list and facility/rule presets. Run with: npm test (no database needed).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { describeRules } from '../src/services/rules.js';
import { addStaffEmail, grantedRole, removeStaffEmail } from '../src/services/staff.js';
import { FACILITIES, RULES, isFacilityKey, resolveFacility, resolveRule } from '../shared/spaceOptions.js';

const env = { ADMIN_EMAILS: 'boss@mail.kmutt.ac.th', STAFF_EMAILS: 'desk@mail.kmutt.ac.th' };

/** A tiny stand-in for pg: staff_emails and users kept in memory. */
function fakeDb({ staff = [], users = [] } = {}) {
  const db = { staff: new Set(staff), users: new Map(users.map((u) => [u.email, { ...u }])) };
  db.query = async (sql, [email, arg] = []) => {
    if (sql.startsWith('SELECT 1 FROM staff_emails')) return { rowCount: db.staff.has(email) ? 1 : 0, rows: [] };
    if (sql.startsWith('SELECT role FROM users') || sql.startsWith('SELECT id, role FROM users')) {
      const u = db.users.get(email);
      return { rowCount: u ? 1 : 0, rows: u ? [u] : [] };
    }
    if (sql.startsWith('INSERT INTO staff_emails')) {
      if (db.staff.has(email)) return { rowCount: 0 };
      db.staff.add(email);
      return { rowCount: 1, added_by: arg };
    }
    if (sql.startsWith('DELETE FROM staff_emails')) return { rowCount: db.staff.delete(email) ? 1 : 0 };
    if (sql.includes("SET role = 'staff'")) {
      const u = db.users.get(email);
      if (u?.role === 'student') u.role = 'staff';
      return { rowCount: u ? 1 : 0 };
    }
    if (sql.includes("SET role = 'student'")) {
      const u = db.users.get(email);
      if (u?.role !== 'staff') return { rowCount: 0, rows: [] };
      u.role = 'student';
      return { rowCount: 1, rows: [{ id: u.id }] };
    }
    throw new Error(`unexpected SQL: ${sql}`);
  };
  return db;
}

test('grantedRole: settings win, then the portal staff list', async () => {
  const db = fakeDb({ staff: ['ta@mail.kmutt.ac.th', 'boss@mail.kmutt.ac.th'] });
  assert.equal(await grantedRole(db, 'Boss@mail.kmutt.ac.th', env), 'admin');
  assert.equal(await grantedRole(db, 'desk@mail.kmutt.ac.th', env), 'staff');
  assert.equal(await grantedRole(db, ' TA@mail.kmutt.ac.th ', env), 'staff');
  assert.equal(await grantedRole(db, 'student@mail.kmutt.ac.th', env), null);
});

test('addStaffEmail: KMUTT only, no duplicates, promotes an existing student', async () => {
  const db = fakeDb({ users: [{ id: 7, email: 'ta@mail.kmutt.ac.th', role: 'student' }] });
  await assert.rejects(addStaffEmail(db, 'ta@gmail.com', 1, env), { status: 400 });
  await assert.rejects(addStaffEmail(db, 'boss@mail.kmutt.ac.th', 1, env), { status: 409 });
  assert.equal(await addStaffEmail(db, ' TA@mail.kmutt.ac.th', 1, env), 'ta@mail.kmutt.ac.th');
  assert.equal(db.users.get('ta@mail.kmutt.ac.th').role, 'staff');
  await assert.rejects(addStaffEmail(db, 'ta@mail.kmutt.ac.th', 1, env), { status: 409 });
});

test('removeStaffEmail: demotes at once, keeps settings and self untouched', async () => {
  const db = fakeDb({
    staff: ['ta@mail.kmutt.ac.th'],
    users: [
      { id: 7, email: 'ta@mail.kmutt.ac.th', role: 'staff' },
      { id: 8, email: 'desk@mail.kmutt.ac.th', role: 'staff' },
      { id: 1, email: 'me@mail.kmutt.ac.th', role: 'staff' },
    ],
  });
  assert.deepEqual(await removeStaffEmail(db, 'ta@mail.kmutt.ac.th', 99, env), { email: 'ta@mail.kmutt.ac.th', demoted: true });
  assert.equal(db.users.get('ta@mail.kmutt.ac.th').role, 'student');
  assert.equal(db.staff.has('ta@mail.kmutt.ac.th'), false);
  await assert.rejects(removeStaffEmail(db, 'desk@mail.kmutt.ac.th', 99, env), { status: 409 });
  await assert.rejects(removeStaffEmail(db, 'me@mail.kmutt.ac.th', 1, env), { status: 409 });
  await assert.rejects(removeStaffEmail(db, 'nobody@mail.kmutt.ac.th', 99, env), { status: 404 });
});

test('presets: every requested facility and rule exists with a unique key', () => {
  assert.equal(FACILITIES.length, 10);
  assert.equal(RULES.length, 6);
  const keys = [...FACILITIES, ...RULES].map((o) => o.key);
  assert.equal(new Set(keys).size, keys.length);
  assert.ok(isFacilityKey('wifi') && !isFacilityKey('Wi-Fi'));
});

test('presets: keys resolve to labels, legacy text still matches, custom text is kept', () => {
  assert.deepEqual(
    { key: resolveFacility('wifi').key, preset: resolveFacility('wifi').preset },
    { key: 'wifi', preset: true },
  );
  const legacy = resolveFacility('ปลั๊กไฟทุกที่นั่ง');
  assert.equal(legacy.key, 'outlet');
  assert.equal(legacy.label, 'ปลั๊กไฟทุกที่นั่ง');
  assert.equal(resolveFacility('มุมกาแฟ').key, null);
  assert.equal(resolveRule('min_group', { n: 4 }).label, 'ห้องกลุ่มต้องมีอย่างน้อย 4 คน');
  assert.equal(resolveRule('checkin_grace', { grace: 15 }).en, 'Check in within the 15-minute grace period');
});

test('describeRules: preset rule keys read as Thai sentences', () => {
  const lines = describeRules({ category: 'meeting', minGroupSize: 5, rules: ['min_group', 'no_food_drink', 'ปิดไฟเมื่อออก'] });
  assert.match(lines[0], /อย่างน้อย 5 คน/);
  assert.deepEqual(lines.slice(1), ['ห้องกลุ่มต้องมีอย่างน้อย 5 คน', 'ห้ามนำอาหารและเครื่องดื่มเข้า', 'ปิดไฟเมื่อออก']);
});

test('syncRole promotes an existing account from ADMIN_EMAILS on any later request', async () => {
  const { syncRole } = await import('../src/services/staff.js');
  const updates = [];
  const db = {
    async query(sql, params) {
      if (sql.startsWith('UPDATE users')) {
        updates.push(params);
        return { rows: [{ id: params[0], email: 'boss@mail.kmutt.ac.th', role: params[1] }] };
      }
      return { rowCount: 0, rows: [] }; // not in staff_emails
    },
  };
  const env = { ADMIN_EMAILS: 'boss@mail.kmutt.ac.th' };
  const user = await syncRole(db, { id: 7, email: 'boss@mail.kmutt.ac.th', role: 'student' }, env);
  assert.equal(user.role, 'admin');
  assert.deepEqual(updates, [[7, 'admin']]);
  const same = await syncRole(db, user, env);
  assert.equal(updates.length, 1, 'no write when the role already matches');
  assert.equal(same.role, 'admin');
  const student = await syncRole(db, { id: 8, email: 'kid@mail.kmutt.ac.th', role: 'student' }, env);
  assert.equal(student.role, 'student');
});
