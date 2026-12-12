// Staff analytics from `bookings` over the last 7 or 30 days (today included, Bangkok time):
// no-show and Break-overrun rates from `end_reason`, average time in use, seats the system
// released today, and a space × hour density heatmap. `computeAnalytics` is pure; `loadAnalytics`
// reads the rows. Meeting rooms are left out: they are booked whole and checked in by staff.
import { addDays, slotEnd, slotStart, todayBangkok } from '../dates.js';
import { defaultSchedule, hoursOn, slotsFor } from '../../shared/hours.js';
import { loadSchedules, sweepStatuses } from './data.js';

export const ANALYTICS_RANGES = [7, 30];
const RELEASED = ['NO_SHOW', 'OVERTIME_BREAK'];
const ON_BREAK_AT_END = ['OVERTIME_BREAK', 'ENDED_ON_BREAK'];
const FALLBACK_HOURS = Array.from({ length: 12 }, (_, i) => 8 + i);

const pct = (n, d) => (d ? Math.round((n / d) * 1000) / 10 : null);
const time = (v) => (v == null ? null : new Date(v).getTime());

function datesBetween(from, to) {
  const out = [];
  for (let d = from; d <= to; d = addDays(d, 1)) out.push(d);
  return out;
}

/**
 * bookings: [{ spaceId, date, slot, status, endReason, checkedInAt, checkedOutAt, breakStartedAt, breakUsed }]
 * spaces:   [{ id, name, building, capacity, hours }] (hours = the building's schedule)
 * Returns { from, to, days, rates: { noShow, overtimeBreak, avgSessionMin, releasedToday, ended, breaks },
 *           heatmap: { hours, rows: [{ id, zone, building, values: (number|null)[] }] } }.
 */
export function computeAnalytics({ bookings, spaces, days, now = new Date() }) {
  const to = todayBangkok(now);
  const from = addDays(to, -(days - 1));
  const nowMs = now.getTime();
  const inRange = bookings.filter((b) => b.date >= from && b.date <= to);

  // ---- rates ----
  const ended = inRange.filter((b) => b.status === 'completed');
  const noShows = ended.filter((b) => b.endReason === 'NO_SHOW').length;
  const breaks = ended.filter((b) => b.breakUsed);
  const overruns = breaks.filter((b) => b.endReason === 'OVERTIME_BREAK').length;
  const sessions = ended
    .filter((b) => b.checkedInAt)
    .map((b) => {
      const end = slotEnd(b.date, b.slot).getTime();
      const stop = b.checkedOutAt ? time(b.checkedOutAt)
        : ON_BREAK_AT_END.includes(b.endReason) && b.breakStartedAt ? time(b.breakStartedAt)
        : end;
      return Math.max(0, Math.min(stop, end) - time(b.checkedInAt)) / 60_000;
    });
  const rates = {
    noShow: pct(noShows, ended.length),
    overtimeBreak: pct(overruns, breaks.length),
    avgSessionMin: sessions.length ? Math.round(sessions.reduce((a, m) => a + m, 0) / sessions.length) : null,
    releasedToday: inRange.filter((b) => b.date === to && RELEASED.includes(b.endReason)).length,
    ended: ended.length,
    noShows,
    breaks: breaks.length,
    overruns,
  };

  // ---- heatmap: people checked in / (capacity × hours the space was open), per hour of day ----
  const dates = datesBetween(from, to);
  const used = new Map(); // `${spaceId}|${date}|${slot}` → checked-in bookings
  for (const b of inRange) {
    if (!b.checkedInAt) continue;
    const key = `${b.spaceId}|${b.date}|${b.slot}`;
    used.set(key, (used.get(key) ?? 0) + 1);
  }
  const hourSet = new Set();
  const perSpace = spaces.map((s) => {
    const open = new Map(); // hour → open (date, slot) count that has started
    const busy = new Map(); // hour → checked-in bookings in those slots
    for (const date of dates) {
      for (const slot of slotsFor(hoursOn(s.hours ?? defaultSchedule(), date))) {
        if (slotStart(date, slot).getTime() > nowMs) continue; // not started yet
        const hour = Number(slot.slice(0, 2));
        hourSet.add(hour);
        open.set(hour, (open.get(hour) ?? 0) + 1);
        busy.set(hour, (busy.get(hour) ?? 0) + (used.get(`${s.id}|${date}|${slot}`) ?? 0));
      }
    }
    return { s, open, busy };
  });
  const hours = hourSet.size ? [...hourSet].sort((a, b) => a - b) : FALLBACK_HOURS;
  const rows = perSpace.map(({ s, open, busy }) => ({
    id: s.id,
    zone: s.name,
    building: s.building,
    values: hours.map((h) => {
      const slots = open.get(h);
      if (!slots || !(s.capacity > 0)) return null;
      return Math.min(100, Math.round((100 * (busy.get(h) ?? 0)) / (s.capacity * slots)));
    }),
  }));

  return { from, to, days, rates, heatmap: { hours, rows } };
}

/** GET /api/admin/analytics?days=7|30 */
export async function loadAnalytics(db, days, now = new Date()) {
  await sweepStatuses(db, { at: now });
  const to = todayBangkok(now);
  const from = addDays(to, -(days - 1));
  const [bookings, spaces, schedules] = await Promise.all([
    db.query(
      `SELECT b.space_id AS "spaceId", to_char(b.booking_date, 'YYYY-MM-DD') AS date, b.slot, b.status,
              b.end_reason AS "endReason", b.checked_in_at AS "checkedInAt", b.checked_out_at AS "checkedOutAt",
              b.break_started_at AS "breakStartedAt", b.break_used AS "breakUsed"
       FROM bookings b JOIN spaces sp ON sp.id = b.space_id
       WHERE sp.category <> 'meeting' AND b.booking_date BETWEEN $1::date AND $2::date`,
      [from, to],
    ),
    db.query(
      `SELECT id, name, building, building_id, capacity FROM spaces
       WHERE archived_at IS NULL AND category <> 'meeting'
       ORDER BY (category = 'library') DESC, building, name`,
    ),
    loadSchedules(db, { from, to }),
  ]);
  return computeAnalytics({
    bookings: bookings.rows,
    spaces: spaces.rows.map((s) => ({ ...s, hours: schedules.get(s.building_id) ?? defaultSchedule() })),
    days,
    now,
  });
}
