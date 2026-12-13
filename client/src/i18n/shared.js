// Language-aware wrappers around shared/ (code the API also runs, so its text stays Thai).
// Client code imports opening-hours and seating-mode helpers from here, never from shared/
// directly: every label these return is translated at call time, i.e. while rendering.
import * as hours from '../../../shared/hours.js'
import * as modes from '../../../shared/seatingModes.js'
import { getLang, t } from './index.js'

export {
  CLOSING_SOON_MIN, DAY_MODES, DEFAULT_CLOSE, DEFAULT_OPEN, OVERRIDE_STATUSES, TIME_OPTIONS, addDays, bangkokNow,
  defaultDay, defaultSchedule, hoursOn, isoWeekday, nextOpening, normalizeWeek, slotsFor, toMin, upcomingOverrides,
} from '../../../shared/hours.js'
export {
  SEATING_MODES, ZONE_MODES, defaultSeatingMode, isSeatingMode, isZoneMode, seatingModeOf, usesSeats, usesWalkInZones,
  zoneModeOf,
} from '../../../shared/seatingModes.js'

/** Weekdays (Mon first) with `label` / `short` in the current language. */
export const WEEKDAYS = hours.WEEKDAYS.map((d) => ({
  key: d.key,
  get label() { return getLang() === 'en' ? EN_DAY[d.key] : d.label },
  get short() { return getLang() === 'en' ? d.en : d.short },
}))
const EN_DAY = { 1: 'Monday', 2: 'Tuesday', 3: 'Wednesday', 4: 'Thursday', 5: 'Friday', 6: 'Saturday', 7: 'Sunday' }

export const rangeLabel = (day) => t(hours.rangeLabel(day))
export const overrideLabel = (status) => t(hours.overrideLabel(status))
export const dayWord = (from, date) => t(hours.dayWord(from, date))
export const validateRange = (open, close) => t(hours.validateRange(open, close))
export const validateDay = (day) => t(hours.validateDay(day))
export const validateOverride = (o) => t(hours.validateOverride(o))

/** liveStatus with `label` and `detail` translated (`reason` is the admin's own note). */
export function liveStatus(schedule, now) {
  const s = hours.liveStatus(schedule, now)
  return s && { ...s, label: t(s.label), detail: t(s.detail) }
}

/** SEATING_MODE_TEXT in the current language (shared/seatingModes.js carries the English names). */
export const SEATING_MODE_TEXT = Object.fromEntries(
  Object.entries(modes.SEATING_MODE_TEXT).map(([mode, text]) => [mode, {
    get label() { return getLang() === 'en' ? text.en : text.label },
    get detail() { return t(text.detail) },
  }]),
)
