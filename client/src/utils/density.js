/**
 * Crowd level for an occupancy ratio (0–1). Thresholds 50% / 80% (DESIGN.md §3).
 * Every UI shows shape + label + percentage, never colour alone.
 */
export function crowdLevel(density) {
  const ratio = Number.isFinite(density) ? Math.max(0, density) : 0
  const pct = Math.min(100, Math.round(ratio * 100))
  if (ratio >= 1) return { level: 'high', label: 'เต็ม', pct }
  if (ratio >= 0.8) return { level: 'high', label: 'หนาแน่น', pct }
  if (ratio >= 0.5) return { level: 'moderate', label: 'ปานกลาง', pct }
  return { level: 'low', label: 'ว่าง', pct }
}


/** Roll spaces up into one entry per building (for map pins and the synced list). */
export function groupByBuilding(spaces) {
  const groups = new Map()
  for (const s of spaces) {
    const g = groups.get(s.building) ?? { name: s.building, spaces: [], activeCount: 0, capacity: 0, lat: 0, lng: 0 }
    g.spaces.push(s)
    g.activeCount += s.activeCount
    g.capacity += s.capacity
    g.lat += s.lat
    g.lng += s.lng
    groups.set(s.building, g)
  }
  return [...groups.values()].map((g) => ({
    ...g,
    lat: g.lat / g.spaces.length,
    lng: g.lng / g.spaces.length,
    density: g.capacity ? Math.min(g.activeCount / g.capacity, 1) : 0,
  }))
}
