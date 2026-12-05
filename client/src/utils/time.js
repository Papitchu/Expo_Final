// Slot times are Asia/Bangkok wall-clock times (UTC+7, no DST).
export const MIN = 60_000

export function slotStartMs(date, slot) {
  return new Date(`${date}T${slot}:00+07:00`).getTime()
}

export function slotEndMs(date, slot) {
  return slotStartMs(date, slot) + 60 * MIN
}

/** Server rule (src/dates.js CHECKIN_EARLY_MINUTES): check-in opens 10 minutes before the slot. */
export const CHECKIN_EARLY_MIN = 10

/** Server rule (src/dates.js SLOTS): bookable 08:00–20:00 Bangkok time. */
export const OPEN_HOUR = 8
export const CLOSE_HOUR = 20

function bangkokHour(now) {
  const d = new Date(now + 7 * 60 * MIN)
  return d.getUTCHours() + d.getUTCMinutes() / 60
}

/** True while spaces are open and live crowd figures mean something. */
export function isOpenAt(now = Date.now()) {
  const h = bangkokHour(now)
  return h >= OPEN_HOUR && h < CLOSE_HOUR
}

/** "เปิด 08:00 น." (today) or "เปิดพรุ่งนี้ 08:00 น." once today's hours are over. */
export function nextOpenLabel(now = Date.now()) {
  const opens = `${String(OPEN_HOUR).padStart(2, '0')}:00 น.`
  return bangkokHour(now) >= CLOSE_HOUR ? `เปิดพรุ่งนี้ ${opens}` : `เปิด ${opens}`
}
