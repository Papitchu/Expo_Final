import { seatingModeOf } from '../i18n/shared.js'
import { t } from '../i18n/index.js'
// Seat attributes and zones. The database stores only seat labels today (PRODUCT.md › Evidence),
// so attributes are derived deterministically from the label so every seat keeps the same attributes.
// Swap `seatAttributes` for real data once the seats table carries it.

export const ATTRIBUTES = [
  { id: 'outlet', get label() { return t('ปลั๊กไฟ') } },
  { id: 'window', get label() { return t('ริมหน้าต่าง') } },
  { id: 'single', get label() { return t('โต๊ะเดี่ยว') } },
  { id: 'shared', get label() { return t('โต๊ะกลุ่ม') } },
]

const COLUMNS = 4

/** Grid position of a seat inside its space (row-major, 4 per row). */
export function seatPosition(index) {
  return { row: Math.floor(index / COLUMNS), col: index % COLUMNS }
}

/** Seat attributes: window seats on the outer columns, outlets on every other seat, shared tables in odd rows. */
export function seatAttributes(index) {
  const { row, col } = seatPosition(index)
  const attrs = []
  if (index % 2 === 0 || col === 0) attrs.push('outlet')
  if (col === 0 || col === COLUMNS - 1) attrs.push('window')
  attrs.push(row % 2 === 0 ? 'single' : 'shared')
  return attrs
}

/** Full seat ID shown to people and staff, e.g. LIB-F2-A07. */
export function fullSeatId(space, label) {
  const prefix = space.category === 'library' ? 'LIB' : space.category === 'coworking' ? 'COW' : 'MTG'
  const floor = String(space.floor ?? '').match(/\d+/)?.[0] ?? '1'
  return `${prefix}-F${floor}-${label}`
}

/**
 * What a person can pick inside one space, by its seating mode (shared/seatingModes.js):
 *   kind 'seats'  — numbered seats (FIXED_SEAT zones; seats in no zone form one extra zone)
 *   kind 'walkin' — a walk-in zone with its own capacity; id 'all' = the whole walk-in space
 *   kind 'room'   — a meeting room, booked whole
 */
export function zonesFor(space) {
  if (space.category === 'meeting') return [{ id: 'all', kind: 'room', name: t('ทั้งห้อง'), seats: [] }]
  const mode = seatingModeOf(space)
  const walkIn = (space.walkInZones ?? []).map((z) => ({
    ...(space.zones?.find((x) => x.id === z.id) ?? {}),
    ...z,
    id: String(z.id),
    kind: 'walkin',
    seats: [],
  }))
  if (mode === 'FREE_SEATING') {
    return walkIn.length ? walkIn : [{ id: 'all', kind: 'walkin', name: t('ทั้งพื้นที่ (Walk-in)'), capacity: space.capacity, seats: [] }]
  }
  const fixed = (space.zones ?? [])
    .filter((z) => z.seatingMode !== 'FREE_SEATING' && z.seats.length)
    .map((z) => ({ ...z, id: String(z.id), kind: 'seats' }))
  const zoned = new Set(fixed.flatMap((z) => z.seats))
  const rest = (space.seats ?? []).filter((label) => !zoned.has(label))
  if (rest.length) fixed.push({ id: fixed.length ? 'rest' : 'all', kind: 'seats', name: fixed.length ? t('ที่นั่งอื่น') : t('ทั้งพื้นที่'), seats: rest })
  return mode === 'HYBRID' ? [...fixed, ...walkIn] : fixed
}
