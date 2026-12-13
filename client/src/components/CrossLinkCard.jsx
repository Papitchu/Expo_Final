import { ArrowRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { t } from '../i18n/index.js'

/** Whole-card link to a related job on another page. */
export default function CrossLinkCard({ to, title, description, icon: Icon, cta = t('ไปที่หน้านี้') }) {
  return (
    <Link
      to={to}
      className="card group flex h-full flex-col gap-4 border border-transparent p-5 text-ink no-underline transition-[border-color,box-shadow,transform] hover:border-primary hover:shadow-raised hover:outline-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring active:scale-[0.99] md:p-6"
    >
      {Icon && (
        <span className="grid size-11 place-items-center rounded-control bg-primary-soft text-primary-soft-ink">
          <Icon className="size-5" aria-hidden="true" />
        </span>
      )}
      <span className="flex-1 space-y-1">
        <span className="block text-h3 font-semibold">{title}</span>
        {description && <span className="block text-sm text-ink-muted">{description}</span>}
      </span>
      <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary-ink">
        {cta}
        <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
      </span>
    </Link>
  )
}

/** Slim banner variant for the end of task pages. */
export function CrossLinkBanner({ items }) {
  return (
    <div className={`card grid divide-y divide-border ${items.length > 1 ? 'sm:grid-cols-2 sm:divide-x sm:divide-y-0' : ''}`}>
      {items.map(({ to, icon: Icon, title, value, description }) => (
        <Link key={to} to={to} className="group flex items-center gap-4 p-5 text-ink no-underline transition-colors first:rounded-t-card last:rounded-b-card hover:bg-surface-2 sm:first:rounded-l-card sm:first:rounded-tr-none sm:last:rounded-r-card sm:last:rounded-bl-none">
          <span className="grid size-11 shrink-0 place-items-center rounded-control bg-primary-soft text-primary-soft-ink">
            <Icon className="size-5" aria-hidden="true" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm text-ink-muted">{title}</span>
            <span className="block break-words font-semibold">{value}</span>
            {description && <span className="block text-sm text-ink-subtle">{description}</span>}
          </span>
          <ArrowRight className="size-5 shrink-0 text-ink-subtle transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
        </Link>
      ))}
    </div>
  )
}
