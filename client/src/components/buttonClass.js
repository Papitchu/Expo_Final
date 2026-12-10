// Button styling shared by <Button>, <LinkButton> and plain links/buttons (.impeccable/design-full.md §6).
const BTN_BASE =
  'inline-flex min-h-tap items-center justify-center gap-2 rounded-control px-5 text-[15px] font-semibold no-underline transition-[background-color,color,box-shadow,transform] active:scale-[0.98] disabled:pointer-events-none disabled:opacity-45'

const BTN_VARIANTS = {
  // Disabled primary goes neutral (not faded orange) so it never reads as an available action.
  primary:
    'bg-primary text-on-primary shadow-xs hover:bg-primary-hover disabled:border disabled:border-border disabled:bg-surface-2 disabled:text-ink-subtle disabled:opacity-100 disabled:shadow-none',
  secondary: 'border border-border-strong bg-surface text-ink shadow-xs hover:bg-surface-2',
  ghost: 'text-ink-muted hover:bg-surface-2 hover:text-ink',
  danger: 'bg-danger text-white hover:opacity-90 dark:text-canvas',
  'danger-ghost': 'text-danger hover:bg-danger-soft',
}

export function buttonClass(variant = 'primary', className = '') {
  return `${BTN_BASE} ${BTN_VARIANTS[variant]} ${className}`
}
