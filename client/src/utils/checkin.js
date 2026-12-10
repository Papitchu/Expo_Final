/**
 * The value inside a booking's check-in QR: a link to the staff scan page carrying the
 * booking's unguessable check-in code. Staff can scan it with the in-app scanner
 * (/admin/scan) or a phone camera, which opens the same page.
 */
export function checkinUrl(code) {
  return `${window.location.origin}/admin/scan?code=${encodeURIComponent(code)}`
}

/** Pulls the check-in code out of a scanned value: a checkinUrl() link, the bare code, or the printed booking code. */
export function codeFromScan(value) {
  const text = String(value || '').trim()
  try {
    return new URL(text).searchParams.get('code') || ''
  } catch {
    return /^[A-Za-z0-9_-]{6,64}$/.test(text) ? text : ''
  }
}
