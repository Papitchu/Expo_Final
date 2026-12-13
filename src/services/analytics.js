// Staff analytics from `bookings` over the last 7 or 30 days (today included, Bangkok time):
// no-show and Break-overrun rates from `end_reason`, average time in use, seats the system
// released today, a space × hour density heatmap, hourly occupancy 08:00–20:00, utilization per
// space (meeting rooms included) and the outcome breakdown. `computeAnalytics` is pure;
// `loadAnalytics` reads the rows. Rates, outcomes and density cover seat spaces only: a meeting
// room is booked whole and checked in by staff, so it counts once in utilization (room-hours used /
// room-hours open) and nowhere else.
import { addDays, slotEnd, slotStart, todayBangkok } from '../dates.js';
import { defaultSchedule, hoursOn, slotsFor } from '../../shared/hours.js';
import { loadSchedules, sweepStatuses } from './data.js';

export const ANALYTICS_RANGES = [7, 30];
const RELEASED = ['NO_SHOW', 'OVERTIME_BREAK'];
const ON_BREAK_AT_END = ['OVERTIME_BREAK', 'ENDED_ON_BREAK'];
const FALLBACK_HOURS = Array.from({ length: 12 }, (_, i) => 8 + i);
const CHART_HOURS = FALLBACK_HOURS; // 08:00–20:00 for the hourly occupancy chart
const CATEGORIES = ['library', 'coworking', 'meeting'];
const isMeeting = (x) => x.category === 'meeting';

const pct = (n, d) => (d ? Math.round((n / d) * 1000) / 10 : null);
const time = (v) => (v == null ? null : new Date(v).getTime());

function datesBetween(from, to) {
  const out = [];
  for (let d = from; d <= to; d = addDays(d, 1)) out.push(d);
  return out;
}

/**
 * bookings: [{ spaceId, date, slot, status, endReason, checkedInAt, checkedOutAt, breakStartedAt, breakUsed }]
 *           (+ category; a row without one counts as a seat space)
 * spaces:   [{ id, name, building, capacity, category, hours }] (hours = the building's schedule)
 * Returns { from, to, days, rates: { noShow, overtimeBreak, avgSessionMin, releasedToday, ended, breaks },
 *           outcomes: { completed, noShow, overtimeBreak },
 *           hourly: [{ hour, value: number|null, used, places }],
 *           utilization: { spaces: [{ id, name, building, category, value }], categories: [{ category, value }] },
 *           heatmap: { hours, rows: [{ id, zone, building, values: (number|null)[] }] } }.
 * Every percentage is null when nothing was open, never 0.
 */
export function computeAnalytics({ bookings, spaces, days, now = new Date() }) {
  const to = todayBangkok(now);
  const from = addDays(to, -(days - 1));
  const nowMs = now.getTime();
  const allInRange = bookings.filter((b) => b.date >= from && b.date <= to);
  const inRange = allInRange.filter((b) => !isMeeting(b));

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
  const outcomes = { completed: ended.length - noShows - overruns, noShow: noShows, overtimeBreak: overruns };

  // ---- density: people checked in / places open, per hour of day ----
  // A seat space offers `capacity` places per open slot; a meeting room offers 1 (the room).
  const dates = datesBetween(from, to);
  const used = new Map(); // `${spaceId}|${date}|${slot}` → checked-in bookings
  for (const b of allInRange) {
    if (!b.checkedInAt) continue;
    const key = `${b.spaceId}|${b.date}|${b.slot}`;
    used.set(key, (used.get(key) ?? 0) + 1);
  }
  const hourSet = new Set();
  const perSpace = spaces.map((s) => {
    const meeting = isMeeting(s);
    const units = meeting ? 1 : Math.max(0, Number(s.capacity) || 0);
    const open = new Map(); // hour → open (date, slot) count that has started
    const busy = new Map(); // hour → checked-in bookings in those slots
    for (const date of dates) {
      for (const slot of slotsFor(hoursOn(s.hours ?? defaultSchedule(), date))) {
        if (slotStart(date, slot).getTime() > nowMs) continue; // not started yet
        const hour = Number(slot.slice(0, 2));
        if (!meeting) hourSet.add(hour);
        open.set(hour, (open.get(hour) ?? 0) + 1);
        const n = used.get(`${s.id}|${date}|${slot}`) ?? 0;
        busy.set(hour, (busy.get(hour) ?? 0) + Math.min(n, units));
      }
    }
    return { s, meeting, units, open, busy };
  });
  const seatSpaces = perSpace.filter((p) => !p.meeting);

  // ---- heatmap (seat spaces) ----
  const hours = hourSet.size ? [...hourSet].sort((a, b) => a - b) : FALLBACK_HOURS;
  const rows = seatSpaces.map(({ s, units, open, busy }) => ({
    id: s.id,
    zone: s.name,
    zoneEn: s.name_en || null,
    building: s.building,
    buildingEn: s.building_en || null,
    values: hours.map((h) => {
      const slots = open.get(h);
      if (!slots || !(units > 0)) return null;
      return Math.min(100, Math.round((100 * (busy.get(h) ?? 0)) / (units * slots)));
    }),
  }));

  // ---- hourly occupancy across all seat spaces, 08:00–20:00 ----
  const hourly = CHART_HOURS.map((hour) => {
    let usedN = 0;
    let places = 0;
    for (const { units, open, busy } of seatSpaces) {
      places += units * (open.get(hour) ?? 0);
      usedN += busy.get(hour) ?? 0;
    }
    return { hour, value: places ? Math.min(100, Math.round((100 * usedN) / places)) : null, used: usedN, places };
  });

  // ---- utilization per space and per category, over every open hour ----
  const sum = (m) => [...m.values()].reduce((a, n) => a + n, 0);
  const totals = perSpace.map(({ s, units, open, busy }) => ({ s, used: sum(busy), places: units * sum(open) }));
  const share = (u, p) => (p ? Math.min(100, Math.round((100 * u) / p)) : null);
  const utilization = {
    spaces: totals.map(({ s, used: u, places }) => ({
      id: s.id, name: s.name, nameEn: s.name_en || null, building: s.building, buildingEn: s.building_en || null,
      category: s.category ?? 'library', value: share(u, places),
    })),
    categories: CATEGORIES.map((category) => {
      const of = totals.filter(({ s }) => (s.category ?? 'library') === category);
      if (!of.length) return null;
      return { category, value: share(of.reduce((a, x) => a + x.used, 0), of.reduce((a, x) => a + x.places, 0)) };
    }).filter(Boolean),
  };

  return { from, to, days, rates, outcomes, hourly, utilization, heatmap: { hours, rows } };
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
              b.break_started_at AS "breakStartedAt", b.break_used AS "breakUsed", sp.category
       FROM bookings b JOIN spaces sp ON sp.id = b.space_id
       WHERE b.booking_date BETWEEN $1::date AND $2::date`,
      [from, to],
    ),
    db.query(
      `SELECT s.id, s.name, s.name_en, s.building, bd.name_en AS building_en, s.building_id, s.capacity, s.category
       FROM spaces s LEFT JOIN buildings bd ON bd.id = s.building_id
       WHERE s.archived_at IS NULL
       ORDER BY (s.category = 'library') DESC, (s.category = 'meeting'), s.building, s.name`,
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
