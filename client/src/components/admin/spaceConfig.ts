// Seating-mode model, validation and save logic for AdminSpaceConfig.tsx. Three seating modes:
//   FIXED_SEAT   — numbered seats (A01, A02…), grouped in zones; the monitor shows a seat grid.
//   FREE_SEATING — sit anywhere; the monitor shows live aggregate capacity ("42/100 ที่นั่ง").
//   HYBRID       — numbered-seat zones plus free-seating areas in the same space.
//
// Saving is one request (POST /api/admin/spaces with `seatingMode` and `zones`), so the space,
// its zones (numbered-seat or walk-in with a capacity) and its seats are created together.
import { createSpace } from '../../services/admin.js'
import { t } from '../../i18n/index.js'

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
  /** Optional English display name; empty = English mode shows `name`. */
  nameEn?: string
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
}

/* ------------------------------------------------------------------ pure helpers */

const SEAT_LABEL = /^[A-Za-z0-9-]{1,12}$/
let keySeq = 0
const newKey = () => `area-${Date.now().toString(36)}-${keySeq++}`

export const fixedArea = (prefix = 'A', name = t('โซน A')): FixedArea => ({ kind: 'FIXED', key: newKey(), name, prefix, count: 12, start: 1 })
export const freeArea = (name = t('โซน Walk-in')): FreeArea => ({ kind: 'FREE', key: newKey(), name, capacity: 40 })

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
  if (mode === 'FREE_SEATING') return free.length ? free : [freeArea()]
  return [...(fixed.length ? fixed : [fixedArea()]), ...(free.length ? free : [freeArea()])]
}

/** Field errors keyed by `${area.key}.${field}` or a top-level field name. Empty = valid. */
export function validateConfig(config: SpaceConfig): Record<string, string> {
  const errors: Record<string, string> = {}
  if (!config.name.trim()) errors.name = t('กรอกชื่อพื้นที่')
  if (!config.floor.trim()) errors.floor = t('กรอกชั้น')
  const seen = new Map<string, string>()
  for (const a of config.areas) {
    if (!a.name.trim()) errors[`${a.key}.name`] = t('ตั้งชื่อโซน')
    if (a.kind === 'FIXED') {
      if (!Number.isInteger(a.count) || a.count < 1 || a.count > 200) errors[`${a.key}.count`] = t('จำนวนที่นั่ง 1–200')
      if (!Number.isInteger(a.start) || a.start < 0 || a.start > 999) errors[`${a.key}.start`] = t('เลขเริ่ม 0–999')
      const labels = seatLabelsOf(a)
      const bad = labels.find((l) => !SEAT_LABEL.test(l))
      if (bad) errors[`${a.key}.prefix`] = t`รหัส ${bad} ใช้ได้เฉพาะ A–Z, 0–9, - ไม่เกิน 12 ตัว`
      const clash = labels.find((l) => seen.has(l))
      if (clash && !errors[`${a.key}.prefix`]) errors[`${a.key}.prefix`] = t`รหัส ${clash} ซ้ำกับ ${seen.get(clash)}`
      labels.forEach((l) => seen.set(l, a.name || t('โซนอื่น')))
    } else if (!Number.isInteger(a.capacity) || a.capacity < 1 || a.capacity > 500) {
      errors[`${a.key}.capacity`] = t('ความจุ 1–500 คน')
    }
  }
  return errors
}

const seatsBody = (a: FixedArea) => ({ prefix: a.prefix.trim().toUpperCase(), count: a.count, start: a.start })

/** The POST /api/admin/spaces body for a config (exported for tests). */
export function spaceBody(config: SpaceConfig) {
  const base = {
    buildingId: config.buildingId,
    name: config.name.trim(),
    nameEn: (config.nameEn ?? '').trim(),
    floor: config.floor.trim(),
    description: config.description.trim(),
    seatingMode: config.mode,
    category: config.mode === 'FREE_SEATING' ? 'coworking' : 'library',
  }
  const areas = areasForMode(config.mode, config.areas)
  // One area needs no zone: the whole space is it (A01… seats, or one walk-in capacity).
  if (areas.length === 1 && config.mode !== 'HYBRID') {
    const [only] = areas
    return only.kind === 'FIXED' ? { ...base, seats: seatsBody(only) } : { ...base, capacity: only.capacity }
  }
  return {
    ...base,
    zones: areas.map((a) => (a.kind === 'FIXED'
      ? { name: a.name.trim(), seatingMode: 'FIXED_SEAT', seats: seatsBody(a) }
      : { name: a.name.trim(), seatingMode: 'FREE_SEATING', capacity: a.capacity })),
  }
}

/** Creates the space, its zones and seats in one request. Throws the API's Thai error message. */
export async function applySpaceConfig(config: SpaceConfig): Promise<SaveResult> {
  const { id } = await createSpace(spaceBody(config))
  return { spaceId: id }
}
