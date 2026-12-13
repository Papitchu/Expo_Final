// App-wide settings and booking policy (table app_settings), changed by admins in
// /admin/policies. Every key has a spec: its type, default and allowed range. Unknown keys and
// out-of-range values are refused, so a typo in a request can never create a setting the code
// does not read. Each change is recorded in settings_audit (who, when, old → new).
//
// `loadPolicy(db)` turns the settings into the rule objects the rest of the server uses
// (session windows, credit points, booking window, daily cap), so a saved change applies to the
// very next request: no restart, nothing cached.
import { CREDIT_POLICY } from './credit.js';
import { SESSION_RULES } from './session.js';

const int = (def, min, max) => ({ type: 'integer', default: def, min, max });
const bool = (def) => ({ type: 'boolean', default: def });

export const SETTING_SPECS = {
  /** When false the credit score is hidden and never limits bookings. */
  credit_score_enabled: bool(true),
  /** Minutes after an hour starts that self check-in is open; then the seat is released (no-show). */
  checkin_window_min: int(SESSION_RULES.checkinWindowMin, 5, 30),
  /** Break length, and the longer Break inside meal times (11:30–13:30, 17:00–19:00). */
  break_min: int(SESSION_RULES.breakMin, 10, 60),
  meal_break_min: int(SESSION_RULES.mealBreakMin, 10, 90),
  /** How many days ahead people can book (today + N). */
  booking_window_days: int(7, 1, 14),
  /** Hours one person can hold per day; 0 = no limit. Admins are exempt. */
  max_hours_per_day: int(0, 0, 12),
  /** Exam period: a shorter booking window and a daily cap (the stricter cap wins). */
  exam_mode: bool(false),
  exam_window_days: int(3, 1, 14),
  exam_max_hours_per_day: int(2, 1, 12),
  /** Credit points per event (credit.js). The score is recomputed from history with these values. */
  no_show_points: int(CREDIT_POLICY.points.noShow, -30, 0),
  late_cancel_points: int(CREDIT_POLICY.points.lateCancel, -30, 0),
  overtime_break_points: int(CREDIT_POLICY.points.overtimeBreak, -30, 0),
  completed_points: int(CREDIT_POLICY.points.completed, 0, 10),
  /** People a new meeting room needs before a booking is confirmed (0 or 1 = no minimum). */
  default_group_min: int(3, 0, 50),
};

export const SETTING_DEFAULTS = Object.fromEntries(Object.entries(SETTING_SPECS).map(([k, s]) => [k, s.default]));

/** Every setting, with defaults for rows that are missing (or hold a value of the wrong type). */
export async function getSettings(db) {
  const { rows } = await db.query('SELECT key, value FROM app_settings WHERE key = ANY($1::text[])', [Object.keys(SETTING_SPECS)]);
  const settings = { ...SETTING_DEFAULTS };
  for (const row of rows) if (validValue(row.key, row.value) === null) settings[row.key] = row.value;
  return settings;
}

/** null when `value` is allowed for `key`, otherwise the Thai error message. */
export function validValue(key, value) {
  const spec = SETTING_SPECS[key];
  if (!spec) return `ไม่รู้จักการตั้งค่า ${key}`;
  if (spec.type === 'boolean') return typeof value === 'boolean' ? null : `ค่าของ ${key} ไม่ถูกต้อง`;
  if (!Number.isInteger(value) || value < spec.min || value > spec.max) return `ค่าของ ${key} ต้องเป็นจำนวนเต็ม ${spec.min} ถึง ${spec.max}`;
  return null;
}

/** Rules between settings that a single range cannot express. */
function crossCheck(s) {
  if (s.meal_break_min < s.break_min) return 'Break ช่วงมื้ออาหารต้องไม่สั้นกว่า Break ปกติ';
  return null;
}

/**
 * Validates and saves `changes` ({ key: value }) and logs each real change in settings_audit.
 * Returns { settings } or { error }. Nothing is saved when any value is refused.
 */
