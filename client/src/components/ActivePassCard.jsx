import { ArrowRight, Coffee, LogIn, LogOut, MapPin, QrCode, TimerReset, Undo2, Users } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { formatClock, useNow } from '../hooks/useNow.js'
import { SESSION_POLICY, useSeatSessionLogic } from '../hooks/useSeatSessionLogic.ts'
import { checkInBooking, checkOutBooking, resumeBooking, startBreakBooking } from '../services/bookings.js'
import { useCredit } from '../context/bookings.js'
import { usePolicy } from '../services/features.js'
import { fullSeatId } from '../utils/seats.js'
import { formatDate, slotLabel } from '../utils/format.js'
import { CHECKIN_EARLY_MIN, MIN } from '../utils/time.js'
import { END_REASON_TEXT, parseSeatScan, scanActionsFor, scanMatches, sessionKey, toSeatSession } from '../utils/session.ts'
import CheckinQR from './CheckinQR.jsx'
import QRScannerModal from './QRScannerModal.tsx'
import { SeatStatusPill } from './SeatMonitorStatus.tsx'
import StatusBadge from './StatusBadge.jsx'
import { Button, Callout, ErrorState, LinkButton } from './ui.jsx'
import { groupMinimum } from '../../../shared/spaceOptions.js'
import { t, locale } from '../i18n/index.js'
import { buildingName, placeName } from '../i18n/names.js'

// Meeting rooms are checked in by staff and are never released as a no-show by the server,
// so the client countdown must not end them when the self check-in window closes either.
const MEETING_WINDOW_MIN = 60

/** Which timer the pass shows, from the live session. Display only; the server owns the rules. */
function phaseOf(session, now, booking, graceMin) {
  if (!session) return { key: 'group' }
  const opens = session.startAt - CHECKIN_EARLY_MIN * MIN
  if (session.status === 'RESERVED') {
    if (now < opens) return { key: 'waiting', target: opens, total: Math.max(opens - new Date(booking.createdAt).getTime(), 1), label: t('เปิดเช็กอินใน') }
    const deadline = session.startAt + graceMin * MIN
    if (booking.category === 'meeting' && now >= deadline) return { key: 'late', target: session.endAt, total: session.endAt - deadline, label: t('รอบนี้จบใน') }
    return { key: 'checkin', target: deadline, total: deadline - opens, label: t('เช็กอินภายใน') }
  }
  if (session.status === 'ON_BREAK') {
    const back = session.breakEndsAt ?? now
    return { key: 'break', target: back, total: Math.max(back - (session.breakStartedAt ?? now), 1), label: t('กลับมาภายใน') }
  }
  if (session.status === 'CHECKED_IN') return { key: 'inuse', target: session.endAt, total: 60 * MIN, label: t('เหลือเวลาใช้งาน') }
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
    setMessage(mark === 'expired' ? t`${phase.label} หมดเวลาแล้ว` : t`${phase.label} ${mark} นาที`)
  }, [phase.key, phase.label, phase.over, remaining])
  return message
}

/**
 * The pass for the booking in use or coming up next. Re-seeded from the server whenever its
 * status or Break changes; `onEnded(reason)` reports a booking that just ended (check-out, a
 * released seat) so the page can offer to book again at once.
 */
export default function ActivePassCard({ booking, onChanged, onEnded, embedded = false }) {
  return <PassBody key={sessionKey(booking)} booking={booking} onChanged={onChanged} onEnded={onEnded} embedded={embedded} />
}

