import { ArrowRight, UserPlus, Users, XCircle } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Button, Card, DetailList, EmptyState, ErrorState, LinkButton, Skeleton } from '../components/ui.jsx'
import { useAuth } from '../context/auth.js'
import { useMyBookings } from '../context/bookings.js'
import { usePolling } from '../hooks/usePolling.js'
import { joinInvite, previewInvite } from '../services/bookings.js'
import { formatDate, slotLabel } from '../utils/format.js'
import { groupMinimum } from '../../../shared/spaceOptions.js'
import { t } from '../i18n/index.js'
import { buildingName, placeName } from '../i18n/names.js'

export default function JoinGroupPage() {
  const { token } = useParams()
  const navigate = useNavigate()
  const { user } = useAuth()
  const myBookings = useMyBookings()
  const { data: booking, error } = usePolling(() => previewInvite(token), 5_000, token)
  const [joinError, setJoinError] = useState('')
  const [busy, setBusy] = useState(false)

  if (error && !booking) {
    return (
      <div className="mx-auto max-w-lg px-4 py-10">
        <Card>
          <EmptyState icon={XCircle} title={t("เข้าร่วมกลุ่มไม่ได้")} action={<Link className="font-semibold text-primary-ink" to="/">{t('กลับหน้าหลัก')}</Link>}>
            {error.message}
          </EmptyState>
        </Card>
      </div>
    )
  }
  if (!booking) {
    return (
      <div className="mx-auto max-w-lg px-4 py-10">
        <Card className="p-6"><Skeleton className="h-56" /></Card>
      </div>
    )
  }

  const alreadyIn = booking.participants.includes(user?.id)
  const needed = groupMinimum(booking.space)

  async function join() {
    setBusy(true)
    setJoinError('')
    try {
      const joined = await joinInvite(token)
      myBookings.refresh()
      const flash = joined.status === 'confirmed' ? t('เข้าร่วมแล้ว — สมาชิกครบ การจองได้รับการยืนยัน!') : t('เข้าร่วมกลุ่มแล้ว')
      navigate(`/bookings/${joined.id}`, { state: { flash } })
    } catch (err) {
      setJoinError(err.message)
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto max-w-lg px-4 py-6 md:py-10">
      <Card className="space-y-6 p-6">
        <div className="space-y-3">
          <span className="grid size-12 place-items-center rounded-card bg-primary-soft text-primary-soft-ink">
            <Users className="size-6" aria-hidden="true" />
          </span>
          <p className="text-sm font-semibold text-primary-ink">{t('คำเชิญเข้าร่วมห้องประชุม')}</p>
          <h1 className="text-h1 font-bold">{placeName(booking.space)}</h1>
        </div>
        <DetailList
          items={[
            [t('สถานที่'), `${buildingName(booking.space)} · ${t(booking.space?.floor)}`],
            [t('วันที่'), formatDate(booking.date)],
            [t('เวลา'), slotLabel(booking.slot)],
            [t('สมาชิก'), t`${booking.participants.length}/${needed} คน`],
          ]}
        />
        <p className="text-sm break-words text-ink-muted">{booking.participantEmails.join(', ')}</p>
        {joinError && <ErrorState message={joinError} />}
        {alreadyIn ? (
          <LinkButton to={`/bookings/${booking.id}`} variant="secondary" className="w-full">
            {t('คุณอยู่ในกลุ่มนี้แล้ว · ดูการจอง')} <ArrowRight className="size-4" aria-hidden="true" />
          </LinkButton>
        ) : (
          <Button icon={UserPlus} busy={busy} onClick={join} className="w-full">
            {busy ? t('กำลังเข้าร่วม…') : t('เข้าร่วมกลุ่ม')}
          </Button>
        )}
      </Card>
    </div>
  )
}
