// Booking rules per space category. Pure functions: callers load the data.
import { HttpError } from '../http.js';
import { groupMinimum, needsGroup, resolveRule, ruleVars } from '../../shared/spaceOptions.js';
import { seatingModeOf } from '../../shared/seatingModes.js';
import { hoursOn, overrideLabel, rangeLabel, slotsFor } from '../../shared/hours.js';
import { BOOKING_WINDOW_DAYS, SLOTS, addDays, isValidDate, slotEnd, todayBangkok } from '../dates.js';
import { SESSION_RULES, checkinClosesAt } from './session.js';

/** Human-readable rule summary shown on the space detail page. */
export function describeRules(space) {
  const byMode = {
    FIXED_SEAT: 'จองได้ 1 คนต่อ 1 ที่นั่ง ต้องเลือกที่นั่งก่อนยืนยัน',
    FREE_SEATING: 'Walk-in: จองแบบรายบุคคล ไม่ต้องเลือกที่นั่ง รับได้ตามความจุของพื้นที่หรือโซน',
    HYBRID: 'เลือกที่นั่งตามหมายเลข หรือเข้าโซน Walk-in ที่ไม่ต้องเลือกที่นั่ง',
  };
  const first = space.category === 'meeting'
    ? needsGroup(space)
      ? `ต้องมีผู้ใช้อย่างน้อย ${groupMinimum(space)} คน ผู้จองจะได้ QR code ให้เพื่อนสแกนเข้าร่วมภายในเวลาที่กำหนด`
      : `จองได้ทันทีโดยไม่กำหนดจำนวนผู้ใช้ขั้นต่ำ รับได้สูงสุด ${space.capacity} คน`
    : byMode[seatingModeOf(space)];
  // Preset rule keys (e.g. 'strict_silence') become their Thai wording; custom text stays as is.
  return [first, ...(space.rules ?? []).map((r) => resolveRule(r, ruleVars(space)).label)];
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

/**
 * Self check-in spaces (everything but meeting rooms) close self check-in
 * SESSION_RULES.checkinWindowMin minutes after the slot starts, and the sweep then ends a booking
 * that is not checked in as a no-show (a credit penalty). A booking made after that point could
 * never be checked in, so the slot can no longer be booked. Meeting rooms are checked in by staff
 * QR for the whole hour and keep the plain "not over yet" rule.
 */
export function checkinClosed(space, date, slot, now = new Date()) {
  return space.category !== 'meeting' && now >= checkinClosesAt(date, slot);
}

export function validateCheckinOpen(space, date, slot, now = new Date()) {
  if (checkinClosed(space, date, slot, now)) {
    throw new HttpError(409, `รอบนี้ปิดรับเช็กอินแล้ว (เช็กอินได้ถึง ${SESSION_RULES.checkinWindowMin} นาทีหลังเริ่ม) · กรุณาจองรอบถัดไป`);
  }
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
 * Capacity checks for a new booking, by the space's seating mode (shared/seatingModes.js).
 * `taken` = active bookings in this space/slot, each { seatLabel, zoneId }.
 * Returns what the booking holds: { seatLabel } or { zoneId } (a walk-in zone) or {}.
 */
export function validateCapacity(space, taken, seatLabel, zoneId) {
  if (space.category === 'meeting') {
    if (taken.length) throw new HttpError(409, 'ห้องถูกจองแล้วในช่วงเวลานี้');
    return {};
  }
  const mode = seatingModeOf(space);
  const walkIn = space.walkInZones ?? [];
  const full = () => {
    if (taken.length >= space.capacity) throw new HttpError(409, 'พื้นที่เต็มในช่วงเวลานี้');
  };
  if (seatLabel) {
    if (!space.seats.includes(seatLabel)) {
      throw new HttpError(400, mode === 'FREE_SEATING' ? 'พื้นที่นี้เป็นแบบ Walk-in ไม่ต้องเลือกที่นั่ง' : 'ไม่พบที่นั่งนี้ กรุณาเลือกที่นั่งใหม่');
    }
    if (taken.some((b) => b.seatLabel === seatLabel)) throw new HttpError(409, 'ที่นั่งนี้ถูกจองแล้ว');
    return { seatLabel };
  }
  if (zoneId !== undefined && zoneId !== null && zoneId !== '') {
    const zone = walkIn.find((z) => String(z.id) === String(zoneId));
    if (!zone) throw new HttpError(400, 'ไม่พบโซน Walk-in นี้');
    if (taken.filter((b) => b.zoneId === zone.id).length >= zone.capacity) throw new HttpError(409, `${zone.name} เต็มในช่วงเวลานี้`);
    full();
    return { zoneId: zone.id };
  }
  if (mode === 'FIXED_SEAT') throw new HttpError(400, 'กรุณาเลือกที่นั่ง');
  if (mode === 'HYBRID') throw new HttpError(400, 'กรุณาเลือกที่นั่ง หรือเลือกโซน Walk-in');
  if (walkIn.length) throw new HttpError(400, 'กรุณาเลือกโซน Walk-in');
  full();
  return {};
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