/** `embedded`: inside the booking detail card, which already shows the place and time. */
function PassBody({ booking, onChanged, onEnded, embedded }) {
  const now = useNow(1000)
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [warning, setWarning] = useState('')
  const [scanOpen, setScanOpen] = useState(false)
  const seat = booking.seatId ? fullSeatId(booking.space, booking.seatId) : null
  // Group bookings are checked in by staff scanning the QR and counting heads.
  const staffCheckin = booking.category === 'meeting'
  const { enabled: creditOn } = useCredit()
  const POLICY = usePolicy()
  // The admin's windows (settings.js); the server enforces them, the pass only counts down.
  const sessionPolicy = useMemo(() => ({
    ...SESSION_POLICY,
    checkinWindowMin: staffCheckin ? MEETING_WINDOW_MIN : POLICY.checkinGraceMin,
    breakMin: POLICY.breakMin,
    mealBreakMin: POLICY.breakPassMin,
  }), [POLICY, staffCheckin])
  const seed = useMemo(() => toSeatSession(booking), [booking])

  const refresh = useRef(onChanged)
  const ended = useRef(onEnded)
  useEffect(() => {
    refresh.current = onChanged
    ended.current = onEnded
  })
  // A deadline the client saw pass: the server's sweep has already released the seat and scored
  // it (credit is derived from booking history), so the client only reloads; it never adds a penalty.
  const handleViolation = useCallback((code) => {
    ended.current?.(code)
    refresh.current?.()
  }, [])
  const handleWarning = useCallback((w) => {
    setWarning(w.kind === 'OVERSTAY_SOON'
      ? t`อีก ${w.minutesLeft} นาทีหมดเวลา · เช็กเอาต์เพื่อคืนที่นั่ง หรือจองรอบถัดไปต่อ`
      : t`ไม่พบคุณที่ที่นั่ง · กดพักหรือกลับที่นั่งภายใน ${w.minutesLeft} นาที`)
  }, [])
  const { session, monitor } = useSeatSessionLogic({
    session: seed,
    onViolation: handleViolation,
    onWarning: handleWarning,
    policy: sessionPolicy,
  })

  const phase = phaseOf(session, now, booking, POLICY.checkinGraceMin)
  const remaining = phase.target ? phase.target - now : 0
  const announce = useCountdownAnnouncer(phase, remaining)
  const actions = staffCheckin ? scanActionsFor(booking).filter((a) => a !== 'CHECK_IN') : scanActionsFor(booking)
  const [scanAction, setScanAction] = useState(actions[0] ?? 'CHECK_IN')

  const run = useCallback(async (action) => {
    const call = { CHECK_IN: checkInBooking, BREAK: startBreakBooking, RESUME: resumeBooking, CHECK_OUT: checkOutBooking }[action]
    const updated = await call(booking.id)
    if (action === 'CHECK_OUT') ended.current?.('CHECKED_OUT')
    await refresh.current?.()
    return updated
  }, [booking.id])

  async function act(action) {
    setBusy(action)
    setError('')
    try {
      await run(action)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy('')
    }
  }

  // Scanner: the code must belong to this booking (its QR code, its seat or its space).
  const onScan = useCallback(async (code, action) => {
    if (!scanMatches(code, booking, seat)) throw new Error(t('QR นี้ไม่ใช่ที่นั่งหรือบัตรผ่านของรายการนี้'))
    await run(action)
  }, [booking, seat, run])

  const opensLabel = phase.key === 'waiting'
    ? new Date(phase.target).toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Bangkok' })
    : ''
  const endText = phase.key === 'done' ? END_REASON_TEXT[session?.endReason ?? 'TIME_UP'] ?? END_REASON_TEXT.TIME_UP : null

  return (
    <section aria-labelledby="pass-title" className={embedded ? 'rounded-card bg-surface-2' : 'card overflow-hidden'}>
      {!embedded && <div className="h-1.5 bg-brand" aria-hidden="true" />}
      <div className={`grid gap-6 md:grid-cols-[1fr_auto] ${embedded ? 'p-5' : 'p-5 md:p-8'}`}>
        <div className="min-w-0 space-y-5">
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={booking.status} />
            {/* Before check-in opens the ring counts to the opening; the pill drops its deadline countdown. */}
            {session && <SeatStatusPill view={phase.key === 'waiting' ? { ...monitor, remainingMs: null } : monitor} name={seat ?? undefined} />}
          </div>
          {embedded ? (
            <h2 id="pass-title" className="text-h3 font-semibold">{t('เช็กอิน พัก และเช็กเอาต์')}</h2>
          ) : (
          <div>
            <p className="text-sm font-medium text-ink-muted">{t('บัตรผ่านที่ใช้อยู่')}</p>
            <h2 id="pass-title" className="text-h1 font-bold tracking-[-0.01em]">{placeName(booking.space)}</h2>
            <p className="mt-1 flex flex-wrap items-center gap-x-2 text-ink-muted">
              <MapPin className="size-4" aria-hidden="true" />
              {buildingName(booking.space)} · {t(booking.space?.floor)}
              <span aria-hidden="true">·</span>
              <span className="tabular">{formatDate(booking.date)} {slotLabel(booking.slot)}</span>
            </p>
            {seat && (
              <p className="mt-3 inline-flex items-center gap-2 rounded-control bg-surface-2 px-3 py-1.5">
                <span className="text-sm text-ink-muted">{t('ที่นั่ง')}</span>
                <span className="font-mono text-lg font-bold">{seat}</span>
              </p>
            )}
            {!seat && booking.walkInZoneId && (
              <p className="mt-3 inline-flex items-center gap-2 rounded-control bg-surface-2 px-3 py-1.5">
                <span className="text-sm text-ink-muted">Walk-in</span>
                <span className="text-lg font-bold">{booking.zoneName}</span>
              </p>
            )}
          </div>
          )}

          {phase.key === 'group' ? (
            <Callout tone="warning" icon={Users} title={t`รอสมาชิก ${booking.participants.length}/${groupMinimum(booking.space)} คน`}>
              {t('ชวนเพื่อนสแกน QR ในหน้ารายละเอียดก่อนลิงก์หมดอายุ')}
              <Link to={`/bookings/${booking.id}`} className="ml-2 font-semibold underline underline-offset-4">{t('เปิด QR เชิญ')}</Link>
            </Callout>
          ) : phase.key === 'done' ? (
            <Callout tone={endText.penalty ? 'warning' : 'neutral'} icon={LogOut} title={endText.title}>{endText.detail}</Callout>
          ) : (
            <div className="flex items-center gap-5">
              <div className="relative grid size-28 shrink-0 place-items-center md:size-32">
                <Ring fraction={phase.total ? remaining / phase.total : 0} over={false} />
                {/* h:mm:ss is wider than mm:ss: step the size down so it stays inside the ring. */}
                <span className={`relative font-bold tabular ${remaining >= 60 * MIN && remaining <= 24 * 60 * MIN ? 'text-lg md:text-xl' : 'text-2xl md:text-[28px]'}`}>
                  {remaining > 24 * 60 * MIN ? t`${Math.floor(remaining / (24 * 60 * MIN))} วัน` : formatClock(remaining)}
                </span>
              </div>
              <div className="min-w-0 space-y-1">
                <p className="font-semibold">{phase.label}</p>
                <p className="text-sm text-ink-muted">
                  {phase.key === 'waiting' && t`เช็กอินได้ตั้งแต่ ${CHECKIN_EARLY_MIN} นาทีก่อนเริ่มรอบ`}
                  {phase.key === 'checkin' && (staffCheckin
                    ? t('ให้เจ้าหน้าที่สแกน QR ของกลุ่มที่เคาน์เตอร์')
                    : t`ไม่เช็กอินใน ${POLICY.checkinGraceMin} นาทีหลังเริ่มรอบ = No-show ที่นั่งถูกปล่อยคืน${creditOn ? t` (${POLICY.points.noShow} คะแนน)` : ''}`)}
                  {phase.key === 'late' && t('เลยเวลาเช็กอินตามนโยบายแล้ว ติดต่อเจ้าหน้าที่')}
                  {phase.key === 'inuse' && (booking.breakUsed ? t('ใช้สิทธิ์พักของรอบนี้แล้ว · เช็กเอาต์ได้ทุกเมื่อโดยไม่เสียคะแนน') : t`พักได้ 1 ครั้ง ${POLICY.breakMin} นาที (ช่วงมื้ออาหาร ${POLICY.breakPassMin} นาที) · เช็กเอาต์ได้ทุกเมื่อโดยไม่เสียคะแนน`)}
                  {phase.key === 'break' && t`ที่นั่งยังเป็นของคุณ · กลับไม่ทันเวลา ระบบจะปล่อยที่นั่ง${creditOn ? t` (${POLICY.points.overtimeBreak} คะแนน)` : ''}`}
                </p>
              </div>
            </div>
          )}

          {warning && phase.key === 'inuse' && <Callout tone="warning" icon={TimerReset} title={t("ใกล้หมดเวลา")}>{warning}</Callout>}
          {error && <ErrorState message={error} />}

          <div className="flex flex-wrap gap-2">
            {!staffCheckin && (phase.key === 'checkin' || phase.key === 'waiting') && (
              <Button icon={LogIn} busy={busy === 'CHECK_IN'} disabled={phase.key === 'waiting' || Boolean(busy)} onClick={() => act('CHECK_IN')}>
                {phase.key === 'waiting' ? t`เปิดเช็กอิน ${opensLabel} น.` : t('เช็กอิน')}
              </Button>
            )}
            {phase.key === 'inuse' && (
              <>
                {!booking.breakUsed && (
                  <Button icon={Coffee} busy={busy === 'BREAK'} disabled={Boolean(busy)} onClick={() => act('BREAK')}>{t('เริ่มพัก')}</Button>
                )}
                <Button variant={booking.breakUsed ? 'primary' : 'secondary'} icon={LogOut} busy={busy === 'CHECK_OUT'} disabled={Boolean(busy)} onClick={() => act('CHECK_OUT')}>
                  {t('เช็กเอาต์')}
                </Button>
              </>
            )}
            {phase.key === 'break' && (
              <>
                <Button icon={Undo2} busy={busy === 'RESUME'} disabled={Boolean(busy)} onClick={() => act('RESUME')}>{t('กลับมาแล้ว')}</Button>
                <Button variant="secondary" icon={LogOut} busy={busy === 'CHECK_OUT'} disabled={Boolean(busy)} onClick={() => act('CHECK_OUT')}>{t('เช็กเอาต์')}</Button>
              </>
            )}
            {actions.length > 0 && phase.key !== 'waiting' && phase.key !== 'done' && (
              <Button variant="ghost" icon={QrCode} onClick={() => { setScanAction(actions[0]); setScanOpen(true) }}>{t('สแกน QR ที่นั่ง')}</Button>
            )}
            {!embedded && (
              <LinkButton variant="ghost" to={`/bookings/${booking.id}`}>
                {t('รายละเอียด')} <ArrowRight className="size-4" aria-hidden="true" />
              </LinkButton>
            )}
          </div>
        </div>

        {phase.key !== 'done' && phase.key !== 'group' && (
          <div className="flex flex-col items-center gap-2 justify-self-center">
            <CheckinQR booking={booking} />
          </div>
        )}
      </div>
      <p role="status" aria-live="polite" className="sr-only">{announce}</p>
      <QRScannerModal
        open={scanOpen}
        action={actions.includes(scanAction) ? scanAction : (actions[0] ?? 'CHECK_IN')}
        actions={actions}
        onActionChange={setScanAction}
        onScan={onScan}
        onClose={() => setScanOpen(false)}
        sessionActive={actions.length > 0}
        parse={parseSeatScan}
      />
    </section>
  )
}
