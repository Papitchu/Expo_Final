// Crowd shapes (.impeccable/design-full.md §2.3): circle = low, half circle = moderate, diamond = high.
// Fills are the same in both themes; a white keyline keeps them legible on any map tile.
const FILL = { low: '#22C55E', moderate: '#FBBF24', high: '#EF4444' }
const EDGE = '#1C1917'

const SHAPES = {
  low: `<circle cx="8" cy="8" r="6.25" fill="${FILL.low}" stroke="${EDGE}" stroke-width="1.5"/>`,
  moderate:
    `<circle cx="8" cy="8" r="6.25" fill="#fff"/><path d="M8 1.75a6.25 6.25 0 0 0 0 12.5z" fill="${FILL.moderate}"/>` +
    `<circle cx="8" cy="8" r="6.25" fill="none" stroke="${EDGE}" stroke-width="1.5"/>`,
  high: `<path d="M8 1.25 14.75 8 8 14.75 1.25 8z" fill="${FILL.high}" stroke="${EDGE}" stroke-width="1.5" stroke-linejoin="round"/>`,
}

/** SVG markup for a crowd shape — shared by React UI and Google Maps marker DOM. */
export function crowdGlyphMarkup(level, size = 16) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 16 16" aria-hidden="true" focusable="false">${SHAPES[level]}</svg>`
}

export const CROWD_FILL = FILL
