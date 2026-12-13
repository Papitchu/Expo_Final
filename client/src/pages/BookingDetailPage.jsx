import { AlertTriangle, ArrowLeft, CheckCircle2, LogOut, XCircle } from 'lucide-react'
import { useState } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import ActivePassCard from '../components/ActivePassCard.jsx'
import CheckinQR from '../components/CheckinQR.jsx'
import PlacePhotos from '../components/PlacePhotos.jsx'
import QRInvite from '../components/QRInvite.jsx'
import StatusBadge from '../components/StatusBadge.jsx'
import { Button, Callout, Card, DetailList, ErrorState, Skeleton } from '../components/ui.jsx'
import { useAuth } from '../context/auth.js'
import { useCredit, useMyBookings } from '../context/bookings.js'
import { usePolling } from '../hooks/usePolling.js'
import { cancelBooking, getBooking } from '../services/bookings.js'
import { END_REASON_TEXT } from '../utils/session.ts'
import { categoryLabel, formatDate, formatTimestamp, slotLabel } from '../utils/format.js'
import { fullSeatId } from '../utils/seats.js'
import ConfirmDialog from '../components/ConfirmDialog.jsx'
import { usePolicy } from '../services/features.js'
import { groupMinimum } from '../../../shared/spaceOptions.js'


