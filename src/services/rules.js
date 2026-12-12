// Booking rules per space category. Pure functions: callers load the data.
import { HttpError } from '../http.js';
import { groupMinimum, needsGroup, resolveRule, ruleVars } from '../../shared/spaceOptions.js';
import { hoursOn, overrideLabel, rangeLabel, slotsFor } from '../../shared/hours.js';
import { BOOKING_WINDOW_DAYS, SLOTS, addDays, isValidDate, slotEnd, todayBangkok } from '../dates.js';

/** Human-readable rule summary shown on the space detail page. */
export function describeRules(space) {
  const byCategory = {
    library: 'จองได้ 1 คนต่อ 1 ที่นั่ง ต้องเลือกที่นั่งก่อนยืนยัน',
    coworking: 'จองแบบรายบุคคล ไม่ต้องเลือกที่นั่ง รับได้ตามความจุของพื้นที่',
    meeting: needsGroup(space)
      ? `ต้องมีผู้ใช้อย่างน้อย ${groupMinimum(space)} คน ผู้จองจะได้ QR code ให้เพื่อนสแกนเข้าร่วมภายในเวลาที่กำหนด`
      : `จองได้ทันทีโดยไม่กำหนดจำนวนผู้ใช้ขั้นต่ำ รับได้สูงสุด ${space.capacity} คน`,
  };
  // Preset rule keys (e.g. 'strict_silence') become their Thai wording; custom text stays as is.
  return [byCategory[space.category], ...(space.rules ?? []).map((r) => resolveRule(r, ruleVars(space)).label)];
}

/** Date/slot checks that don't need the database. */
export function validateDateAndSlot(date, slot, now = new Date()) {
  if (!isValidDate(date) || !SLOTS.includes(slot)) throw new HttpError(400, 'วันที่หรือช่วงเวลาไม่ถูกต้อง');
  const today = todayBangkok(now);
  if (date < today || date > addDays(today, BOOKING_WINDOW_DAYS)) {
    throw new HttpError(400, `จองล่วงหน้าได้ไม่เกิน ${BOOKING_WINDOW_DAYS} วัน`);
  }
  if (slotEnd(date, slot) <= now) throw new HttpError(400, 'ช่วงเวลานี้ผ่านไปแล้ว');
}

/** The slot must fall inside the building's opening hours on that date (shared/hours.js). */
export function validateOpeningHours(space, date, slot) {
  const day = hoursOn(space.hours, date);
  if (slotsFor(day).includes(slot)) return;
  if (!day.open) {
    const why = day.note ? ` (${day.note})` : day.status === 'maintenance' ? ` (${overrideLabel('maintenance')})` : '';
    throw new HttpError(409, `${space.building} ปิดในวันที่เลือก${why}`);
  }
  throw new HttpError(409, `นอกเวลาเปิดของ${space.building} (${rangeLabel(day)} น.)`);
}

/**
 * Capacity checks for a new booking.
 * `taken` = active bookings in this space/slot, each { seatLabel }.
 */
export function validateCapacity(space, taken, seatLabel) {
  if (space.category === 'library') {
    if (!seatLabel || !space.seats.includes(seatLabel)) throw new HttpError(400, 'กรุณาเลือกที่นั่ง');
    if (taken.some((b) => b.seatLabel === seatLabel)) throw new HttpError(409, 'ที่นั่งนี้ถูกจองแล้ว');
  } else if (space.category === 'coworking') {
    if (taken.length >= space.capacity) throw new HttpError(409, 'พื้นที่เต็มในช่วงเวลานี้');
  } else if (space.category === 'meeting') {
    if (taken.length) throw new HttpError(409, 'ห้องถูกจองแล้วในช่วงเวลานี้');
  }
}

/** Checks for joining a pending meeting-room group. */
export function validateJoin(booking, userId, now = new Date()) {
  if (!booking || booking.status !== 'pending_group') throw new HttpError(404, 'ลิงก์เชิญไม่ถูกต้องหรือหมดอายุแล้ว');
  if (new Date(booking.inviteExpiresAt) < now) throw new HttpError(410, 'ลิงก์เชิญหมดอายุแล้ว');
  if (booking.participants.includes(userId)) throw new HttpError(409, 'คุณอยู่ในกลุ่มนี้แล้ว');
  if (booking.participants.length >= booking.space.capacity) throw new HttpError(409, 'ห้องเต็มแล้ว');
}

/** Only KMUTT university mailboxes may sign in. Shared by the login route and its tests. */
export const KMUTT_EMAIL_DOMAIN = 'mail.kmutt.ac.th';
const KMUTT_EMAIL_PATTERN = /^[^\s@]+@mail\.kmutt\.ac\.th$/;

export function isKmuttEmail(email) {
  return typeof email === 'string' && KMUTT_EMAIL_PATTERN.test(email.trim().toLowerCase());
}

/**
 * Role for an email from comma-separated ADMIN_EMAILS / STAFF_EMAILS settings, or null when
 * the email is in neither (then the role stored in the database is kept).
 */
export function configuredRole(email, env = process.env) {
  // Tolerates what people paste into the Vercel dashboard: quotes, spaces, `;` or newlines.
  const list = (value) =>
    String(value || '')
      .split(/[,;\s]+/)
      .map((e) => e.replace(/^["']+|["']+$/g, '').trim().toLowerCase())
      .filter(Boolean);
  const normalized = String(email || '').trim().toLowerCase();
  if (list(env.ADMIN_EMAILS).includes(normalized)) return 'admin';
  if (list(env.STAFF_EMAILS).includes(normalized)) return 'staff';
  return null;
}

/** People who joined a booking must be there to check in. Meeting rooms need the minimum group. */
export function headcountLimits(booking) {
  if (booking.category === 'meeting') {
    // Someone has to be there; beyond that the admin's minimum (0/1 = none).
    return { min: Math.max(1, groupMinimum(booking.space)), max: booking.space.capacity };
  }
  return { min: 1, max: Math.max(1, booking.expectedMembers ?? 1) };
}

/** Staff-verified check-in: status, time window and the number of people present. */
export function validateStaffCheckin(booking, headcount, { opensAt, endsAt, now = new Date() }) {
  if (!booking) throw new HttpError(404, 'ไม่พบรายการจองจากรหัสนี้ · ตรวจรหัส BK- ใต้ QR ในบัตรผ่านอีกครั้ง');
  if (booking.status === 'checked_in') throw new HttpError(409, 'รายการนี้เช็กอินแล้ว');
  if (booking.status !== 'confirmed') throw new HttpError(409, 'เช็กอินได้เฉพาะรายการที่ยืนยันแล้ว');
  if (now < opensAt || now >= endsAt) throw new HttpError(409, 'ยังไม่ถึงเวลาเช็กอิน หรือหมดช่วงเวลาแล้ว');
  if (!Number.isInteger(headcount) || headcount < 1) throw new HttpError(400, 'กรุณาระบุจำนวนคนที่มาจริง');
  const { min, max } = headcountLimits(booking);
  if (headcount < min) throw new HttpError(422, `สมาชิกไม่ครบ: ต้องมีอย่างน้อย ${min} คน (มา ${headcount} คน)`);
  if (headcount > max) throw new HttpError(422, `เกินจำนวนที่จองไว้: ได้สูงสุด ${max} คน (มา ${headcount} คน)`);
}
