import { Link } from 'react-router-dom'

// One logo for the whole app: client/public/logo.svg (also the favicon). The navbar, login
// page, staff rail, onboarding and loading screen all render it through <BrandMark>, so its
// image, proportions and corner radius always match. Replace that file to change the logo.
export const LOGO_SRC = '/logo.svg'

/** The logo image. Decorative: the wordmark next to it is the accessible name. */
export function BrandMark({ className = 'size-8' }) {
  return (
    <img
      src={LOGO_SRC}
      alt=""
      aria-hidden="true"
      width="32"
      height="32"
      draggable="false"
      className={`shrink-0 select-none ${className}`}
    />
  )
}

/** Logo + "seat.kmutt" wordmark. `inverted` for dark backgrounds (login hero panel). */
export default function Brand({ to = '/', suffix, inverted = false }) {
  return (
    <Link
      to={to}
      className={`flex min-h-tap items-center gap-2.5 rounded-control font-bold no-underline ${inverted ? 'text-[#F5F5F4]' : 'text-ink'}`}
    >
      <BrandMark />
      <span className="text-[17px] tracking-[-0.01em]">
        seat<span className="text-brand">.</span>kmutt
      </span>
      {suffix && <span className="ml-1 rounded-pill bg-surface-2 px-2 py-0.5 text-xs font-semibold text-ink-muted">{suffix}</span>}
    </Link>
  )
}