export default function BookingDetailPage() {
  const { id } = useParams()
  const { state } = useLocation()
  const { user } = useAuth()
  const myBookings = useMyBookings()
  const { enabled: creditOn } = useCredit()
  const POLICY = usePolicy()
  const [interval, setIntervalMs] = useState(5_000)
  const { data: booking, error, refresh } = usePolling(() => getBooking(id), interval, id)
  const [actionError, setActionError] = useState('')
  const [busy, setBusy] = useState(false)
  const [confirming, setConfirming] = useState(false)

  // Poll fast only while waiting for group members to join.
  const wanted = booking?.status === 'pending_group' ? 5_000 : 30_000
  if (booking && wanted !== interval) setIntervalMs(wanted)

  const back = (
    <Link to="/my-bookings" className="inline-flex min-h-tap items-center gap-1.5 text-sm font-semibold text-ink-muted no-underline hover:text-ink">
      <ArrowLeft className="size-4" aria-hidden="true" /> การจองของฉัน
    </Link>
  )

  if (error && !booking) {
    return (
      <div className="mx-auto max-w-3xl space-y-4 px-4 py-6 md:px-6 md:py-10">
        {back}
        <ErrorState message={error.message} onRetry={refresh} />
      </div>
    )
  }
  if (!booking) {
    return (
      <div className="mx-auto max-w-3xl space-y-4 px-4 py-6 md:px-6 md:py-10">
        {back}
        <Card className="p-6"><Skeleton className="h-64" /></Card>
      </div>
    )
  }

  const isOwner = booking.ownerId === user?.id
  const canCancel = isOwner && ['pending_group', 'confirmed'].includes(booking.status)
  // Group bookings: staff scan the QR and verify the headcount instead of self check-in.
  const staffCheckin = booking.category === 'meeting'
  // The owner's live seat session (check-in, Break, check-out, scanner) uses the same pass as My Bookings.
  const sessionLive = isOwner && ['confirmed', 'checked_in'].includes(booking.status)
  const ended = booking.status === 'completed' && END_REASON_TEXT[booking.endReason]
  const sessionChanged = async () => {
    await refresh()
    myBookings.refresh()
  }

  async function run(action) {
    setBusy(true)
    setActionError('')
    try {
      await action(booking.id)
      await refresh()
      myBookings.refresh()
      setConfirming(false)
    } catch (err) {
      setActionError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-6 md:px-6 md:py-10">
      {back}
      {state?.flash && (
        <Callout tone="primary" icon={CheckCircle2}><span role="status">{state.flash}</span></Callout>
      )}

      <Card className="overflow-hidden">
        <div className="space-y-2 border-b border-border p-5 md:p-6">
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={booking.status} />
            <span className="text-sm text-ink-subtle">{categoryLabel(booking.category)}</span>
          </div>
          <h1 className="text-h1 font-bold tracking-[-0.01em]">{booking.space?.name}</h1>
          <p className="text-ink-muted tabular">{formatDate(booking.date)} · {slotLabel(booking.slot)}</p>
        </div>

        <div className="space-y-6 p-5 md:p-6">
          {booking.status === 'pending_group' && booking.inviteToken && <QRInvite booking={booking} />}
          {sessionLive && <ActivePassCard booking={booking} onChanged={sessionChanged} embedded />}
          {booking.status === 'confirmed' && !sessionLive && (
            <section aria-labelledby="checkin-qr-title" className="grid items-center gap-5 rounded-card bg-surface-2 p-5 md:grid-cols-[auto_1fr]">
              <CheckinQR booking={booking} />
              <div className="space-y-1">
                <h2 id="checkin-qr-title" className="text-h3 font-semibold">QR เช็กอิน</h2>
                <p className="text-sm text-ink-muted">
                  {staffCheckin
                    ? 'เมื่อถึงเวลา ให้ทุกคนในกลุ่มมาพร้อมกันและแสดง QR นี้กับเจ้าหน้าที่ เจ้าหน้าที่จะนับจำนวนคนและยืนยันการเช็กอิน'
                    : 'แสดง QR นี้กับเจ้าหน้าที่ หรือกดปุ่มเช็กอินด้านล่างเมื่อถึงที่นั่ง'}
                </p>
              </div>
            </section>
          )}
          {ended && (
            <Callout tone={ended.penalty ? 'warning' : 'neutral'} icon={ended.penalty ? AlertTriangle : LogOut} title={ended.title}>
              {ended.detail}
              <Link to="/book" className="ml-2 font-semibold underline underline-offset-4">จองที่นั่งใหม่</Link>
            </Callout>
          )}
          {booking.status === 'expired' && (
            <Callout tone="danger" icon={XCircle}>สมาชิกไม่ครบ {groupMinimum(booking.space)} คนภายในเวลาที่กำหนด ห้องถูกปล่อยคืนแล้ว</Callout>
          )}

          <DetailList
            items={[
              ['รหัสการจอง', <span key="id" className="font-mono">{booking.id}</span>],
              ['สถานที่', `${booking.space?.building} · ${booking.space?.floor}`],
              booking.seatId && ['ที่นั่ง', <span key="seat" className="font-mono">{fullSeatId(booking.space, booking.seatId)}</span>],
              !booking.seatId && booking.walkInZoneId && ['โซน Walk-in', booking.zoneName],
              ['จองเมื่อ', formatTimestamp(booking.createdAt)],
              booking.checkedInAt && ['เช็กอินเมื่อ', formatTimestamp(booking.checkedInAt)],
              booking.checkedOutAt && ['เช็กเอาต์เมื่อ', formatTimestamp(booking.checkedOutAt)],
              booking.checkedInCount && staffCheckin && ['จำนวนที่มาเช็กอิน', `${booking.checkedInCount} คน`],
              booking.category === 'meeting' && ['สมาชิก', booking.participantEmails.join(', ')],
            ]}
          />

          <PlacePhotos
            building={{ url: booking.space?.buildingImageUrl, caption: booking.space?.building }}
            area={{ url: booking.space?.imageUrl, caption: booking.space?.name }}
            zone={{ url: booking.space?.zoneImageUrl, caption: booking.zoneName }}
          />

          {actionError && <ErrorState message={actionError} />}

          {/* Destructive action sits apart from check-in, so a slip can't cancel the booking. */}
          {canCancel && (
            <div className="mt-8 flex justify-end border-t border-border pt-4">
              <Button variant="danger-ghost" icon={XCircle} disabled={busy} onClick={() => setConfirming(true)} className="px-3 text-sm">
                ยกเลิกการจอง
              </Button>
            </div>
          )}
        </div>
      </Card>

      {confirming && (
        <ConfirmDialog
          title="ยกเลิกการจองนี้?"
          confirmLabel="ยกเลิกการจอง"
          cancelLabel="เก็บการจองไว้"
          busy={busy}
          onClose={() => setConfirming(false)}
          onConfirm={() => run(cancelBooking)}
        >
          <p>ที่นั่งจะถูกปล่อยให้คนอื่นจองต่อทันที ยกเลิกแล้วกู้คืนไม่ได้</p>
          {creditOn && (
            <p>ยกเลิกภายใน {POLICY.lateCancelMin} นาทีก่อนเริ่มรอบ = ยกเลิกกระชั้นชิด ({POLICY.points.lateCancel} คะแนน)</p>
          )}
        </ConfirmDialog>
      )}
    </div>
  )
}
