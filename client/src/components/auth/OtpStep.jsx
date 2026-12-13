import { ArrowLeft, MailCheck, RotateCw } from 'lucide-react'
import { useId, useRef, useState } from 'react'
import { formatClock, useNow } from '../../hooks/useNow.js'
import { Button } from '../ui.jsx'
import { AUTH_INPUT, timersFrom } from './fields.js'
import { t } from '../../i18n/index.js'

// Errors after which the current code can never work: the user needs a new one.
const DEAD_CODE = new Set(['otp_expired', 'otp_locked', 'otp_missing'])

/**
 * Step 2 of sign-up and password reset: enter the 6-digit code from the email.
 * One numeric field (autofill via one-time-code, paste with spaces or dashes works), an expiry
 * countdown, and resend after the cooldown. `children` adds fields (the new password) that are
 * submitted with the code; without them, a full 6-digit code submits by itself.
 */
export default function OtpStep({ email, timers, onTimers, onVerify, onResend, onBack, submitLabel, children }) {
  const now = useNow(1000)
  const id = useId()
  const formRef = useRef(null)
  const [code, setCode] = useState('')
  const [error, setError] = useState(null) // { message, code }
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const [resending, setResending] = useState(false)

  const expired = now >= timers.expiresAt
  const resendIn = Math.max(0, timers.resendAt - now)
  const dead = expired || DEAD_CODE.has(error?.code)

  async function verify(value) {
    if (busy) return
    if (!/^\d{6}$/.test(value)) {
      setError({ message: t('กรอกรหัส 6 หลักจากอีเมล') })
      return
    }
    setBusy(true)
    setError(null)
    setNotice('')
    try {
      await onVerify(value, new FormData(formRef.current))
    } catch (err) {
      setError({ message: err.message, code: err.code })
      if (DEAD_CODE.has(err.code)) setCode('')
      setBusy(false)
    }
  }

  async function resend() {
    setResending(true)
    setError(null)
    setNotice('')
    try {
      const sent = await onResend()
      onTimers(timersFrom(sent))
      setCode('')
      setNotice(t`ส่งรหัสใหม่ไปที่ ${email} แล้ว`)
    } catch (err) {
      if (err.data?.retryAfter) onTimers({ ...timers, resendAt: Date.now() + err.data.retryAfter * 1000 })
      setError({ message: err.message, code: err.code })
    } finally {
      setResending(false)
    }
  }

  function onChange(event) {
    const digits = event.target.value.replace(/\D/g, '').slice(0, 6)
    setCode(digits)
    if (error && !DEAD_CODE.has(error.code)) setError(null)
    if (digits.length === 6 && !children && !dead) verify(digits)
  }

  return (
    <form
      ref={formRef}
      noValidate
      className="space-y-5"
      onSubmit={(event) => {
        event.preventDefault()
        verify(code)
      }}
    >
      <div className="flex gap-3 rounded-control bg-surface-2 p-4 text-sm">
        <MailCheck className="mt-0.5 size-5 shrink-0 text-primary-ink" aria-hidden="true" />
        <p className="min-w-0 text-ink-muted">
          {t('ส่งรหัส 6 หลักไปที่')}
          {/* Own line so the address never splits mid-word; very long addresses still wrap. */}
          <strong className="block font-semibold text-ink [overflow-wrap:anywhere]">{email}</strong>
          {t('ตรวจกล่องจดหมายและโฟลเดอร์สแปม')}
        </p>
      </div>

      <div className="space-y-1.5">
        <label htmlFor={id} className="text-sm font-medium">{t('รหัสยืนยัน 6 หลัก')}</label>
        <input
          id={id}
          name="code"
          value={code}
          onChange={onChange}
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="[0-9]*"
          enterKeyHint="done"
          autoFocus
          disabled={dead}
          placeholder="••••••"
          aria-invalid={Boolean(error?.code) || undefined}
          aria-describedby={`${id}-timer`}
          className={`${AUTH_INPUT} h-14 text-center font-mono text-2xl tracking-[0.5em] tabular disabled:bg-surface-2 disabled:text-ink-subtle`}
        />
        <p id={`${id}-timer`} className={`text-xs tabular ${expired ? 'font-medium text-danger' : 'text-ink-muted'}`}>
          {expired ? t('รหัสหมดอายุแล้ว ขอรหัสใหม่ด้านล่าง') : t`รหัสหมดอายุใน ${formatClock(timers.expiresAt - now)}`}
        </p>
      </div>

      {children}

      {error && <p role="alert" className="rounded-control bg-danger-soft p-3 text-sm font-medium text-danger">{error.message}</p>}
      {notice && <p role="status" className="rounded-control bg-success-soft p-3 text-sm font-medium text-success">{notice}</p>}

      <Button type="submit" busy={busy} disabled={dead || code.length !== 6} className="w-full">
        {busy ? t('กำลังตรวจสอบ…') : submitLabel}
      </Button>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button variant="ghost" icon={ArrowLeft} onClick={onBack} className="px-3">{t('เปลี่ยนอีเมล')}</Button>
        <Button variant="secondary" icon={RotateCw} busy={resending} disabled={resendIn > 0} onClick={resend} className="px-4">
          {resendIn > 0 ? t`ส่งรหัสใหม่ใน ${Math.ceil(resendIn / 1000)} วิ` : t('ส่งรหัสใหม่')}
        </Button>
      </div>
    </form>
  )
}
