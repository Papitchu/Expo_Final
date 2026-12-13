import { crowdGlyphMarkup } from '../utils/crowdGlyph.js'
import { crowdLevel } from '../utils/density.js'
import { t } from '../i18n/index.js'

/** Shape cue: circle (low), half-filled circle (moderate), diamond (high). */
export function CrowdGlyph({ level, size = 16, className = '' }) {
  return (
    <span
      aria-hidden="true"
      className={`inline-flex shrink-0 ${className}`}
      dangerouslySetInnerHTML={{ __html: crowdGlyphMarkup(level, size) }}
    />
  )
}

const TONE = {
  low: 'bg-crowd-low-soft text-crowd-low-ink',
  moderate: 'bg-crowd-moderate-soft text-crowd-moderate-ink',
  high: 'bg-crowd-high-soft text-crowd-high-ink',
}

/** Pill badge: glyph + Thai label + percentage, e.g. "ว่าง • 35%". `solid` sits on photos. */
export default function CrowdBadge({ density, solid = false, className = '' }) {
  const { level, label, pct } = crowdLevel(density)
  return (
    <span
      className={`inline-flex h-6 items-center gap-1.5 rounded-pill px-2.5 text-[13px] font-semibold whitespace-nowrap tabular ${
        solid ? 'bg-surface text-ink shadow-xs' : TONE[level]
      } ${className}`}
    >
      <CrowdGlyph level={level} size={12} />
      {label} • {pct}%
    </span>
  )
}

/** Thin occupancy meter; always shown next to a CrowdBadge, never alone. */
export function CrowdMeter({ density, className = '' }) {
  const { level, pct } = crowdLevel(density)
  const fill = { low: 'bg-crowd-low', moderate: 'bg-crowd-moderate', high: 'bg-crowd-high' }[level]
  return (
    <span aria-hidden="true" className={`block h-1 overflow-hidden rounded-pill bg-surface-2 ${className}`}>
      <span className={`block h-full rounded-pill ${fill}`} style={{ width: `${Math.max(pct, 3)}%` }} />
    </span>
  )
}

export function CrowdLegend({ className = '' }) {
  const items = [
    ['low', t('ว่าง < 50%')],
    ['moderate', t('ปานกลาง 50–79%')],
    ['high', t('หนาแน่น ≥ 80%')],
  ]
  return (
    <ul className={`flex flex-wrap gap-x-4 gap-y-1 text-sm text-ink-muted ${className}`} aria-label={t("คำอธิบายสัญลักษณ์ความหนาแน่น")}>
      {items.map(([level, text]) => (
        <li key={level} className="inline-flex items-center gap-1.5">
          <CrowdGlyph level={level} size={14} /> {text}
        </li>
      ))}
    </ul>
  )
}
