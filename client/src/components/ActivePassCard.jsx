import { AlertTriangle, ArrowRight, Coffee, LogIn, LogOut, MapPin, Undo2, Users } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { formatClock, useNow } from '../hooks/useNow.js'
import { checkInBooking } from '../services/bookings.js'
import { PILOT_NOTE, POLICY, usePassExtras } from '../services/demo.js'
import { fullSeatId } from '../utils/seats.js'
import { formatDate, slotLabel } from '../utils/format.js'
import { CHECKIN_EARLY_MIN, MIN, slotEndMs, slotStartMs } from '../utils/time.js'
import CheckinQR from './CheckinQR.jsx'
import StatusBadge from './StatusBadge.jsx'
import { Button, Callout, DemoTag, ErrorState, LinkButton } from './ui.jsx'

/** Work out which timer the pass shows right now. Display only; the server owns the rules. */
function phaseOf(booking, extras, now) {
  const start = slotStartMs(booking.date, booking.slot)
  const end = slotEndMs(booking.date, booking.slot)
  const opens = start - CHECKIN_EARLY_MIN * MIN
  const deadline = start + POLICY.checkinGraceMin * MIN

  if (booking.status === 'pending_group') return { key: 'group' }
  if (booking.status === 'confirmed') {
    if (now < opens) return { key: 'waiting', target: opens, total: Math.max(opens - new Date(booking.createdAt).getTime(), 1), label: 'เปิดเช็กอินใน' }
    if (now < deadline) return { key: 'checkin', target: deadline, total: deadline - opens, label: 'เช็กอินภายใน' }
    return { key: 'late', target: end, total: end - deadline, label: 'รอบนี้จบใน' }
  }
  if (booking.status === 'checked_in') {
    if (extras.checkedOutAt) return { key: 'done' }
    if (extras.breakStartedAt && !extras.breakEndedAt) {
      const back = extras.breakStartedAt + POLICY.breakPassMin * MIN
      return { key: 'break', target: back, total: POLICY.breakPassMin * MIN, label: now > back ? 'เกินเวลาพักแล้ว' : 'กลับมาภายใน', over: now > back }
    }
    return { key: 'inuse', target: end, total: 60 * MIN, label: 'เหลือเวลาใช้งาน' }
  }
  return { key: 'done' }
}

function Ring({ fraction, over }) {
  const r = 52
  const c = 2 * Math.PI * r
  const f = Math.max(0, Math.min(1, fraction))
  return (
    <svg viewBox="0 0 120 120" className="absolute inset-0 size-full -rotate-90" aria-hidden="true">
      <circle cx="60" cy="60" r={r} fill="none" stroke="var(--color-surface-2)" strokeWidth="8" />
      <circle
        cx="60"
        cy="60"
        r={r}
        fill="none"
        stroke={over ? 'var(--color-danger)' : 'var(--color-brand)'}
        strokeWidth="8"
        strokeLinecap="round"
        strokeDasharray={c}
        strokeDashoffset={c * (1 - f)}
        style={{ transition: 'stroke-dashoffset 1s linear' }}
      />
    </svg>
  )
}

/** One polite live region; speaks at 5 min, 1 min and expiry. */
function useCountdownAnnouncer(phase, remaining) {
  const [message, setMessage] = useState('')
  const spoken = useRef('')
  useEffect(() => {
    if (!phase.label || phase.over) return
    const mark = remaining <= 0 ? 'expired' : remaining <= MIN ? '1' : remaining <= 5 * MIN ? '5' : ''
    const key = `${phase.key}:${mark}`
    if (!mark || spoken.current === key) return
    spoken.current = key
    setMessage(mark === 'expired' ? `${phase.label} หมดเวลาแล้ว` : `${phase.label} ${mark} นาที`)
  }, [phase.key, phase.label, phase.over, remaining])
  return message
}

