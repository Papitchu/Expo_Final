// Sign in, and "forgot password" (?mode=forgot): email → 6-digit code → new password.
// New accounts come from /register; the server never creates one at sign-in.
import { ArrowLeft, ArrowRight } from 'lucide-react'
import { useState } from 'react'
import { Link, Navigate, useSearchParams } from 'react-router-dom'
import AuthShell from '../components/auth/AuthShell.jsx'
import { AUTH_INPUT, PASSWORD_MIN, timersFrom } from '../components/auth/fields.js'
import OtpStep from '../components/auth/OtpStep.jsx'
import PasswordField from '../components/auth/PasswordField.jsx'
import { Button } from '../components/ui.jsx'
import { useAuth } from '../context/auth.js'
import { forgotPassword, resetPassword } from '../services/auth.js'
import { KMUTT_EMAIL_DOMAIN, isKmuttEmail } from '../utils/email.js'

/** Only allow same-app relative redirects (blocks //evil.com). */
function safeNext(value) {
  return value && value.startsWith('/') && !value.startsWith('//') ? value : '/'
}

function EmailField({ id, value, onChange, invalid }) {
  return (
    <label className="block space-y-1.5">
      <span className="text-sm font-medium">อีเมลมหาวิทยาลัย</span>
      <input
        autoComplete="username"
        name="email"
        type="email"
        inputMode="email"
        placeholder={`name@${KMUTT_EMAIL_DOMAIN}`}
        required
        value={value}
        onChange={onChange}
        className={AUTH_INPUT}
        aria-describedby={`${id}-help`}
        aria-invalid={invalid || undefined}
      />
      <span id={`${id}-help`} className="block text-xs text-ink-subtle">ต้องลงท้ายด้วย @{KMUTT_EMAIL_DOMAIN}</span>
    </label>
  )
}

const ErrorText = ({ children }) => (
  <p role="alert" className="rounded-control bg-danger-soft p-3 text-sm font-medium text-danger">{children}</p>
)

function SignInForm({ email, setEmail, onForgot }) {
  const { login } = useAuth()
  const [error, setError] = useState(null) // { message, code }
  const [busy, setBusy] = useState(false)

  async function submit(event) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const value = email.trim()
    // Checked here for a clear message; the server enforces the same rule.
    if (!isKmuttEmail(value)) {
      setError({ message: `เข้าสู่ระบบได้เฉพาะอีเมล @${KMUTT_EMAIL_DOMAIN} เท่านั้น`, code: 'invalid_email' })
      event.currentTarget.elements.email.focus()
      return
    }
    if (!String(form.get('password'))) {
      setError({ message: 'กรอกรหัสผ่าน' })
      return
    }
    setBusy(true)
    setError(null)
    try {
      await login(value, String(form.get('password')))
    } catch (err) {
      setError({ message: err.message, code: err.code })
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="space-y-5" noValidate>
      <EmailField
        id="login-email"
        value={email}
        onChange={(e) => {
          setEmail(e.target.value)
          if (error) setError(null)
        }}
        invalid={error?.code === 'invalid_email'}
      />
      <PasswordField
        label="รหัสผ่าน"
        autoComplete="current-password"
        required
        invalid={error?.code === 'bad_credentials'}
        labelAction={
          <button type="button" onClick={onForgot} className="min-h-6 text-sm font-semibold text-primary-ink underline-offset-4 hover:underline">
            ลืมรหัสผ่าน?
          </button>
        }
      />
      {error && (
        <ErrorText>
          {error.message}
          {error.code === 'email_unverified' && (
            <Link to="/register" className="mt-1 block font-semibold underline underline-offset-4">ไปที่หน้าสมัครสมาชิก</Link>
          )}
        </ErrorText>
      )}
      <Button type="submit" busy={busy} className="w-full">
        {busy ? 'กำลังเข้าสู่ระบบ…' : 'เข้าสู่ระบบ'}
        {!busy && <ArrowRight className="size-[18px]" aria-hidden="true" />}
      </Button>
    </form>
  )
}

