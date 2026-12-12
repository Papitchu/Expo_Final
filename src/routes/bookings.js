import { randomBytes } from 'node:crypto';
import { Router } from 'express';
import { query, transaction } from '../db.js';
import { CHECKIN_EARLY_MINUTES, slotEnd, slotStart } from '../dates.js';
import { HttpError, wrap } from '../http.js';
import { currentUserId, requireLogin } from '../session.js';
import {
  bookingsForUser,
  findBookingByInvite,
  findBookingForUser,
  findSpace,
  lockUser,
  takenInSlot,
  userHasBookingInSlot,
} from '../services/data.js';
import { validateCapacity, validateDateAndSlot, validateJoin, validateOpeningHours, validateStillBookable } from '../services/rules.js';
import { groupMinimum, needsGroup } from '../../shared/spaceOptions.js';
import { CREDIT_POLICY, creditFor } from '../services/credit.js';
import { isCreditScoreEnabled } from '../services/settings.js';
import { SESSION_RULES, checkOut, checkinClosesAt, resumeBreak, startBreak } from '../services/session.js';

export const bookingsRouter = Router();
bookingsRouter.use(requireLogin);

const db = { query };
const INVITE_TTL_MS = Number(process.env.INVITE_TTL_MINUTES || 15) * 60 * 1000;
// A group has until INVITE_TTL after its session starts to gather the minimum, so a room booked
// in advance is not released minutes later; a room booked mid-session still gets the full TTL.
const inviteDeadline = (date, slot) => new Date(Math.max(Date.now(), slotStart(date, slot).getTime()) + INVITE_TTL_MS);
const newBookingId = () => `BK-${randomBytes(4).toString('hex').toUpperCase()}`;
// The value inside the booking's check-in QR. Unguessable, unlike the booking id.
const newCheckinCode = () => randomBytes(12).toString('base64url');

async function requireOwnBooking(client, id, userId, options) {
  const booking = await findBookingForUser(client, id, userId, options);
  if (!booking) throw new HttpError(404, 'ไม่พบรายการจอง');
  return booking;
}

bookingsRouter.get('/', wrap(async (req, res) => {
  res.json({ bookings: await bookingsForUser(db, currentUserId(req)) });
}));

// Preview a meeting-room invite before joining (QR code target).
bookingsRouter.get('/invite/:token', wrap(async (req, res) => {
  const booking = await findBookingByInvite(db, req.params.token);
  if (!booking) return res.status(404).json({ error: 'ลิงก์เชิญไม่ถูกต้องหรือหมดอายุแล้ว' });
  res.json({ booking });
}));

bookingsRouter.post('/join/:token', wrap(async (req, res) => {
  const userId = currentUserId(req);
  const booking = await transaction(async (client) => {
    await lockUser(client, userId);
    const pending = await findBookingByInvite(client, req.params.token, { lock: true });
    validateJoin(pending, userId);
    if (await userHasBookingInSlot(client, userId, pending.date, pending.slot)) {
      throw new HttpError(409, 'คุณมีการจองอื่นในช่วงเวลานี้แล้ว');
    }
    await client.query('INSERT INTO booking_participants (booking_id, user_id) VALUES ($1, $2)', [pending.id, userId]);
    // Everyone who joined is expected at check-in.
    await client.query('UPDATE bookings SET expected_members = $2, updated_at = now() WHERE id = $1', [
      pending.id, pending.participants.length + 1,
    ]);
    // Enough people: confirm the room and retire the invite.
    if (pending.participants.length + 1 >= groupMinimum(pending.space)) {
      await client.query(
        `UPDATE bookings SET status = 'confirmed', invite_token = NULL, updated_at = now() WHERE id = $1`,
        [pending.id],
      );
    }
    return findBookingForUser(client, pending.id, userId);
  });
  res.json({ booking });
}));