export default function ActivePassCard({ booking, onChanged }) {
  const now = useNow(1000)
  const extras = usePassExtras(booking.id)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const phase = phaseOf(booking, extras, now)
  const remaining = phase.target ? phase.target - now : 0
  const announce = useCountdownAnnouncer(phase, remaining)
  const seat = booking.seatId ? fullSeatId(booking.space, booking.seatId) : null
  const breakUsed = Boolean(extras.breakStartedAt)
  // Group bookings are checked in by staff scanning the QR and counting heads.
  const staffCheckin = booking.category === 'meeting'

  async function checkIn() {
    setBusy(true)
    setError('')
    try {
      await checkInBooking(booking.id)
      await onChanged()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <section aria-labelledby="pass-title" className="card overflow-hidden">
      <div className="h-1.5 bg-brand" aria-hidden="true" />
      <div className="grid gap-6 p-5 md:grid-cols-[1fr_auto] md:p-8">
        <div className="min-w-0 space-y-5">
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={booking.status} />
            {phase.key === 'break' && <span className="text-sm font-semibold text-primary-ink">กำลังพัก (Break Pass)</span>}
          </div>
          <div>
            <p className="text-sm font-medium text-ink-muted">บัตรผ่านที่ใช้อยู่</p>
            <h2 id="pass-title" className="text-h1 font-bold tracking-[-0.01em]">{booking.space?.name}</h2>
            <p className="mt-1 flex flex-wrap items-center gap-x-2 text-ink-muted">
              <MapPin className="size-4" aria-hidden="true" />
              {booking.space?.building} · {booking.space?.floor}
              <span aria-hidden="true">·</span>
              <span className="tabular">{formatDate(booking.date)} {slotLabel(booking.slot)}</span>
            </p>
            {seat && (
              <p className="mt-3 inline-flex items-center gap-2 rounded-control bg-surface-2 px-3 py-1.5">
                <span className="text-sm text-ink-muted">ที่นั่ง</span>
                <span className="font-mono text-lg font-bold">{seat}</span>
              </p>
            )}
          </div>

          {phase.key === 'group' ? (
            <Callout tone="warning" icon={Users} title={`รอสมาชิก ${booking.participants.length}/${booking.space?.minGroupSize ?? 3} คน`}>
              ชวนเพื่อนสแกน QR ในหน้ารายละเอียดก่อนลิงก์หมดอายุ
              <Link to={`/bookings/${booking.id}`} className="ml-2 font-semibold underline underline-offset-4">เปิด QR เชิญ</Link>
            </Callout>
          ) : phase.key === 'done' ? (
            <Callout tone="neutral" icon={LogOut} title="เช็กเอาต์แล้ว">ขอบคุณที่คืนที่นั่งให้คนอื่นได้ใช้ต่อ ไม่มีการหักคะแนน</Callout>
          ) : (
            <div className="flex items-center gap-5">
              <div className="relative grid size-28 shrink-0 place-items-center md:size-32">
                <Ring fraction={phase.total ? remaining / phase.total : 0} over={phase.over} />
                {/* h:mm:ss is wider than mm:ss: step the size down so it stays inside the ring. */}
                <span className={`relative font-bold tabular ${(phase.over ? now - phase.target : remaining) >= 60 * MIN && remaining <= 24 * 60 * MIN ? 'text-lg md:text-xl' : 'text-2xl md:text-[28px]'} ${phase.over ? 'text-danger' : ''}`}>
                  {remaining > 24 * 60 * MIN
                    ? `${Math.floor(remaining / (24 * 60 * MIN))} วัน`
                    : formatClock(phase.over ? now - phase.target : remaining)}
                </span>
              </div>
              <div className="min-w-0 space-y-1">
                <p className="font-semibold">{phase.label}</p>
                <p className="text-sm text-ink-muted">
                  {phase.key === 'waiting' && `เช็กอินได้ตั้งแต่ ${CHECKIN_EARLY_MIN} นาทีก่อนเริ่มรอบ`}
                  {phase.key === 'checkin' && `ไม่เช็กอินใน ${POLICY.checkinGraceMin} นาทีหลังเริ่มรอบ = No-show (${POLICY.points.noShow} คะแนน${POLICY.enforced ? '' : ` · ${PILOT_NOTE}`})`}
                  {phase.key === 'late' && 'เลยเวลาเช็กอินตามนโยบายแล้ว ระบบยังรับเช็กอินจนจบรอบ'}
                  {phase.key === 'inuse' && (breakUsed ? 'ใช้ Break Pass ของรอบนี้แล้ว' : `ออกไปพักได้ 1 ครั้ง ${POLICY.breakPassMin} นาที`)}
                  {phase.key === 'break' && (phase.over ? `เกินเวลาพัก ${POLICY.points.breakOverrun} คะแนน${POLICY.enforced ? '' : ` (${PILOT_NOTE})`}` : 'ที่นั่งยังเป็นของคุณ')}
                </p>
              </div>
            </div>
          )}

          {error && <ErrorState message={error} />}

          <div className="flex flex-wrap gap-2">
            {!staffCheckin && (phase.key === 'checkin' || phase.key === 'late' || phase.key === 'waiting') && (
              <Button icon={LogIn} busy={busy} disabled={phase.key === 'waiting'} onClick={checkIn}>
                {phase.key === 'waiting' ? `เปิดเช็กอิน ${new Date(phase.target).toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Bangkok' })} น.` : 'เช็กอิน'}
              </Button>
            )}
            {phase.key === 'inuse' && (
              <>
                <Button icon={Coffee} disabled={breakUsed} onClick={extras.startBreak}>
                  {breakUsed ? 'ใช้ Break Pass แล้ว' : 'เริ่ม Break Pass'}
                </Button>
                <Button variant="secondary" icon={LogOut} onClick={extras.checkOut}>เช็กเอาต์ก่อนเวลา</Button>
              </>
            )}
            {phase.key === 'break' && (
              <Button icon={Undo2} onClick={extras.endBreak}>กลับมาแล้ว</Button>
            )}
            <LinkButton variant="ghost" to={`/bookings/${booking.id}`}>
              รายละเอียด <ArrowRight className="size-4" aria-hidden="true" />
            </LinkButton>
          </div>
          {(phase.key === 'inuse' || phase.key === 'break') && (
            <p className="flex items-center gap-2 text-xs text-ink-subtle">
              <DemoTag>โหมดสาธิต</DemoTag> Break Pass และเช็กเอาต์บันทึกในอุปกรณ์นี้เท่านั้น ยังไม่ส่งถึงเซิร์ฟเวอร์
            </p>
          )}
          {phase.key === 'late' && (
            <p className="flex items-start gap-2 text-xs text-ink-subtle">
              <AlertTriangle className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" /> การหักคะแนน No-show ยังไม่ทำงานบนเซิร์ฟเวอร์ ({PILOT_NOTE})
            </p>
          )}
        </div>

        {phase.key !== 'done' && phase.key !== 'group' && (
          <div className="flex flex-col items-center gap-2 justify-self-center">
            <CheckinQR booking={booking} />
          </div>
        )}
      </div>
      <p role="status" aria-live="polite" className="sr-only">{announce}</p>
    </section>
  )
}
