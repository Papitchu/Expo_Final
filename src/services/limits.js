// Per-person booking limits, checked by POST /api/bookings inside its transaction (after the
// user row is locked, so two parallel requests cannot both slip under a cap).
//   daily cap     settings.js › maxHoursPerDay (0 = none; exam mode can tighten it)
//   credit tier   credit.js: suspended → no bookings; limited → one booking per day
// Admins are exempt: they set up, test and run the system. Opening hours, capacity, one
// booking per hour and the check-in window apply to everyone (rules.js).
import { HttpError } from '../http.js';
import { creditFor } from './credit.js';

/** Hours one person holds or has used on a date. Each hour of a multi-hour booking counts. */
export async function hoursBookedOn(db, userId, date) {
  const { rows } = await db.query(
    `SELECT COUNT(*)::int AS n FROM bookings
     WHERE owner_id = $1 AND booking_date = $2::date AND status NOT IN ('cancelled', 'expired')`,
    [userId, date],
  );
  return rows[0].n;
}

export async function enforceDailyCap(db, userId, date, policy) {
  if (!policy.maxHoursPerDay) return;
  if ((await hoursBookedOn(db, userId, date)) >= policy.maxHoursPerDay) {
    throw new HttpError(403, `จองได้สูงสุดวันละ ${policy.maxHoursPerDay} ชั่วโมง${policy.examMode ? ' (ช่วงสอบ)' : ''}`);
  }
}

/** Booking limits from the credit score; no-op while the credit system is off. */
export async function enforceCredit(db, userId, date, policy) {
  if (!policy.creditEnabled) return;
  const { tier, suspendedUntil } = await creditFor(db, userId, new Date(), policy.credit);
  if (tier === 'suspended') {
    const until = suspendedUntil.toLocaleDateString('th-TH', { day: 'numeric', month: 'short', timeZone: 'Asia/Bangkok' });
    throw new HttpError(403, `คะแนนเครดิตต่ำกว่า ${policy.credit.thresholds.suspended} งดจองถึง ${until}`);
  }
  if (tier === 'limited' && (await hoursBookedOn(db, userId, date)) > 0) {
    throw new HttpError(403, `คะแนนเครดิตต่ำกว่า ${policy.credit.thresholds.limited} จองได้วันละ 1 ครั้ง`);
  }
}

/** Every per-person limit, unless the user is an admin. */
export async function enforceBookingLimits(db, userId, date, policy) {
  const { rows } = await db.query('SELECT role FROM users WHERE id = $1', [userId]);
  if (rows[0]?.role === 'admin') return;
  await enforceDailyCap(db, userId, date, policy);
  await enforceCredit(db, userId, date, policy);
}