function ForgotPasswordFlow({ email, setEmail, onDone }) {
  const { signIn } = useAuth()
  const [timers, setTimers] = useState(null) // set once the request went through: step 2
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const normalized = email.trim().toLowerCase()

  async function submitEmail(event) {
    event.preventDefault()
    if (!isKmuttEmail(normalized)) {
      setError(`ใช้ได้เฉพาะอีเมล @${KMUTT_EMAIL_DOMAIN} เท่านั้น`)
      event.currentTarget.elements.email.focus()
      return
    }
    setBusy(true)
    setError('')
    try {
      setTimers(timersFrom(await forgotPassword(normalized)))
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  async function verify(code, form) {
    const password = String(form.get('newPassword') ?? '')
    if (password.length < PASSWORD_MIN) throw new Error(`รหัสผ่านใหม่ต้องมีอย่างน้อย ${PASSWORD_MIN} ตัวอักษร`)
    signIn(await resetPassword(normalized, code, password))
  }

  return (
    <div className="space-y-5">
      <p className="text-sm font-semibold text-primary-ink" aria-live="polite">
        ขั้นที่ {timers ? 2 : 1} จาก 2 · {timers ? 'ยืนยันรหัสและตั้งรหัสผ่านใหม่' : 'อีเมลของบัญชี'}
      </p>
      {timers ? (
        <OtpStep
          email={normalized}
          timers={timers}
          onTimers={setTimers}
          submitLabel="ตั้งรหัสผ่านใหม่และเข้าสู่ระบบ"
          onVerify={verify}
          onResend={() => forgotPassword(normalized)}
          onBack={() => setTimers(null)}
        >
          <PasswordField
            label="รหัสผ่านใหม่"
            name="newPassword"
            autoComplete="new-password"
            minLength={PASSWORD_MIN}
            required
            hint={`อย่างน้อย ${PASSWORD_MIN} ตัวอักษร`}
          />
        </OtpStep>
      ) : (
        <form onSubmit={submitEmail} className="space-y-5" noValidate>
          <EmailField
            id="forgot-email"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value)
              if (error) setError('')
            }}
            invalid={Boolean(error)}
          />
          {error && <ErrorText>{error}</ErrorText>}
          <Button type="submit" busy={busy} className="w-full">
            {busy ? 'กำลังส่งรหัส…' : 'ส่งรหัสไปที่อีเมล'}
          </Button>
          <Button variant="ghost" icon={ArrowLeft} onClick={onDone} className="w-full">กลับไปหน้าเข้าสู่ระบบ</Button>
        </form>
      )}
    </div>
  )
}

export default function LoginPage() {
  const { status } = useAuth()
  const [params, setParams] = useSearchParams()
  const [email, setEmail] = useState('')
  const forgot = params.get('mode') === 'forgot'
  const setMode = (mode) => {
    const next = new URLSearchParams(params)
    if (mode) next.set('mode', mode)
    else next.delete('mode')
    setParams(next)
  }

  if (status === 'loading') return <p className="grid min-h-dvh place-items-center text-ink-muted">กำลังตรวจสอบการเข้าสู่ระบบ…</p>
  if (status === 'authenticated') return <Navigate to={safeNext(params.get('next'))} replace />

  return (
    <AuthShell
      title={forgot ? 'ลืมรหัสผ่าน' : 'เข้าสู่ระบบ'}
      description={
        forgot
          ? 'กรอกอีเมลของบัญชี เราจะส่งรหัส 6 หลักเพื่อให้ตั้งรหัสผ่านใหม่'
          : 'ใช้อีเมลมหาวิทยาลัยเพื่อดูความหนาแน่นผู้ใช้งานและจองที่นั่ง'
      }
      footer={
        <div className="space-y-4 text-sm">
          {!forgot && (
            <p className="text-ink-muted">
              ยังไม่มีบัญชี?{' '}
              <Link to="/register" className="font-semibold text-primary-ink underline-offset-4 hover:underline">สมัครสมาชิก</Link>
            </p>
          )}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Link to="/onboarding" className="font-semibold text-primary-ink underline-offset-4 hover:underline">วิธีใช้งานใน 3 ขั้น</Link>
            <a href="mailto:help@kmutt.ac.th" className="text-ink-muted underline-offset-4 hover:underline">ติดต่อผู้ดูแลระบบ</a>
          </div>
        </div>
      }
    >
      {forgot ? (
        <ForgotPasswordFlow email={email} setEmail={setEmail} onDone={() => setMode('')} />
      ) : (
        <SignInForm email={email} setEmail={setEmail} onForgot={() => setMode('forgot')} />
      )}
    </AuthShell>
  )
}
