import { Link } from 'react-router-dom'

/** "S" mark in KMUTT Orange + wordmark. The mark is decorative; the wordmark is the accessible name. */
export function BrandMark({ className = 'size-8 text-lg' }) {
  return (
    <span aria-hidden="true" className={`grid shrink-0 place-items-center rounded-[10px] bg-brand font-bold text-[#1C1917] ${className}`}>
      S
    </span>
  )
}

export default function Brand({ to = '/', suffix }) {
  return (
    <Link to={to} className="flex min-h-tap items-center gap-2.5 rounded-control font-bold text-ink no-underline">
      <BrandMark />
      <span className="text-[17px] tracking-[-0.01em]">
        seat<span className="text-brand">.</span>kmutt
      </span>
      {suffix && <span className="ml-1 rounded-pill bg-surface-2 px-2 py-0.5 text-xs font-semibold text-ink-muted">{suffix}</span>}
    </Link>
  )
}
