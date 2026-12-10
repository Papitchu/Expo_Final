// Building opening hours: a weekly schedule, date exceptions (holidays, maintenance, exam
// weeks) and a building-wide maintenance switch. Shared by the API (src/) and the web app
// (client/) so the booking rules and what students see can never disagree. Pure functions,
// no imports. All times are Thailand wall-clock (UTC+7, no daylight saving).
//
// Bookings are one-hour slots that start on the hour, so opening hours are whole hours too:
// 'HH:00' from '00:00' to '24:00' (24:00 = midnight at the end of the day).

export const DEFAULT_OPEN = '08:00';
export const DEFAULT_CLOSE = '20:00';
/** "Closing soon" starts this many minutes before closing time. */
export const CLOSING_SOON_MIN = 60;
/** How far ahead the student views look for the next opening. */
const LOOKAHEAD_DAYS = 14;

/** ISO weekdays: 1 = Monday … 7 = Sunday. */
export const WEEKDAYS = [
  { key: 1, short: 'จ.', label: 'จันทร์', en: 'Mon' },
  { key: 2, short: 'อ.', label: 'อังคาร', en: 'Tue' },
  { key: 3, short: 'พ.', label: 'พุธ', en: 'Wed' },
  { key: 4, short: 'พฤ.', label: 'พฤหัสบดี', en: 'Thu' },
  { key: 5, short: 'ศ.', label: 'ศุกร์', en: 'Fri' },
  { key: 6, short: 'ส.', label: 'เสาร์', en: 'Sat' },
  { key: 7, short: 'อา.', label: 'อาทิตย์', en: 'Sun' },
];

/** Weekly modes: open for set hours, open all day, or closed. */
export const DAY_MODES = ['open', '24h', 'closed'];
/** Date exceptions: custom hours, closed (holiday / maintenance), or extended (exam week). */
export const OVERRIDE_STATUSES = ['open', 'closed', 'extended'];

/** '00:00' … '24:00', every hour. */
export const TIME_OPTIONS = Array.from({ length: 25 }, (_, h) => `${String(h).padStart(2, '0')}:00`);
/** Every bookable slot start: '00:00' … '23:00'. */
export const ALL_SLOTS = TIME_OPTIONS.slice(0, 24);

const pad = (n) => String(n).padStart(2, '0');
export const toMin = (time) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));
const toTime = (min) => `${pad(Math.floor(min / 60))}:${pad(min % 60)}`;

export const isHourTime = (value) => typeof value === 'string' && TIME_OPTIONS.includes(value);

export function defaultDay(weekday) {
  return { weekday, mode: 'open', open: DEFAULT_OPEN, close: DEFAULT_CLOSE };
}

/** Seven days, Monday first, filling any day the database has no row for with 08:00–20:00. */
export function normalizeWeek(rows = []) {
  return WEEKDAYS.map(({ key }) => {
    const row = rows.find((r) => Number(r.weekday) === key);
    if (!row) return defaultDay(key);
    if (row.mode === 'open') return { weekday: key, mode: 'open', open: row.open, close: row.close };
    return { weekday: key, mode: row.mode, open: null, close: null };
  });
}

/** Schedule used when a space has no building (or the building never set hours). */
export function defaultSchedule() {
  return { weekly: normalizeWeek(), overrides: [], maintenance: null };
}

/** Thai error text for an invalid open/close pair, or null. */
export function validateRange(open, close) {
  if (!isHourTime(open) || !isHourTime(close)) return 'เวลาเปิด–ปิดต้องเป็นต้นชั่วโมง ระหว่าง 00:00–24:00';
  if (open === '24:00') return 'เวลาเปิดต้องไม่เกิน 23:00';
  if (toMin(close) <= toMin(open)) return 'เวลาปิดต้องหลังเวลาเปิด';
  return null;
}

/** Thai error text for one weekly day, or null. */
export function validateDay(day) {
  if (!day || !DAY_MODES.includes(day.mode)) return 'รูปแบบวันไม่ถูกต้อง';
  return day.mode === 'open' ? validateRange(day.open, day.close) : null;
}

/** Thai error text for one date exception, or null. */
export function validateOverride(o) {
  if (!o || !OVERRIDE_STATUSES.includes(o.status)) return 'สถานะวันพิเศษไม่ถูกต้อง';
  if (typeof o.note === 'string' && o.note.trim().length > 120) return 'เหตุผลยาวเกินไป (สูงสุด 120 ตัวอักษร)';
  return o.status === 'closed' ? null : validateRange(o.open, o.close);
}

/** ISO weekday (1 = Monday) of a 'YYYY-MM-DD' date. */
export function isoWeekday(date) {
  const d = new Date(`${date}T00:00:00Z`).getUTCDay();
  return d === 0 ? 7 : d;
}

