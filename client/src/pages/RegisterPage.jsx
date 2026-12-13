// Sign-up in two steps: details, then the 6-digit code emailed to the KMUTT mailbox. The account
// is created only when the code checks out (src/routes/otp.js), and the user is signed in.
import { ArrowRight } from 'lucide-react'
import { useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import AuthShell from '../components/auth/AuthShell.jsx'
import { AUTH_INPUT, PASSWORD_MIN, timersFrom } from '../components/auth/fields.js'
import OtpStep from '../components/auth/OtpStep.jsx'
import PasswordField from '../components/auth/PasswordField.jsx'
import { Button } from '../components/ui.jsx'
import { useAuth } from '../context/auth.js'
import { requestRegister, verifyRegister } from '../services/auth.js'
import { KMUTT_EMAIL_DOMAIN, isKmuttEmail } from '../utils/email.js'
import { t, tk } from '../i18n/index.js'

const STEPS = [tk('ข้อมูลบัญชี'), tk('ยืนยันอีเมล')]

export default function RegisterPage() {
  const { status, signIn } = useAuth()
  const [details, setDetails] = useState({ name: '', email: '', password: '' })
  const [timers, setTimers] = useState(null) // set once a code was sent: step 2
  const [error, setError] = useState(null) // { field, message }
  const [busy, setBusy] = useState(false)

  if (status === 'authenticated') return <Navigate to="/" replace />

  const set = (field) => (event) => {
    setDetails((d) => ({ ...d, [field]: event.target.value }))
    if (error) setError(null)
  }

  async function submitDetails(event) {
    event.preventDefault()
    const email = details.email.trim().toLowerCase()
    const name = details.name.trim()
    // Checked here for clear messages next to the field; the server enforces the same rules.
    const problem = !name
      ? { field: 'name', message: t('กรอกชื่อที่ใช้แสดงในระบบ') }
      : !isKmuttEmail(email)
        ? { field: 'email', message: t`สมัครได้เฉพาะอีเมล @${KMUTT_EMAIL_DOMAIN} เท่านั้น` }
        : details.password.length < PASSWORD_MIN
          ? { field: 'password', message: t`รหัสผ่านต้องมีอย่างน้อย ${PASSWORD_MIN} ตัวอักษร` }
          : null
    if (problem) {
      setError(problem)
      event.currentTarget.elements[problem.field]?.focus()
      return
    }
    setBusy(true)
    setError(null)
    try {
      const sent = await requestRegister(name, email, details.password)
      setDetails((d) => ({ ...d, email, name }))
      setTimers(timersFrom(sent))
    } catch (err) {
      setError({ field: err.code === 'invalid_email' ? 'email' : err.code === 'weak_password' ? 'password' : null, message: err.message })
    } finally {
      setBusy(false)
    }
  }

  const invalid = (field) => error?.field === field || undefined

  return (
    <AuthShell
      title={t("สมัครสมาชิก")}
      description={t("ใช้อีเมลมหาวิทยาลัย เราจะส่งรหัสยืนยันไปที่อีเมลนี้")}
      footer={
        <p className="text-sm text-ink-muted">
          {t('มีบัญชีแล้ว?{0}', ' ')}
          <Link to="/login" className="font-semibold text-primary-ink underline-offset-4 hover:underline">{t('เข้าสู่ระบบ')}</Link>
        </p>
      }
    >
      <p className="text-sm font-semibold text-primary-ink" aria-live="polite">
        {t('ขั้นที่ {0} จาก {1} · {2}', timers ? 2 : 1, STEPS.length, t(STEPS[timers ? 1 : 0]))}
      </p>

      {timers ? (
        <OtpStep
          email={details.email}
          timers={timers}
          onTimers={setTimers}
          submitLabel={t("ยืนยันและสร้างบัญชี")}
          onVerify={async (code) => signIn(await verifyRegister(details.email, code))}
          onResend={() => requestRegister(details.name, details.email, details.password)}
          onBack={() => setTimers(null)}
        />
      ) : (
        <form onSubmit={submitDetails} className="space-y-5" noValidate>
          <label className="block space-y-1.5">
            <span className="text-sm font-medium">{t('ชื่อที่แสดง')}</span>
            <input name="name" autoComplete="name" value={details.name} onChange={set('name')} maxLength={80} required aria-invalid={invalid('name')} className={AUTH_INPUT} />
          </label>
          <label className="block space-y-1.5">
            <span className="text-sm font-medium">{t('อีเมลมหาวิทยาลัย')}</span>
            <input
              name="email"
              type="email"
              inputMode="email"
              autoComplete="username"
              placeholder={`name@${KMUTT_EMAIL_DOMAIN}`}
              value={details.email}
              onChange={set('email')}
              required
              aria-invalid={invalid('email')}
              aria-describedby="register-email-help"
              className={AUTH_INPUT}
            />
            <span id="register-email-help" className="block text-xs text-ink-subtle">{t('ต้องลงท้ายด้วย @{0}', KMUTT_EMAIL_DOMAIN)}</span>
          </label>
          <PasswordField
            label={t("ตั้งรหัสผ่าน")}
            autoComplete="new-password"
            value={details.password}
            onChange={set('password')}
            minLength={PASSWORD_MIN}
            required
            invalid={invalid('password')}
            hint={t`อย่างน้อย ${PASSWORD_MIN} ตัวอักษร`}
          />
          {error && <p role="alert" className="rounded-control bg-danger-soft p-3 text-sm font-medium text-danger">{error.message}</p>}
          <Button type="submit" busy={busy} className="w-full">
            {busy ? t('กำลังส่งรหัส…') : t('ส่งรหัสยืนยัน')}
            {!busy && <ArrowRight className="size-[18px]" aria-hidden="true" />}
          </Button>
        </form>
      )}
    </AuthShell>
  )
}
