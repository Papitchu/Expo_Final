// Shared UI primitives (.impeccable/design-full.md §6). Tokens only — no raw hex.
import { AlertCircle, Info, Loader2, RotateCw } from 'lucide-react'
import { Link } from 'react-router-dom'
import { buttonClass } from './buttonClass.js'

export function Button({ variant = 'primary', busy = false, icon: Icon, children, className = '', ...props }) {
  return (
    <button type="button" className={buttonClass(variant, className)} disabled={busy || props.disabled} {...props}>
      {busy ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : Icon && <Icon className="size-[18px]" aria-hidden="true" />}
      {children}
    </button>
  )
}

export function LinkButton({ variant = 'primary', icon: Icon, children, className = '', ...props }) {
  return (
    <Link className={buttonClass(variant, className)} {...props}>
      {Icon && <Icon className="size-[18px]" aria-hidden="true" />}
      {children}
    </Link>
  )
}

export function IconButton({ label, icon: Icon, className = '', ...props }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={`grid size-11 shrink-0 place-items-center rounded-control text-ink-muted transition-colors hover:bg-surface-2 hover:text-ink ${className}`}
      {...props}
    >
      <Icon className="size-5" aria-hidden="true" />
    </button>
  )
}

export function Card({ as: Tag = 'div', className = '', children, ...props }) {
  return (
    <Tag className={`card ${className}`} {...props}>
      {children}
    </Tag>
  )
}

/** Page title block. */
export function PageHeader({ title, description, actions, eyebrow }) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
      <div className="min-w-0">
        {eyebrow && <p className="mb-1 text-sm font-semibold text-primary-ink">{eyebrow}</p>}
        <h1 className="text-[26px] leading-9 font-bold tracking-[-0.01em] md:text-h1">{title}</h1>
        {description && <p className="mt-1 max-w-[70ch] text-ink-muted">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  )
}

export function SectionTitle({ id, children, action }) {
  return (
    <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
      <h2 id={id} className="text-h2 font-semibold">{children}</h2>
      {action}
    </div>
  )
}

/** Choice chip (filters). Selected = soft orange + check. */
export function Chip({ selected, children, icon: Icon, className = '', ...props }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      className={`inline-flex min-h-11 items-center gap-1.5 rounded-pill border px-4 text-sm font-medium whitespace-nowrap transition-colors md:min-h-10 ${
        selected
          ? 'border-primary/40 bg-primary-soft text-primary-soft-ink'
          : 'border-border bg-surface text-ink-muted hover:border-border-strong hover:text-ink'
      } ${className}`}
      {...props}
    >
      {Icon && <Icon className="size-4" aria-hidden="true" />}
      {children}
    </button>
  )
}

/** Segmented control: `options` = [{ id, label }]. */
export function Segmented({ label, options, value, onChange, className = '' }) {
  return (
    <div role="tablist" aria-label={label} className={`inline-flex rounded-control bg-surface-2 p-1 ${className}`}>
      {options.map((o) => {
        const active = value === o.id
        return (
          <button
            key={o.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(o.id)}
            className={`min-h-9 flex-1 rounded-[8px] px-4 text-sm font-medium whitespace-nowrap transition-[background-color,color,box-shadow] ${
              active ? 'bg-surface text-ink shadow-xs dark:bg-border' : 'text-ink-muted hover:text-ink'
            }`}
          >
            {o.label}
            {o.count != null && <span className="ml-1.5 tabular text-ink-muted">{o.count}</span>}
          </button>
        )
      })}
    </div>
  )
}

const TONES = {
  neutral: 'bg-surface-2 text-ink-muted',
  primary: 'bg-primary-soft text-primary-soft-ink',
  success: 'bg-success-soft text-success',
  warning: 'bg-warning-soft text-warning',
  danger: 'bg-danger-soft text-danger',
}

export function Badge({ tone = 'neutral', icon: Icon, children, className = '' }) {
  return (
    <span className={`inline-flex h-6 items-center gap-1 rounded-pill px-2.5 text-[13px] font-semibold whitespace-nowrap ${TONES[tone]} ${className}`}>
      {Icon && <Icon className="size-3.5" aria-hidden="true" />}
      {children}
    </span>
  )
}

/** Small label for anything that is not live, verified data. */
export function DemoTag({ children = 'ข้อมูลตัวอย่าง', className = '' }) {
  return (
    <span className={`inline-flex h-6 items-center rounded-pill border border-dashed border-border-strong px-2 text-xs font-medium text-ink-muted ${className}`}>
      {children}
    </span>
  )
}

export function Callout({ tone = 'primary', icon: Icon = Info, title, children, className = '' }) {
  const tones = {
    primary: 'bg-primary-soft text-primary-soft-ink',
    neutral: 'bg-surface-2 text-ink-muted',
    warning: 'bg-warning-soft text-warning',
    danger: 'bg-danger-soft text-danger',
    success: 'bg-crowd-low-soft text-crowd-low-ink',
  }
  return (
    <div className={`flex gap-3 rounded-control p-4 text-sm ${tones[tone]} ${className}`}>
      <Icon className="mt-0.5 size-[18px] shrink-0" aria-hidden="true" />
      <div className="min-w-0 space-y-1">
        {title && <p className="font-semibold">{title}</p>}
        <div className="leading-6">{children}</div>
      </div>
    </div>
  )
}

export function ErrorState({ message, onRetry, className = '' }) {
  return (
    <div role="alert" className={`flex flex-wrap items-center gap-3 rounded-control bg-danger-soft p-4 text-sm text-danger ${className}`}>
      <AlertCircle className="size-5 shrink-0" aria-hidden="true" />
      <p className="min-w-0 flex-1 font-medium">{message}</p>
      {onRetry && (
        <button type="button" onClick={onRetry} className="inline-flex min-h-tap items-center gap-1.5 rounded-control px-3 font-semibold hover:bg-danger/10">
          <RotateCw className="size-4" aria-hidden="true" /> ลองอีกครั้ง
        </button>
      )}
    </div>
  )
}

export function EmptyState({ icon: Icon, title, children, action, className = '' }) {
  return (
    <div className={`flex flex-col items-center gap-3 px-6 py-10 text-center ${className}`}>
      {Icon && (
        <span className="grid size-12 place-items-center rounded-full bg-surface-2 text-ink-muted">
          <Icon className="size-6" aria-hidden="true" />
        </span>
      )}
      <p className="font-semibold">{title}</p>
      {children && <p className="max-w-sm text-sm text-ink-muted">{children}</p>}
      {action}
    </div>
  )
}

export function Skeleton({ className = '' }) {
  return <div aria-hidden="true" className={`rounded-control bg-surface-2 ${className}`} />
}

/** Definition rows for detail screens. */
export function DetailList({ items }) {
  return (
    <dl className="divide-y divide-border">
      {items.filter(Boolean).map(([term, value]) => (
        <div key={term} className="flex flex-wrap justify-between gap-x-6 gap-y-0.5 py-3">
          <dt className="text-sm text-ink-muted">{term}</dt>
          <dd className="min-w-0 text-right font-medium break-words">{value}</dd>
        </div>
      ))}
    </dl>
  )
}