export async function updateSettings(db, changes, userId) {
  const entries = Object.entries(changes ?? {});
  if (!entries.length) return { error: 'ไม่มีการเปลี่ยนแปลง' };
  for (const [key, value] of entries) {
    const error = validValue(key, value);
    if (error) return { error };
  }
  const current = await getSettings(db);
  const next = { ...current, ...Object.fromEntries(entries) };
  const crossError = crossCheck(next);
  if (crossError) return { error: crossError };
  for (const [key, value] of entries) {
    if (current[key] === value) continue;
    await db.query(
      `INSERT INTO app_settings (key, value, updated_by, updated_at) VALUES ($1, $2::jsonb, $3, now())
       ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_by = EXCLUDED.updated_by, updated_at = now()`,
      [key, JSON.stringify(value), userId],
    );
    await db.query(
      `INSERT INTO settings_audit (key, old_value, new_value, changed_by) VALUES ($1, $2::jsonb, $3::jsonb, $4)`,
      [key, JSON.stringify(current[key]), JSON.stringify(value), userId],
    );
  }
  return { settings: await getSettings(db) };
}

/** The latest changes, newest first: [{ at, key, from, to, by }]. */
export async function settingsAudit(db, limit = 20) {
  const { rows } = await db.query(
    `SELECT a.changed_at, a.key, a.old_value, a.new_value, u.email, u.name
     FROM settings_audit a LEFT JOIN users u ON u.id = a.changed_by
     ORDER BY a.changed_at DESC, a.id DESC LIMIT $1`,
    [limit],
  );
  return rows.map((r) => ({ at: r.changed_at, key: r.key, from: r.old_value, to: r.new_value, by: r.name || r.email || null }));
}

/** Rule objects for the rest of the server, from settings. */
export function policyFrom(s) {
  const exam = s.exam_mode === true;
  const cap = s.max_hours_per_day;
  return {
    creditEnabled: s.credit_score_enabled === true,
    session: { ...SESSION_RULES, checkinWindowMin: s.checkin_window_min, breakMin: s.break_min, mealBreakMin: s.meal_break_min },
    credit: {
      ...CREDIT_POLICY,
      points: { noShow: s.no_show_points, lateCancel: s.late_cancel_points, completed: s.completed_points, overtimeBreak: s.overtime_break_points },
    },
    examMode: exam,
    bookingWindowDays: exam ? Math.min(s.exam_window_days, s.booking_window_days) : s.booking_window_days,
    // 0 = no daily cap. In exam mode the stricter of the two caps applies.
    maxHoursPerDay: exam ? (cap ? Math.min(cap, s.exam_max_hours_per_day) : s.exam_max_hours_per_day) : cap,
    defaultGroupMin: s.default_group_min,
  };
}

export async function loadPolicy(db) {
  return policyFrom(await getSettings(db));
}

/** What every signed-in screen needs to show the rules (GET /api/auth/features). */
/** Minutes after an hour starts that a meeting-room group has to reach its minimum (env, not a setting). */
export const INVITE_TTL_MIN = Number(process.env.INVITE_TTL_MINUTES || 15);

export function publicPolicy(p) {
  return {
    checkinWindowMin: p.session.checkinWindowMin,
    breakMin: p.session.breakMin,
    mealBreakMin: p.session.mealBreakMin,
    mealWindows: p.session.mealWindows,
    bookingWindowDays: p.bookingWindowDays,
    maxHoursPerDay: p.maxHoursPerDay,
    examMode: p.examMode,
    points: p.credit.points,
    thresholds: p.credit.thresholds,
    lateCancelMin: p.credit.lateCancelMinutes,
    suspendDays: p.credit.suspendDays,
    resetScore: p.credit.resetScore,
    defaultGroupMin: p.defaultGroupMin,
    groupWindowMin: INVITE_TTL_MIN,
  };
}
