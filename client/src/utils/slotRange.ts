// Continuous time (components/InteractiveTimePicker.tsx) ⇄ the server's fixed 1-hour slots.
// The server books one slot per request (POST /api/bookings { slot: 'HH:00' }), so a range of
// whole hours maps to consecutive slots; nothing here changes the request payload.
import type { TimeRange } from './timeRange.ts'

export interface SlotAvailability {
  slot: string
  remaining: number
  /** Can no longer be booked: the hour is over, or (self check-in spaces) its check-in window has closed. */
  past?: boolean
  /** The hour has started and self check-in has closed (server: services/session.js › bookableUntil). */
  checkinClosed?: boolean
  takenSeats?: string[]
  /** Walk-in zones (FREE_SEATING / HYBRID spaces): places left in each. */
  zones?: Array<{ id: number; capacity: number; remaining: number }>
}

export const SLOT_MIN = 60

export const slotToMin = (slot: string): number => {
  const [h, m] = slot.split(':').map(Number)
  return h * 60 + m
}
export const minToSlot = (m: number): string => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`

/** Opening span of the day's slots, or null when there are none. */
export function slotBounds(slots: ReadonlyArray<SlotAvailability>): TimeRange | null {
  if (!slots.length) return null
  const starts = slots.map((s) => slotToMin(s.slot))
  return { start: Math.min(...starts), end: Math.max(...starts) + SLOT_MIN }
}

/** Slot start times ('HH:MM') covered by a range of whole hours. */
export function slotsInRange(range: TimeRange | null): string[] {
  if (!range) return []
  const out: string[] = []
  for (let m = range.start; m + SLOT_MIN <= range.end; m += SLOT_MIN) out.push(minToSlot(m))
  return out
}

const unusable = (s: SlotAvailability | undefined, held: ReadonlySet<string>): boolean =>
  !s || Boolean(s.past) || s.remaining <= 0 || held.has(s.slot)

/** Hours that cannot be booked (past, full, already held by the user, or not offered), merged. */
export function busyRanges(slots: ReadonlyArray<SlotAvailability>, held: ReadonlySet<string>): TimeRange[] {
  const bounds = slotBounds(slots)
  if (!bounds) return []
  const bySlot = new Map(slots.map((s) => [s.slot, s]))
  const out: TimeRange[] = []
  for (let m = bounds.start; m < bounds.end; m += SLOT_MIN) {
    if (!unusable(bySlot.get(minToSlot(m)), held)) continue
    const last = out[out.length - 1]
    if (last && last.end === m) last.end = m + SLOT_MIN
    else out.push({ start: m, end: m + SLOT_MIN })
  }
  return out
}

/** The first bookable hour of the day, as a one-hour range. */
export function firstFreeRange(slots: ReadonlyArray<SlotAvailability>, held: ReadonlySet<string>): TimeRange | null {
  const s = slots.find((x) => !unusable(x, held))
  return s ? { start: slotToMin(s.slot), end: slotToMin(s.slot) + SLOT_MIN } : null
}

/** True when every hour of the range is bookable. */
export function rangeBookable(range: TimeRange | null, slots: ReadonlyArray<SlotAvailability>, held: ReadonlySet<string>): boolean {
  const chosen = slotsInRange(range)
  if (!chosen.length) return false
  const bySlot = new Map(slots.map((s) => [s.slot, s]))
  return chosen.every((slot) => !unusable(bySlot.get(slot), held))
}

/**
 * One availability row for a multi-hour range: the fewest places left in any hour (space and
 * each walk-in zone), and every seat taken in any hour (a seat must be free for the whole range).
 */
export function mergeSlots(slots: ReadonlyArray<SlotAvailability>, chosen: ReadonlyArray<string>): SlotAvailability | undefined {
  const rows = chosen.map((c) => slots.find((s) => s.slot === c))
  if (!rows.length || rows.some((r) => !r)) return undefined
  const present = rows as SlotAvailability[]
  return {
    slot: present[0].slot,
    remaining: Math.min(...present.map((r) => r.remaining)),
    past: present.some((r) => r.past),
    takenSeats: [...new Set(present.flatMap((r) => r.takenSeats ?? []))],
    ...(present[0].zones && {
      zones: present[0].zones.map((z) => ({
        ...z,
        remaining: Math.min(...present.map((r) => r.zones?.find((x) => x.id === z.id)?.remaining ?? 0)),
      })),
    }),
  }
}
