import { bangkokNow, dayWord } from '../i18n/shared.js'
import { t } from '../i18n/index.js'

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

/**
 * "เปิด พรุ่งนี้ 08:00 น." for the earliest of several buildings' next openings
 * ({ date, from } | null each, from shared/hours.js nextOpening).
 */
export function campusNextOpenLabel(openings, now = Date.now()) {
  const first = openings.filter(Boolean).sort((a, b) => `${a.date}${a.from}`.localeCompare(`${b.date}${b.from}`))[0]
  if (!first) return ''
  const today = bangkokNow(now).date
  return t`เปิด${first.date === today ? '' : ` ${dayWord(today, first.date)}`} ${first.from} น.`
}
