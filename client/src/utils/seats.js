// Seat attributes and zones. The database stores only seat labels today (PRODUCT.md › Evidence),
// so attributes are derived deterministically from the label so every seat keeps the same attributes.
// Swap `seatAttributes` for real data once the seats table carries it.

export const ATTRIBUTES = [
  { id: 'outlet', label: 'ปลั๊กไฟ' },
  { id: 'window', label: 'ริมหน้าต่าง' },
  { id: 'single', label: 'โต๊ะเดี่ยว' },
  { id: 'shared', label: 'โต๊ะกลุ่ม' },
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
 * Zones inside one space, as set up in the admin portal (each may have a photo). Seats not
 * in any zone form one extra zone. Spaces without zones are a single zone.
 */
export function zonesFor(space) {
  const whole = { id: 'all', name: space.category === 'meeting' ? 'ทั้งห้อง' : 'ทั้งพื้นที่', seats: space.seats ?? [] }
  if (space.category !== 'library' || !space.zones?.length) return [whole]
  const zones = space.zones.filter((z) => z.seats.length).map((z) => ({ ...z, id: String(z.id) }))
  const zoned = new Set(zones.flatMap((z) => z.seats))
  const rest = (space.seats ?? []).filter((label) => !zoned.has(label))
  if (rest.length) zones.push({ id: 'rest', name: zones.length ? 'ที่นั่งอื่น' : whole.name, seats: rest })
  return zones.length ? zones : [whole]
}