export function addDays(date, days) {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/**
 * Opening hours on one date. Precedence: maintenance switch → date exception → weekly day.
 * Returns { date, open, from, to, status, source, note } where status is one of
 * 'regular' | '24h' | 'closed' | 'open' (custom hours) | 'extended' | 'maintenance'.
 */
export function hoursOn(schedule, date) {
  const s = schedule ?? defaultSchedule();
  const closed = (status, source, note = null) => ({ date, open: false, from: null, to: null, status, source, note });
  if (s.maintenance) return closed('maintenance', 'maintenance', s.maintenance);
  const o = (s.overrides ?? []).find((x) => x.date === date);
  if (o) {
    if (o.status === 'closed') return closed('closed', 'override', o.note || null);
    return { date, open: true, from: o.open, to: o.close, status: o.status, source: 'override', note: o.note || null };
  }
  const day = (s.weekly ?? normalizeWeek()).find((d) => d.weekday === isoWeekday(date)) ?? defaultDay(isoWeekday(date));
  if (day.mode === 'closed') return closed('closed', 'weekly');
  if (day.mode === '24h') return { date, open: true, from: '00:00', to: '24:00', status: '24h', source: 'weekly', note: null };
  return { date, open: true, from: day.open, to: day.close, status: 'regular', source: 'weekly', note: null };
}

/** Bookable one-hour slot starts inside a day's hours. */
export function slotsFor(day) {
  if (!day?.open) return [];
  return ALL_SLOTS.filter((slot) => toMin(slot) >= toMin(day.from) && toMin(slot) + 60 <= toMin(day.to));
}

/** 'YYYY-MM-DD' and minutes since midnight, Thailand time. */
export function bangkokNow(now = Date.now()) {
  const d = new Date(new Date(now).getTime() + 7 * 3600_000);
  return { date: d.toISOString().slice(0, 10), min: d.getUTCHours() * 60 + d.getUTCMinutes() };
}

/** Short Thai range, e.g. "08:00–20:00", "เปิด 24 ชม.", "ปิด". */
export function rangeLabel(day) {
  if (!day?.open) return 'ปิด';
  if (day.from === '00:00' && day.to === '24:00') return 'เปิด 24 ชม.';
  return `${day.from}–${day.to}`;
}

/**
 * Live status right now: { state: 'open' | 'closing_soon' | 'closed', label, detail, closesAt, next }.
 * A building open until 24:00 that opens again at 00:00 the next day is not "closing soon".
 */
export function liveStatus(schedule, now = Date.now()) {
  const { date, min } = bangkokNow(now);
  const today = hoursOn(schedule, date);
  if (today.open && min >= toMin(today.from) && min < toMin(today.to)) {
    let end = toMin(today.to);
    let endDay = date;
    let offset = 0;
    // Follow overnight runs (open until 24:00, open again at 00:00) to the real closing time.
    for (let i = 1; end === 1440 && i <= LOOKAHEAD_DAYS; i += 1) {
      const next = hoursOn(schedule, addDays(date, i));
      if (!next.open || next.from !== '00:00') break;
      end = toMin(next.to);
      endDay = next.date;
      offset = i;
    }
    const remaining = offset * 1440 + end - min;
    const closesAt = end >= 1440 ? '24:00' : toTime(end);
    const sameDay = endDay === date;
    if (remaining <= CLOSING_SOON_MIN) {
      return { state: 'closing_soon', label: 'ใกล้ปิด', detail: `ปิด ${closesAt} น.`, closesAt, day: today, next: null };
    }
    const detail = !sameDay && end >= 1440 ? 'เปิด 24 ชม.' : sameDay ? `ถึง ${closesAt} น.` : `ถึง ${closesAt} น. (${dayWord(date, endDay)})`;
    return { state: 'open', label: 'เปิดอยู่', detail, closesAt, day: today, next: null };
  }
  if (today.status === 'maintenance') {
    return { state: 'closed', label: 'ปิดปรับปรุง', detail: today.note || 'ยังไม่มีกำหนดเปิด', closesAt: null, day: today, next: null, reason: null };
  }
  const next = nextOpening(schedule, now);
  const detail = next ? `เปิด${next.date === date ? '' : ` ${dayWord(date, next.date)}`} ${next.from} น.` : 'ยังไม่มีกำหนดเปิด';
  return { state: 'closed', label: 'ปิดอยู่', detail, closesAt: null, day: today, next, reason: today.note };
}

/** First opening after `now`: { date, from } or null within the look-ahead. */
export function nextOpening(schedule, now = Date.now()) {
  const { date, min } = bangkokNow(now);
  for (let i = 0; i <= LOOKAHEAD_DAYS; i += 1) {
    const day = hoursOn(schedule, addDays(date, i));
    if (day.open && (i > 0 || toMin(day.from) > min)) return { date: day.date, from: day.from };
  }
  return null;
}

/** "พรุ่งนี้" or a short Thai weekday ("ส.") for a date after `from`. */
export function dayWord(from, date) {
  if (addDays(from, 1) === date) return 'พรุ่งนี้';
  return `วัน${WEEKDAYS[isoWeekday(date) - 1].label}`;
}

/** Date exceptions from `from` onward, soonest first, at most `limit`. */
export function upcomingOverrides(schedule, from, limit = 6) {
  return (schedule?.overrides ?? []).filter((o) => o.date >= from).sort((a, b) => a.date.localeCompare(b.date)).slice(0, limit);
}

/** Thai label for an exception status. */
export function overrideLabel(status) {
  return { open: 'เวลาพิเศษ', closed: 'ปิดทำการ', extended: 'ขยายเวลา', maintenance: 'ปิดปรับปรุง' }[status] ?? status;
}