// The signed-in user's credit score. 404 while the credit system is switched off.
bookingsRouter.get('/credit', wrap(async (req, res) => {
  if (!(await isCreditScoreEnabled(db))) return res.status(404).json({ error: 'ระบบคะแนนเครดิตปิดอยู่' });
  const credit = await creditFor(db, currentUserId(req));
  res.json({ credit: { ...credit, policy: CREDIT_POLICY } });
}));

/** Booking limits from the credit score; no-op while the credit system is off. */
async function enforceCredit(client, userId, date) {
  if (!(await isCreditScoreEnabled(client))) return;
  const { tier, suspendedUntil } = await creditFor(client, userId);
  if (tier === 'suspended') {
    const until = suspendedUntil.toLocaleDateString('th-TH', { day: 'numeric', month: 'short', timeZone: 'Asia/Bangkok' });
    throw new HttpError(403, `คะแนนเครดิตต่ำกว่า ${CREDIT_POLICY.thresholds.suspended} งดจองถึง ${until}`);
  }
  if (tier === 'limited') {
    const { rows } = await client.query(
      `SELECT 1 FROM bookings WHERE owner_id = $1 AND booking_date = $2::date AND status <> 'cancelled' AND status <> 'expired' LIMIT 1`,
      [userId, date],
    );
    if (rows.length) throw new HttpError(403, `คะแนนเครดิตต่ำกว่า ${CREDIT_POLICY.thresholds.limited} จองได้วันละ 1 ครั้ง`);
  }
}

bookingsRouter.post('/', wrap(async (req, res) => {
  const userId = currentUserId(req);
  const { spaceId, date, slot, seatId, zoneId } = req.body ?? {};
  validateDateAndSlot(date, slot);

  const booking = await transaction(async (client) => {
    // Lock order user → space, everywhere, so parallel requests queue instead of deadlocking.
    await lockUser(client, userId);
    const space = await findSpace(client, String(spaceId ?? ''), { lock: true });
    if (!space) throw new HttpError(404, 'ไม่พบพื้นที่');
    validateOpeningHours(space, date, slot);
    validateStillBookable(space, date, slot);
    await enforceCredit(client, userId, date);
    if (await userHasBookingInSlot(client, userId, date, slot)) {
      throw new HttpError(409, 'คุณมีการจองอื่นในช่วงเวลานี้แล้ว');
    }
    // seatId: a numbered seat (FIXED_SEAT / HYBRID). zoneId: a walk-in zone (FREE_SEATING / HYBRID).
    const held = validateCapacity(space, await takenInSlot(client, space.id, date, slot), seatId || null, zoneId);

    let seatRowId = null;
    if (held.seatLabel) {
      const seat = await client.query('SELECT id FROM seats WHERE space_id = $1 AND label = $2 AND retired_at IS NULL', [space.id, held.seatLabel]);
      seatRowId = seat.rows[0].id;
    }
    // Meeting rooms wait for their group via a QR invite, unless the admin set no minimum.
    const isMeeting = space.category === 'meeting' && needsGroup(space);
    const id = newBookingId();
    await client.query(
      `INSERT INTO bookings (id, owner_id, space_id, seat_id, booking_date, slot, status, invite_token, invite_expires_at,
                             checkin_code, expected_members, zone_id)
       VALUES ($1, $2, $3, $4, $5::date, $6, $7, $8, $9, $10, 1, $11)`,
      [
        id, userId, space.id, seatRowId, date, slot,
        isMeeting ? 'pending_group' : 'confirmed',
        isMeeting ? randomBytes(12).toString('base64url') : null,
        isMeeting ? inviteDeadline(date, slot) : null,
        newCheckinCode(),
        held.zoneId ?? null,
      ],
    );
    await client.query('INSERT INTO booking_participants (booking_id, user_id) VALUES ($1, $2)', [id, userId]);
    return findBookingForUser(client, id, userId);
  }).catch((error) => {
    // Backstop: the unique index caught a seat taken at the same instant.
    if (error.code === '23505') throw new HttpError(409, 'ที่นั่งนี้ถูกจองแล้ว');
    throw error;
  });
  res.status(201).json({ booking });
}));

