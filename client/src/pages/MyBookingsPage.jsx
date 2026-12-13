import { CalendarPlus, CalendarX, ChevronRight, Map, Ticket } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import ActivePassCard from '../components/ActivePassCard.jsx'
import CreditScoreCard from '../components/CreditScoreCard.jsx'
import CrossLinkCard from '../components/CrossLinkCard.jsx'
import StatusBadge from '../components/StatusBadge.jsx'
import { Callout, Card, EmptyState, ErrorState, LinkButton, PageHeader, Segmented, Skeleton } from '../components/ui.jsx'
import { useCredit, useMyBookings } from '../context/bookings.js'
import { categoryLabel, formatDate, slotLabel, UPCOMING_STATUSES } from '../utils/format.js'
import { fullSeatId } from '../utils/seats.js'
import { slotStartMs } from '../utils/time.js'
import { AlertTriangle, CheckCircle2, LogOut } from 'lucide-react'
import { END_REASON_TEXT } from '../utils/session.ts'
import { t } from '../i18n/index.js'
import { placeName } from '../i18n/names.js'

/** The booking to show on the pass: in progress first, else the next one coming up. */
function pickActive(bookings) {
  return bookings
    .filter((b) => UPCOMING_STATUSES.includes(b.status))
    .sort((a, b) => slotStartMs(a.date, a.slot) - slotStartMs(b.date, b.slot))[0]
}

function BookingRow({ b, highlight }) {
  return (
    <li>
      <Link
        to={`/bookings/${b.id}`}
        className={`group flex items-center gap-4 rounded-control px-3 py-3.5 text-ink no-underline transition-colors hover:bg-surface-2 md:px-4 ${
          highlight ? 'bg-primary-soft' : ''
        }`}
      >
        <div className="hidden w-16 shrink-0 text-center sm:block">
          <p className="text-xs text-ink-muted">{formatDate(b.date).split(' ')[0]}</p>
          <p className="text-h3 font-bold tabular">{b.slot}</p>
        </div>
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={b.status} />
            <span className="text-xs text-ink-subtle">{categoryLabel(b.category)}</span>
          </div>
          <p className="break-words font-semibold">{placeName(b.space)}</p>
          <p className="truncate text-sm text-ink-muted tabular">
            {formatDate(b.date)} · {slotLabel(b.slot)}
            {b.seatId ? ` · ${fullSeatId(b.space, b.seatId)}` : b.walkInZoneId ? ` · Walk-in ${b.zoneName}` : ''}
            {b.category === 'meeting' && t` · ${b.participants.length} คน`}
          </p>
        </div>
        <ChevronRight className="size-5 shrink-0 text-ink-subtle transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
      </Link>
    </li>
  )
}

export default function MyBookingsPage() {
  const { state } = useLocation()
  const { data, error, loading, refresh } = useMyBookings()
  const [tab, setTab] = useState('upcoming')
  // Why the last pass ended (check-out or a released seat): offers to book again right away.
  const [ended, setEnded] = useState(null)

  const all = useMemo(() => data ?? [], [data])
  const active = useMemo(() => pickActive(all), [all])
  const { enabled: creditOn, credit } = useCredit()
  const upcoming = all.filter((b) => UPCOMING_STATUSES.includes(b.status) && b.id !== active?.id)
  const past = all.filter((b) => !UPCOMING_STATUSES.includes(b.status))
  const rows = tab === 'upcoming' ? upcoming : past

  return (
    <div className="mx-auto max-w-content space-y-8 px-4 py-6 md:px-6 md:py-10 xl:px-8">
      <PageHeader
        title={t("การจองของฉัน")}
        description={t("บัตรผ่าน เช็กอิน พัก เช็กเอาต์ และประวัติการจองทั้งหมด")}
        actions={<LinkButton to="/book" icon={CalendarPlus} variant="secondary">{t('จองเพิ่ม')}</LinkButton>}
      />

      {state?.flash && (
        <Callout tone="primary" icon={CheckCircle2} className="[animation:toast-in_200ms_ease-out]">
          <span role="status">{state.flash}</span>
        </Callout>
      )}
      {ended && END_REASON_TEXT[ended] && (
        <Callout
          tone={END_REASON_TEXT[ended].penalty ? 'warning' : 'primary'}
          icon={END_REASON_TEXT[ended].penalty ? AlertTriangle : LogOut}
          title={END_REASON_TEXT[ended].title}
        >
          <span role="status">{END_REASON_TEXT[ended].detail}</span>
          <Link to="/book" className="ml-2 font-semibold underline underline-offset-4">{t('จองที่นั่งใหม่')}</Link>
        </Callout>
      )}
      {error && <ErrorState message={error.message} onRetry={refresh} />}

      {loading && !data ? (
        <Card className="p-6"><Skeleton className="h-48" /></Card>
      ) : active ? (
        <ActivePassCard booking={active} onChanged={refresh} onEnded={setEnded} />
      ) : (
        data && (
          <Card>
            <EmptyState
              icon={Ticket}
              title={t("ยังไม่มีบัตรผ่านที่ใช้งาน")}
              action={<LinkButton to="/book">{t('ค้นหาที่นั่ง')}</LinkButton>}
            >
              {t('จองที่นั่งแล้ว QR เช็กอินและตัวจับเวลาจะแสดงที่นี่')}
            </EmptyState>
          </Card>
        )
      )}

      <div className={`grid grid-cols-[minmax(0,1fr)] items-start gap-6 ${creditOn ? 'lg:grid-cols-[minmax(0,1fr)_360px]' : ''}`}>
        <section aria-labelledby="list-title" className="card p-2 md:p-3">
          <div className="flex flex-wrap items-center justify-between gap-3 px-2 pt-2 pb-3 md:px-3">
            <h2 id="list-title" className="text-h3 font-semibold">{t('รายการจอง')}</h2>
            <Segmented
              label={t("ช่วงเวลา")}
              value={tab}
              onChange={setTab}
              options={[
                { id: 'upcoming', label: t('กำลังจะมาถึง'), count: upcoming.length },
                { id: 'past', label: t('ประวัติ'), count: past.length },
              ]}
            />
          </div>
          {rows.length > 0 ? (
            <ul className="divide-y divide-border">
              {rows.map((b) => <BookingRow key={b.id} b={b} highlight={state?.highlight === b.id} />)}
            </ul>
          ) : (
            data && (
              <EmptyState icon={CalendarX} title={tab === 'upcoming' ? t('ไม่มีการจองอื่นที่กำลังจะมาถึง') : t('ยังไม่มีประวัติการจอง')}>
                {tab === 'upcoming' && active ? t('การจองถัดไปของคุณแสดงอยู่ในบัตรผ่านด้านบน') : null}
              </EmptyState>
            )
          )}
        </section>

        {creditOn && (credit ? <CreditScoreCard credit={credit} /> : <Skeleton className="h-[420px]" />)}
      </div>

      <nav aria-label={t("ไปยังหน้าอื่น")}>
        <ul className="grid gap-4 md:grid-cols-2 md:gap-6">
          <li><CrossLinkCard to="/book" icon={CalendarPlus} title={t("จองรอบถัดไป")} description={t("เลือกที่นั่งตามปลั๊ก หน้าต่าง หรือโต๊ะที่ชอบ")} /></li>
          <li><CrossLinkCard to="/" icon={Map} title={t("ดูแผนที่ความหนาแน่น")} description={t("เช็กว่าอาคารไหนยังว่างก่อนออกเดิน")} /></li>
        </ul>
      </nav>
    </div>
  )
}
