// Seating-mode model, validation and save logic for AdminSpaceConfig.tsx. Three seating modes:
//   FIXED_SEAT   — numbered seats (A01, A02…), grouped in zones; the monitor shows a seat grid.
//   FREE_SEATING — sit anywhere; the monitor shows live aggregate capacity ("42/100 ที่นั่ง").
//   HYBRID       — numbered-seat zones plus free-seating areas in the same space.
//
// Saving uses the existing admin API only (services/admin.js → /api/admin/*):
//   FIXED_SEAT   → POST /spaces {category:'library', seats}, then one zone per area
//                  (POST /spaces/:id/zones, POST /spaces/:id/seats, PATCH /seats/:id for the first area)
//   FREE_SEATING → POST /spaces {category:'coworking', capacity}
//   HYBRID       → the numbered areas as FIXED_SEAT. Free-seating areas inside a seated space have
//                  no column on the server yet (zones carry no capacity), so they are returned in
//                  `notSaved` and shown to the admin instead of being silently dropped.
import { addSeats, createSpace, createZone, getCatalog, updateSeat } from '../../services/admin.js'

/* ------------------------------------------------------------------ types */

export type SeatingMode = 'FIXED_SEAT' | 'FREE_SEATING' | 'HYBRID'

export interface FixedArea {
  kind: 'FIXED'
  key: string
  name: string
  /** Seat label prefix, e.g. "A" → A01, A02… (server rule: A–Z, 0–9, -; label ≤ 12 chars). */
  prefix: string
  count: number
  start: number
}

export interface FreeArea {
  kind: 'FREE'
  key: string
  name: string
  capacity: number
}

export type SeatingArea = FixedArea | FreeArea

export interface SpaceConfig {
  buildingId: string
  name: string
  floor: string
  description: string
  mode: SeatingMode
  areas: SeatingArea[]
}

export interface SpaceConfigTotals {
  fixedSeats: number
  freeCapacity: number
  capacity: number
}

export interface SaveResult {
  spaceId: string
  /** Areas the current server cannot store (HYBRID free-seating areas). */
  notSaved: FreeArea[]
}

/* ------------------------------------------------------------------ pure helpers */

const SEAT_LABEL = /^[A-Za-z0-9-]{1,12}$/
let keySeq = 0
const newKey = () => `area-${Date.now().toString(36)}-${keySeq++}`

export const fixedArea = (prefix = 'A', name = 'โซน A'): FixedArea => ({ kind: 'FIXED', key: newKey(), name, prefix, count: 12, start: 1 })
export const freeArea = (name = 'พื้นที่นั่งอิสระ'): FreeArea => ({ kind: 'FREE', key: newKey(), name, capacity: 40 })

/** The labels the server will create: same rule as seatLabels() in src/routes/admin.js. */
export const seatLabelsOf = (a: FixedArea): string[] =>
  Array.from({ length: Math.max(0, a.count) }, (_, i) => `${a.prefix.trim().toUpperCase()}${String(a.start + i).padStart(2, '0')}`)

export function totalsOf(config: SpaceConfig): SpaceConfigTotals {
  const fixedSeats = config.areas.reduce((n, a) => n + (a.kind === 'FIXED' ? Math.max(0, a.count) : 0), 0)
  const freeCapacity = config.areas.reduce((n, a) => n + (a.kind === 'FREE' ? Math.max(0, a.capacity) : 0), 0)
  return { fixedSeats, freeCapacity, capacity: fixedSeats + freeCapacity }
}

/** Areas allowed for a mode; switching modes keeps what still fits and adds a default area. */
export function areasForMode(mode: SeatingMode, areas: SeatingArea[]): SeatingArea[] {
  const fixed = areas.filter((a): a is FixedArea => a.kind === 'FIXED')
  const free = areas.filter((a): a is FreeArea => a.kind === 'FREE')
  if (mode === 'FIXED_SEAT') return fixed.length ? fixed : [fixedArea()]
  if (mode === 'FREE_SEATING') return [free[0] ?? freeArea()]
  return [...(fixed.length ? fixed : [fixedArea()]), ...(free.length ? free : [freeArea()])]
}

/** Field errors keyed by `${area.key}.${field}` or a top-level field name. Empty = valid. */
export function validateConfig(config: SpaceConfig): Record<string, string> {
  const errors: Record<string, string> = {}
  if (!config.name.trim()) errors.name = 'กรอกชื่อพื้นที่'
  if (!config.floor.trim()) errors.floor = 'กรอกชั้น'
  const seen = new Map<string, string>()
  for (const a of config.areas) {
    if (!a.name.trim()) errors[`${a.key}.name`] = 'ตั้งชื่อโซน'
    if (a.kind === 'FIXED') {
      if (!Number.isInteger(a.count) || a.count < 1 || a.count > 200) errors[`${a.key}.count`] = 'จำนวนที่นั่ง 1–200'
      if (!Number.isInteger(a.start) || a.start < 0 || a.start > 999) errors[`${a.key}.start`] = 'เลขเริ่ม 0–999'
      const labels = seatLabelsOf(a)
      const bad = labels.find((l) => !SEAT_LABEL.test(l))
      if (bad) errors[`${a.key}.prefix`] = `รหัส ${bad} ใช้ได้เฉพาะ A–Z, 0–9, - ไม่เกิน 12 ตัว`
      const clash = labels.find((l) => seen.has(l))
      if (clash && !errors[`${a.key}.prefix`]) errors[`${a.key}.prefix`] = `รหัส ${clash} ซ้ำกับ ${seen.get(clash)}`
      labels.forEach((l) => seen.set(l, a.name || 'โซนอื่น'))
    } else if (!Number.isInteger(a.capacity) || a.capacity < 1 || a.capacity > 500) {
      errors[`${a.key}.capacity`] = 'ความจุ 1–500 คน'
    }
  }
  return errors
}

const seatsBody = (a: FixedArea) => ({ prefix: a.prefix.trim().toUpperCase(), count: a.count, start: a.start })

/** Creates the space through the existing admin endpoints. Throws the API's Thai error message. */
export async function applySpaceConfig(config: SpaceConfig): Promise<SaveResult> {
  const base = { buildingId: config.buildingId, name: config.name.trim(), floor: config.floor.trim(), description: config.description.trim() }
  const fixed = config.areas.filter((a): a is FixedArea => a.kind === 'FIXED')
  const free = config.areas.filter((a): a is FreeArea => a.kind === 'FREE')

  if (config.mode === 'FREE_SEATING') {
    const { id } = await createSpace({ ...base, category: 'coworking', capacity: free[0]?.capacity ?? 1 })
    return { spaceId: id, notSaved: [] }
  }

  const [first, ...rest] = fixed
  const { id } = await createSpace({ ...base, category: 'library', seats: seatsBody(first) })
  // One area needs no zones. Several: every area becomes a zone, including the first one's seats.
  if (fixed.length > 1 || config.mode === 'HYBRID') {
    const firstZone = await createZone(id, { name: first.name.trim() })
    const catalog = await getCatalog()
    const created = catalog.spaces.find((s: { id: string }) => s.id === id)?.seats ?? []
    await Promise.all(created.map((seat: { id: number }) => updateSeat(seat.id, { zoneId: firstZone.id })))
    for (const area of rest) {
      const zone = await createZone(id, { name: area.name.trim() })
      await addSeats(id, { ...seatsBody(area), zoneId: zone.id })
    }
  }
  return { spaceId: id, notSaved: config.mode === 'HYBRID' ? free : [] }
}