bookingsRouter.get('/:id', wrap(async (req, res) => {
  res.json({ booking: await requireOwnBooking(db, req.params.id, currentUserId(req)) });
}));

bookingsRouter.post('/:id/cancel', wrap(async (req, res) => {
  const userId = currentUserId(req);
  const booking = await transaction(async (client) => {
    const current = await requireOwnBooking(client, req.params.id, userId, { lock: true });
    if (current.ownerId !== userId) throw new HttpError(403, 'เฉพาะผู้จองเท่านั้นที่ยกเลิกได้');
    if (!['pending_group', 'confirmed'].includes(current.status)) throw new HttpError(409, 'ยกเลิกรายการนี้ไม่ได้');
    // Late cancel (a credit penalty): inside the window before the slot starts.
    // A cancel within the grace after booking (a typo, or a multi-hour booking rolled back) is never late.
    const fresh = Date.now() - new Date(current.createdAt).getTime() < CREDIT_POLICY.cancelGraceMinutes * 60_000;
    const late = !fresh && Date.now() >= slotStart(current.date, current.slot).getTime() - CREDIT_POLICY.lateCancelMinutes * 60_000;
    await client.query(
      `UPDATE bookings SET status = 'cancelled', invite_token = NULL, late_cancel = $2, updated_at = now() WHERE id = $1`,
      [current.id, late],
    );
    return findBookingForUser(client, current.id, userId);
  });
  res.json({ booking });
}));

// Self check-in for one-person bookings. Group (meeting-room) bookings are checked in by
// staff scanning the booking QR and counting heads: see POST /api/admin/checkin/:code.
bookingsRouter.post('/:id/checkin', wrap(async (req, res) => {
  const userId = currentUserId(req);
  const booking = await transaction(async (client) => {
    const current = await requireOwnBooking(client, req.params.id, userId, { lock: true });
    if (current.status !== 'confirmed') throw new HttpError(409, 'เช็กอินได้เฉพาะรายการที่ยืนยันแล้ว');
    if (current.category === 'meeting') {
      throw new HttpError(409, 'ห้องประชุมต้องให้เจ้าหน้าที่สแกน QR เพื่อตรวจจำนวนสมาชิก');
    }
    const now = Date.now();
    const opens = slotStart(current.date, current.slot).getTime() - CHECKIN_EARLY_MINUTES * 60 * 1000;
    const closes = Math.min(checkinClosesAt(current.date, current.slot).getTime(), slotEnd(current.date, current.slot).getTime());
    if (now < opens || now >= closes) {
      throw new HttpError(409, `เช็กอินได้ตั้งแต่ ${CHECKIN_EARLY_MINUTES} นาทีก่อนเริ่มถึง ${SESSION_RULES.checkinWindowMin} นาทีหลังเริ่ม`);
    }
    await client.query(
      `UPDATE bookings SET status = 'checked_in', checked_in_at = now(), checked_in_count = 1, updated_at = now()
       WHERE id = $1`,
      [current.id],
    );
    return findBookingForUser(client, current.id, userId);
  });
  res.json({ booking });
}));

// Break, back from Break and early check-out for the owner's checked-in booking. Additive:
// clients that never call them keep the old behaviour (the hour simply runs out).
function sessionAction(action) {
  return wrap(async (req, res) => {
    const userId = currentUserId(req);
    const booking = await transaction(async (client) => {
      const current = await requireOwnBooking(client, req.params.id, userId, { lock: true });
      if (current.ownerId !== userId) throw new HttpError(403, 'เฉพาะผู้จองเท่านั้น');
      await action(client, current.id);
      return findBookingForUser(client, current.id, userId);
    });
    res.json({ booking });
  });
}

bookingsRouter.post('/:id/break', sessionAction((client, id) => startBreak(client, id)));
bookingsRouter.post('/:id/resume', sessionAction((client, id) => resumeBreak(client, id)));
bookingsRouter.post('/:id/checkout', sessionAction((client, id) => checkOut(client, id)));
