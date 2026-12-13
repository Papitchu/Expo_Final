// The session lives in an httpOnly cookie set by the server; fetch sends it automatically
// (same origin: Vite proxies /api in dev, Vercel serves both in production).
import { devEvent } from '../utils/devMonitor.js'
import { t } from '../i18n/index.js'

export class ApiError extends Error {
  /** `data` is the full error body: e.g. { code, retryAfter, attemptsLeft } for OTP errors. */
  constructor(message, status, data = {}) {
    super(message)
    this.status = status
    this.code = data.code
    this.data = data
  }
}

let onUnauthorized = () => {}
/** AuthContext registers a callback for expired/invalid sessions. */
export function setUnauthorizedHandler(handler) {
  onUnauthorized = handler
}

/**
 * JSON by default. Pass `file` (a Blob) to send it as the raw request body with its own
 * Content-Type: used for admin image uploads.
 */
export async function api(path, { method = 'GET', body, file } = {}) {
  const started = performance.now()
  // Dev monitor only (no-op in production). Never logs request bodies: they can hold passwords.
  const log = (status, error) =>
    devEvent('api', `${method} /api${path} → ${status || 'network error'}`, {
      method, path: `/api${path}`, status, ms: Math.round(performance.now() - started), error,
      ...(file ? { upload: `${file.type}, ${file.size} bytes` } : {}),
    })
  let res
  try {
    res = await fetch(`/api${path}`, {
      method,
      headers: file ? { 'Content-Type': file.type } : body ? { 'Content-Type': 'application/json' } : {},
      body: file ?? (body ? JSON.stringify(body) : undefined),
    })
  } catch (err) {
    log(0, err?.message)
    throw new ApiError(t('เชื่อมต่อเซิร์ฟเวอร์ไม่สำเร็จ'), 0)
  }
  const data = await res.json().catch(() => ({}))
  log(res.status, res.ok ? undefined : data.error)
  if (res.status === 401 && !path.startsWith('/auth/')) onUnauthorized()
  if (!res.ok) throw new ApiError(t(data.error) || t('เชื่อมต่อเซิร์ฟเวอร์ไม่สำเร็จ'), res.status, data)
  return data
}
