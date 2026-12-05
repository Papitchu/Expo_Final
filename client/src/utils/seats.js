// Seat attributes and zones. The database stores only seat labels today (PRODUCT.md › Evidence),
// so attributes are derived deterministically from the label and clearly marked as sample data.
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

/** Sample attributes: window seats on the outer columns, outlets on every other seat, shared tables in odd rows. */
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
 * Zones inside one space: the seat list split in two halves (window side / inner side).
 * Non-library spaces have a single zone covering the whole room.
 */
export function zonesFor(space) {
  if (space.category !== 'library' || !space.seats?.length) {
    return [{ id: 'all', name: space.category === 'meeting' ? 'ทั้งห้อง' : 'ทั้งพื้นที่', seats: space.seats ?? [] }]
  }
  const half = Math.ceil(space.seats.length / 2)
  return [
    { id: 'a', name: 'โซน A · ฝั่งหน้าต่าง', seats: space.seats.slice(0, half) },
    { id: 'b', name: 'โซน B · ฝั่งใน', seats: space.seats.slice(half) },
  ].filter((z) => z.seats.length)
}
