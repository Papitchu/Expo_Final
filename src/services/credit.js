// Credit score (PRODUCT.md › Credit score), computed from the owner's real booking history, so
// there is nothing to keep in sync. Only bookings the user owns count.
//   completed with a check-in   +2
//   completed without check-in  −10 (no-show)
//   owner cancelled late        −3
//   Break ran out (seat released) −5, instead of +2
// A check-out before the hour ends scores like any completed booking: never a penalty.
// Score starts at 100, stays within 0–100. Below SUSPENDED the account cannot book for
// SUSPEND_DAYS, then restarts at RESET_SCORE. Below LIMITED it may hold one booking per day.

export const CREDIT_POLICY = {
  start: 100,
  points: { noShow: -10, lateCancel: -3, completed: 2, overtimeBreak: -5 },
  thresholds: { limited: 70, suspended: 40 },
  suspendDays: 7,
  resetScore: 50,
  lateCancelMinutes: 30,
  /** Cancelling within this many minutes of booking is never a late cancel. */
  cancelGraceMinutes: 5,
};

const DAY_MS = 24 * 60 * 60 * 1000;

/** Pure fold over events [{ at: Date, points }] (any order). */
export function scoreFrom(events, now = new Date(), policy = CREDIT_POLICY) {
  const sorted = [...events].sort((a, b) => a.at - b.at);
  let score = policy.start;
  let suspendedUntil = null;
  for (const e of sorted) {
    if (suspendedUntil && e.at >= suspendedUntil) {
      score = policy.resetScore;
      suspendedUntil = null;
    }
    score = Math.max(0, Math.min(100, score + e.points));
    if (!suspendedUntil && score < policy.thresholds.suspended) suspendedUntil = new Date(e.at.getTime() + policy.suspendDays * DAY_MS);
  }
  if (suspendedUntil && now >= suspendedUntil) {
    score = policy.resetScore;
    suspendedUntil = null;
  }
  const tier = suspendedUntil ? 'suspended' : score >= policy.thresholds.limited ? 'normal' : 'limited';
  return { score, tier, suspendedUntil };
}

/** Credit-relevant events for one user, newest first, with a Thai label each. */
export async function creditEvents(db, userId, policy = CREDIT_POLICY) {
  const { rows } = await db.query(
    `SELECT b.id, b.status, b.checked_in_at, b.late_cancel, b.end_reason, b.updated_at, s.name AS space_name,
            ((b.booking_date + b.slot::time + interval '1 hour') AT TIME ZONE 'Asia/Bangkok') AS ended_at
     FROM bookings b JOIN spaces s ON s.id = b.space_id
     WHERE b.owner_id = $1 AND (b.status = 'completed' OR (b.status = 'cancelled' AND b.late_cancel))`,
    [userId],
  );
  const { points } = policy;
  return rows
    .map((r) => {
      if (r.status === 'cancelled') return { id: r.id, at: new Date(r.updated_at), points: points.lateCancel, kind: 'lateCancel', label: `ยกเลิกกระชั้นชิด · ${r.space_name}` };
      if (r.end_reason === 'OVERTIME_BREAK') return { id: r.id, at: new Date(r.ended_at), points: points.overtimeBreak, kind: 'overtimeBreak', label: `พักเกินเวลา · ${r.space_name}` };
      if (r.checked_in_at) return { id: r.id, at: new Date(r.ended_at), points: points.completed, kind: 'completed', label: `ใช้งานครบ · ${r.space_name}` };
      return { id: r.id, at: new Date(r.ended_at), points: points.noShow, kind: 'noShow', label: `ไม่ได้เช็กอิน (No-show) · ${r.space_name}` };
    })
    .sort((a, b) => b.at - a.at);
}

/** `policy`: settings.js › loadPolicy().credit, so admin-set points apply. */
export async function creditFor(db, userId, now = new Date(), policy = CREDIT_POLICY) {
  const history = await creditEvents(db, userId, policy);
  return { ...scoreFrom(history, now, policy), history };
}
