import { ArrowRight, CalendarCheck, Eye, EyeOff, Map, QrCode } from 'lucide-react'
import { useState } from 'react'
import { Link, Navigate, useSearchParams } from 'react-router-dom'
import Brand from '../components/Brand.jsx'
import { CrowdGlyph } from '../components/CrowdBadge.jsx'
import { Button, Callout } from '../components/ui.jsx'
import { useAuth } from '../context/auth.js'
import { KMUTT_EMAIL_DOMAIN, isKmuttEmail } from '../utils/email.js'

/** Only allow same-app relative redirects (blocks //evil.com). */
function safeNext(value) {
  return value && value.startsWith('/') && !value.startsWith('//') ? value : '/'
}

const POINTS = [
  { icon: Map, title: 'ดูความหนาแน่นแบบเรีบลไทม์', body: 'เตรียมพร้อมก่อนออกเดินทาง' },
  { icon: CalendarCheck, title: 'เลือกที่นั่งตามที่ต้องการ', body: 'ปลั๊กไฟ WIFI หรือห้องประชุม' },
  { icon: QrCode, title: 'เช็กอินด้วย QR CODE', body: 'ชวนเพื่อนจองห้องประชุมได้ในไม่กี่วินาที' },
]

function PreviewCard() {
  const rows = [
    ['หอสมุด', 'low', 'ว่าง • 32%'],
    ['อาคารเรียนรวม 2', 'moderate', 'ปานกลาง • 64%'],
    ['Learning Exchange', 'high', 'หนาแน่น • 88%'],
  ]
  return (
    <div aria-hidden="true" className="card w-full max-w-sm p-4 text-ink">
      <p className="mb-3 text-sm font-semibold">ตอนนี้ที่ไหนยังว่าง?</p>
      <ul className="space-y-2">
        {rows.map(([name, level, text]) => (
          <li key={name} className="flex items-center justify-between gap-3 rounded-control bg-surface-2 px-3 py-2.5">
            <span className="truncate text-sm font-medium">{name}</span>
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap">
              <CrowdGlyph level={level} size={12} /> {text}
            </span>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-[11px] text-ink-subtle">ตัวอย่างหน้าจอ</p>
    </div>
  )
}

export default function LoginPage() {
  const { status, login } = useAuth()
  const [params] = useSearchParams()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [show, setShow] = useState(false)

  if (status === 'loading') return <p className="grid min-h-dvh place-items-center text-ink-muted">กำลังตรวจสอบการเข้าสู่ระบบ…</p>
  if (status === 'authenticated') return <Navigate to={safeNext(params.get('next'))} replace />

  async function submitLogin(event) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const email = String(form.get('email')).trim()
    // Checked here for a clear message; the server enforces the same rule.
    // noValidate: our own messages instead of the browser's generic tooltip.
    if (!isKmuttEmail(email)) {
      setError(`เข้าสู่ระบบได้เฉพาะอีเมล @${KMUTT_EMAIL_DOMAIN} เท่านั้น`)
      event.currentTarget.elements.email.focus()
      return
    }
    if (String(form.get('password')).length < 6) {
      setError('รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร')
      return
    }
    setBusy(true)
    setError('')
    try {
      await login(email, String(form.get('password')))
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  const input =
    'h-12 w-full rounded-control border border-border-strong bg-surface px-4 text-base text-ink shadow-xs placeholder:text-ink-subtle focus:border-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-ring/40'

  return (
    <main className="grid min-h-dvh lg:grid-cols-[1.05fr_1fr]">
      <section aria-label="แนะนำบริการ" className="relative hidden flex-col justify-between overflow-hidden bg-[#1C1917] p-10 text-[#F5F5F4] lg:flex xl:p-14">
        <div aria-hidden="true" className="absolute -top-40 -right-40 size-[520px] rounded-full bg-brand opacity-20" />
        <div aria-hidden="true" className="absolute -bottom-52 -left-24 size-[420px] rounded-full bg-brand opacity-10" />
        <div className="relative">
          <Brand to="/login" inverted />
        </div>
        <div className="relative space-y-8">
          <div className="space-y-3">
            <p className="text-sm font-semibold text-[#FDBA74]">พื้นที่อ่านหนังสือ KMUTT บางมด</p>
            <h1 className="max-w-md text-[44px] leading-[56px] font-bold tracking-[-0.01em]">หาที่นั่งที่ใช่ ในเวลาไม่ถึง 30 วินาที</h1>
          </div>
          <ul className="max-w-md space-y-4">
            {POINTS.map((p) => (
              <li key={p.title} className="flex gap-4">
                <span className="grid size-11 shrink-0 place-items-center rounded-control bg-white/10 text-[#FDBA74]">
                  <p.icon className="size-5" aria-hidden="true" />
                </span>
                <span>
                  <span className="block font-semibold">{p.title}</span>
                  <span className="block text-sm text-[#A8A29E]">{p.body}</span>
                </span>
              </li>
            ))}
          </ul>
          <PreviewCard />
        </div>
        <p className="relative text-sm text-[#A8A29E]">สำหรับนักศึกษาและบุคลากร KMUTT</p>
      </section>

      <section className="flex flex-col justify-center px-5 py-10 sm:px-10">
        <div className="mx-auto w-full max-w-[420px] space-y-8">
          <div className="lg:hidden">
            <Brand to="/login" />
          </div>
          <div className="space-y-2">
            <h1 className="text-h1 font-bold tracking-[-0.01em]">เข้าสู่ระบบ</h1>
            <p className="text-ink-muted">ใช้อีเมลมหาวิทยาลัยเพื่อดูความหนาแน่นและจองที่นั่ง</p>
          </div>

          <form onSubmit={submitLogin} className="space-y-5" noValidate>
            <label className="block space-y-1.5">
              <span className="text-sm font-medium">อีเมลมหาวิทยาลัย</span>
              <input
                autoComplete="username"
                name="email"
                type="email"
                inputMode="email"
                placeholder="name@mail.kmutt.ac.th"
                required
                className={input}
                aria-describedby="email-help"
                aria-invalid={error.includes(KMUTT_EMAIL_DOMAIN) || undefined}
                onChange={() => error && setError('')}
              />
              <span id="email-help" className="block text-xs text-ink-subtle">ต้องลงท้ายด้วย @mail.kmutt.ac.th</span>
            </label>
            <label className="block space-y-1.5">
              <span className="text-sm font-medium">รหัสผ่าน</span>
              <span className="relative block">
                <input
                  autoComplete="current-password"
                  name="password"
                  type={show ? 'text' : 'password'}
                  minLength={6}
                  required
                  className={`${input} pr-12`}
                />
                <button
                  type="button"
                  onClick={() => setShow((v) => !v)}
                  aria-label={show ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'}
                  className="absolute top-1/2 right-0.5 grid size-11 -translate-y-1/2 place-items-center rounded-control text-ink-subtle hover:text-ink"
                >
                  {show ? <EyeOff className="size-5" aria-hidden="true" /> : <Eye className="size-5" aria-hidden="true" />}
                </button>
              </span>
            </label>
            {error && (
              <p role="alert" className="rounded-control bg-danger-soft p-3 text-sm font-medium text-danger">{error}</p>
            )}
            <Button type="submit" busy={busy} className="w-full">
              {busy ? 'กำลังเข้าสู่ระบบ…' : 'เข้าสู่ระบบ'}
              {!busy && <ArrowRight className="size-[18px]" aria-hidden="true" />}
            </Button>
            <Callout tone="neutral">เข้าสู่ระบบครั้งแรกจะสร้างบัญชีให้อัตโนมัติ (โหมดสาธิต)</Callout>
          </form>

          <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <Link to="/onboarding" className="font-semibold text-primary-ink underline-offset-4 hover:underline">วิธีใช้งานใน 3 ขั้น</Link>
            <a href="mailto:help@kmutt.ac.th" className="text-ink-muted underline-offset-4 hover:underline">ติดต่อผู้ดูแลระบบ</a>
          </div>
        </div>
      </section>
    </main>
  )
}
