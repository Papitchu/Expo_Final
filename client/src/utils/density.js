import { buildingPosition } from './geo.js'
import { t } from '../i18n/index.js'

/**
 * Crowd level for an occupancy ratio (0–1). Thresholds 50% / 80% (.impeccable/design-full.md §3).
 * Every UI shows shape + label + percentage, never colour alone.
 */
export function crowdLevel(density) {
  const ratio = Number.isFinite(density) ? Math.max(0, density) : 0
  const pct = Math.min(100, Math.round(ratio * 100))
  if (ratio >= 1) return { level: 'high', label: t('เต็ม'), pct }
  if (ratio >= 0.8) return { level: 'high', label: t('หนาแน่น'), pct }
  if (ratio >= 0.5) return { level: 'moderate', label: t('ปานกลาง'), pct }
  return { level: 'low', label: t('ว่าง'), pct }
}


/**
 * Roll spaces up into one entry per building (for map pins and the synced list).
 * The pin sits on the building's own coordinates from /admin/spaces; only a building
 * without coordinates falls back to the middle of its reading areas.
 */
export function groupByBuilding(spaces) {
  const groups = new Map()
  for (const s of spaces) {
    const g = groups.get(s.building) ?? {
      name: s.building, nameEn: s.buildingEn ?? null, buildingId: s.buildingId ?? null, spaces: [], activeCount: 0, capacity: 0,
      // Every space in a building shares the building's opening hours.
      hours: s.hours ?? null,
      own: { lat: s.buildingLat, lng: s.buildingLng },
    }
    g.spaces.push(s)
    g.activeCount += s.activeCount
    g.capacity += s.capacity
    groups.set(s.building, g)
  }
  return [...groups.values()].flatMap(({ own, ...g }) => {
    const pos = buildingPosition(own, g.spaces)
    if (!pos) return []
    return [{ ...g, ...pos, density: g.capacity ? Math.min(g.activeCount / g.capacity, 1) : 0 }]
  })
}
