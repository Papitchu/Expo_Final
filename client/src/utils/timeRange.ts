// Minutes-since-midnight helpers for continuous time ranges (components/InteractiveTimePicker.tsx).

export interface TimeRange {
  /** Minutes since midnight. */
  start: number
  /** Minutes since midnight, > start; 1440 = midnight at the end of the day. */
  end: number
}

export const formatMinutes = (m: number): string => {
  const v = Math.round(m)
  return `${String(Math.floor(v / 60)).padStart(2, '0')}:${String(v % 60).padStart(2, '0')}`
}

export function formatDuration(minutes: number): string {
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  if (!h) return `${m} นาที`
  return m ? `${h} ชม. ${m} นาที` : `${h} ชม.`
}
