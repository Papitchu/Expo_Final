import { ClipboardList } from 'lucide-react'
import { spaceFacilities, spaceRules } from '../utils/amenities.js'
import { t } from '../i18n/index.js'

/** Facilities as icon chips. Renders nothing when the space lists none. */
export function FacilityList({ space, title = t('สิ่งอำนวยความสะดวก'), className = '' }) {
  const items = spaceFacilities(space)
  if (!items.length) return null
  return (
    <section aria-label={title} className={className}>
      <h3 className="mb-2 text-sm font-semibold">{title}</h3>
      <ul className="flex flex-wrap gap-2">
        {items.map(({ value, label, en, Icon }) => (
          <li
            key={value}
            title={en || undefined}
            className="inline-flex min-h-8 items-center gap-1.5 rounded-pill border border-border bg-surface px-3 text-sm text-ink"
          >
            <Icon className="size-4 text-ink-muted" aria-hidden="true" />
            {label}
          </li>
        ))}
      </ul>
    </section>
  )
}

/**
 * The space's usage rules. `prominent` frames them as a card for the confirm step, so
 * students read them right before they book.
 */
export function RuleList({ space, prominent = false, className = '' }) {
  const items = spaceRules(space)
  if (!items.length) return null
  // On the tinted card, secondary text uses the tint's own ink instead of gray.
  const subtle = prominent ? 'text-primary-soft-ink/80' : 'text-ink-subtle'
  const list = (
    <ul className="space-y-2">
      {items.map(({ value, label, en, Icon }) => (
        <li key={value} className="flex items-start gap-2.5 text-sm">
          <Icon className="mt-0.5 size-4 shrink-0 text-primary-ink" aria-hidden="true" />
          <span>
            {label}
            {en && <span className={`block text-xs ${subtle}`}>{en}</span>}
          </span>
        </li>
      ))}
    </ul>
  )
  if (!prominent) {
    return (
      <section aria-label={t("กฎการใช้พื้นที่")} className={className}>
        <h3 className="mb-2 text-sm font-semibold">{t('กฎการใช้พื้นที่')}</h3>
        {list}
      </section>
    )
  }
  return (
    <section aria-labelledby="space-rules-title" className={`rounded-card border border-primary/30 bg-primary-soft/40 p-4 ${className}`}>
      <h3 id="space-rules-title" className="mb-3 flex items-center gap-2 text-sm font-semibold">
        <ClipboardList className="size-4 text-primary-ink" aria-hidden="true" />
        {t('กฎของพื้นที่นี้ · โปรดอ่านก่อนยืนยัน')}
      </h3>
      {list}
    </section>
  )
}
