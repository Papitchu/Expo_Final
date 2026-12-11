// Form field styling shared by the auth screens (WCAG 1.4.11: border-input is >= 3:1 in both themes).
export const AUTH_INPUT =
  'h-12 w-full rounded-control border border-border-input bg-surface px-4 text-base text-ink shadow-xs placeholder:text-ink-subtle focus:border-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 aria-[invalid=true]:border-danger'

export const PASSWORD_MIN = 8

/** { expiresAt, resendAt } (ms) from an OTP request answer { expiresInSec, resendInSec }. */
export const timersFrom = (sent, at = Date.now()) => ({
  expiresAt: at + sent.expiresInSec * 1000,
  resendAt: at + sent.resendInSec * 1000,
})
