/**
 * Coordinates shared by every map in the app (student map on `/`, admin pin picker).
 * Both the Google map and the schematic plan read pins from here, so a pin placed in
 * /admin/spaces lands on the same spot students see.
 */

/** KMUTT Bangmod campus, roughly. The plan always shows at least this area. */
export const CAMPUS_BOUNDS = { south: 13.6478, north: 13.6535, west: 100.4912, east: 100.4975 }
export const CAMPUS_CENTER = {
  lat: (CAMPUS_BOUNDS.south + CAMPUS_BOUNDS.north) / 2,
  lng: (CAMPUS_BOUNDS.west + CAMPUS_BOUNDS.east) / 2,
}

/** 6 decimals ≈ 11 cm: finer than a pin can be placed, coarse enough to read. */
export const roundCoord = (value) => Math.round(value * 1e6) / 1e6

export const isLatLng = (p) =>
  p != null && Number.isFinite(p.lat) && Number.isFinite(p.lng) && Math.abs(p.lat) <= 90 && Math.abs(p.lng) <= 180

/** Form strings → { lat, lng } or null when either is blank or out of range. */
export function parseLatLng(lat, lng) {
  if (String(lat ?? '').trim() === '' || String(lng ?? '').trim() === '') return null
  const p = { lat: Number(lat), lng: Number(lng) }
  return isLatLng(p) ? p : null
}

/**
 * Where each building's pin goes: the building's own coordinates (set in /admin/spaces),
 * or, when a building has none, the middle of its reading areas.
 */
export function buildingPosition(building, spaces = []) {
  if (isLatLng(building)) return { lat: building.lat, lng: building.lng }
  const placed = spaces.filter(isLatLng)
  if (!placed.length) return null
  return {
    lat: placed.reduce((s, p) => s + p.lat, 0) / placed.length,
    lng: placed.reduce((s, p) => s + p.lng, 0) / placed.length,
  }
}

const M_PER_DEG_LAT = 111_320

/**
 * A true-to-scale frame for the schematic plan: the campus plus every given point, with the
 * same metres per pixel on both axes, stretched only along the short side to fill `width`×`height`.
 */
export function planFrame(points, width, height) {
  let { south, north, west, east } = CAMPUS_BOUNDS
  for (const p of points) {
    if (!isLatLng(p)) continue
    south = Math.min(south, p.lat)
    north = Math.max(north, p.lat)
    west = Math.min(west, p.lng)
    east = Math.max(east, p.lng)
  }
  const centerLat = (south + north) / 2
  const centerLng = (west + east) / 2
  const mPerDegLng = M_PER_DEG_LAT * Math.cos((centerLat * Math.PI) / 180)
  const pad = 1.12 // breathing room so edge pins and their labels stay inside
  const spanX = (east - west) * mPerDegLng * pad
  const spanY = (north - south) * M_PER_DEG_LAT * pad
  const w = Math.max(width, 1)
  const h = Math.max(height, 1)
  const metresPerPx = Math.max(spanX / w, spanY / h, 0.01)
  return { centerLat, centerLng, mPerDegLng, metresPerPx, width: w, height: h }
}

/** lat/lng → pixel position inside the frame (may fall outside for far-away points). */
export function toPlan(p, f) {
  return {
    x: f.width / 2 + ((p.lng - f.centerLng) * f.mPerDegLng) / f.metresPerPx,
    y: f.height / 2 - ((p.lat - f.centerLat) * M_PER_DEG_LAT) / f.metresPerPx,
  }
}

/** Pixel position inside the frame → lat/lng, rounded with roundCoord. Inverse of toPlan. */
export function fromPlan(x, y, f) {
  return {
    lat: roundCoord(f.centerLat - ((y - f.height / 2) * f.metresPerPx) / M_PER_DEG_LAT),
    lng: roundCoord(f.centerLng + ((x - f.width / 2) * f.metresPerPx) / f.mPerDegLng),
  }
}

/** Grid spacing in px for a ~50 m (or coarser) grid, so the plan reads as a scale drawing. */
export function gridStep(f) {
  for (const m of [50, 100, 250, 500, 1000, 5000]) {
    if (m / f.metresPerPx >= 28) return { px: m / f.metresPerPx, metres: m }
  }
  return { px: 10_000 / f.metresPerPx, metres: 10_000 }
}
