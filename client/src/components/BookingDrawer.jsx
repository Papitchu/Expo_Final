import { ArrowLeft, ArrowRight, CalendarDays, CalendarX2, QrCode, ShieldCheck, Users } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useCredit, useMyBookings } from '../context/bookings.js'
import { usePolling } from '../hooks/usePolling.js'
import { cancelBooking, createBooking } from '../services/bookings.js'
import { usePolicy } from '../services/features.js'
import { useAuth } from '../context/auth.js'
import { getAvailability } from '../services/spaces.js'
import { crowdLevel } from '../utils/density.js'
import { hoursOn, liveStatus, overrideLabel, rangeLabel, slotsFor } from '../i18n/shared.js'
import { BuildingHours } from './HoursBadge.jsx'
import { useNow } from '../hooks/useNow.js'
import { addDays, categoryLabel, formatDate, slotLabel, toDateString } from '../utils/format.js'
import { ATTRIBUTES, fullSeatId, seatAttributes, zonesFor } from '../utils/seats.js'
import CrowdBadge from './CrowdBadge.jsx'
import Drawer from './Drawer.jsx'
import PlacePhotos from './PlacePhotos.jsx'
import SeatMap, { SeatLegend } from './SeatMap.jsx'
import { FacilityList, RuleList } from './SpaceFacts.jsx'
import Stepper from './Stepper.jsx'
import { Button, Callout, Chip, ErrorState, Segmented, Skeleton } from './ui.jsx'
import InteractiveTimePicker from './InteractiveTimePicker.tsx'
import { CapacityMeter } from './SeatMonitorStatus.tsx'
import { capacityFromBookings } from '../utils/seatMonitor.ts'
import { formatDuration, formatMinutes } from '../utils/timeRange.ts'
import { busyRanges, firstFreeRange, mergeSlots, rangeBookable, slotBounds, slotsInRange, slotToMin } from '../utils/slotRange.ts'
import { groupMinimum, needsGroup } from '../../../shared/spaceOptions.js'
import { t, tk, locale } from '../i18n/index.js'
import { buildingName, placeName } from '../i18n/names.js'

const STEPS = [tk('วันและเวลา'), tk('ชั้นและโซน'), tk('เลือกที่นั่ง')]

function dayParts(dateString) {
  const d = new Date(`${dateString}T00:00:00`)
  return {
    weekday: d.toLocaleDateString(locale(), { weekday: 'short' }),
    day: d.toLocaleDateString(locale(), { day: 'numeric' }),
    month: d.toLocaleDateString(locale(), { month: 'short' }),
  }
}

/** Statuses that hold a person's time slot (server: BLOCKING in services/data.js). */
const HOLDING = ['pending_group', 'confirmed', 'checked_in']

function slotRemainingText(slot, category, held) {
  if (held) return t('คุณจองแล้ว')
  if (slot.checkinClosed) return t('ปิดรับแล้ว')
  if (slot.past) return t('ผ่านไปแล้ว')
  if (slot.remaining <= 0) return t('เต็ม')
  return category === 'meeting' ? t('ว่าง') : t`ว่าง ${slot.remaining}`
}

/* ---------------- Step 1 ---------------- */

function DateTimeStep({ space, date, onDate, slots, day, range, chosen, onRange, mode, onMode, rangeError, maxDate, now, held }) {
  const heldSet = new Set(held.keys())
  const bounds = slots ? slotBounds(slots) : null
  const busy = slots ? busyRanges(slots, heldSet) : []
  const today = toDateString()
  const { bookingWindowDays } = usePolicy()
  const days = Array.from({ length: bookingWindowDays + 1 }, (_, i) => addDays(today, i))
  const closedDay = day && !day.open
  const dayFull = !closedDay && slots?.every((x) => x.past || x.remaining <= 0)
  const nextOpenDay = days.find((d) => d > date && hoursOn(space.hours, d).open)

  return (
    <div className="space-y-6">
      <fieldset className="min-w-0">
        <legend className="mb-3 text-sm font-semibold">{t('วันที่')}</legend>
        <div className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
          {days.map((d) => {
            const p = dayParts(d)
            const active = d === date
            const hours = hoursOn(space.hours, d)
            const shut = !hours.open
            const special = hours.source === 'override' && hours.open
            return (
              <button
                key={d}
                type="button"
                aria-pressed={active}
                aria-label={`${formatDate(d)} · ${shut ? t`ปิด${hours.note ? ` (${hours.note})` : ''}` : rangeLabel(hours)}`}
                onClick={() => onDate(d)}
                className={`flex min-w-[60px] shrink-0 flex-col items-center rounded-control border px-2 py-2 transition-colors ${
                  active
                    ? 'border-primary bg-primary text-on-primary'
                    : shut
                      ? 'hatch border-border bg-surface-2 text-ink-subtle'
                      : 'border-border bg-surface text-ink hover:border-border-strong'
                }`}
              >
                <span className={`text-xs ${active ? '' : 'text-ink-muted'}`}>{d === today ? t('วันนี้') : p.weekday}</span>
                <span className="text-lg leading-7 font-bold tabular">{p.day}</span>
                <span className={`text-xs ${active ? '' : shut ? 'font-semibold' : special ? 'font-semibold text-primary-ink' : 'text-ink-subtle'}`}>
                  {shut ? t('ปิด') : special ? t(overrideLabel(hours.status).replace('เวลา', '')) : p.month}
                </span>
              </button>
            )
          })}
        </div>
      </fieldset>

      <fieldset className="min-w-0">
        <legend className="mb-3 text-sm font-semibold">
          {t('ช่วงเวลา')}{day?.open && <span className="ml-1 font-normal text-ink-muted">{t('· เปิด {0}{1}', rangeLabel(day), day.note ? ` · ${day.note}` : '')}</span>}
        </legend>
        {closedDay ? (
          <Callout tone="neutral" icon={CalendarX2} title={t`${buildingName(space)} ปิดในวันที่เลือก`}>
            {day.note ? `${day.status === 'maintenance' ? t('ปิดปรับปรุง') : overrideLabel(day.status)}: ${day.note}` : t('ไม่มีรอบให้จองในวันที่เลือก')}
            {nextOpenDay && (
              <button type="button" onClick={() => onDate(nextOpenDay)} className="ml-2 font-semibold text-primary-ink underline underline-offset-4">
                {t('ไปวันที่เปิดถัดไป ({0})', formatDate(nextOpenDay))}
              </button>
            )}
          </Callout>
        ) : !slots ? (
          <div className="grid grid-cols-3 gap-2">{Array.from({ length: 9 }, (_, i) => <Skeleton key={i} className="h-14" />)}</div>
        ) : (
          <div className="space-y-4">
          {bounds && !dayFull && (
            <Segmented
              label={t("วิธีเลือกเวลา")}
              value={mode}
              onChange={onMode}
              options={[{ id: 'dial', label: t('หน้าปัดเวลา') }, { id: 'slots', label: t('รายชั่วโมง') }]}
            />
          )}
          {mode === 'dial' && bounds && !dayFull ? (
            <>
              <InteractiveTimePicker
                value={range ?? { start: bounds.start, end: bounds.start + 60 }}
                onChange={onRange}
                min={bounds.start}
                max={bounds.end}
                step={60}
                busy={busy}
                label={t("ช่วงเวลาที่จะใช้")}
              />
              {rangeError && <Callout tone="warning" icon={CalendarX2}>{rangeError}</Callout>}
              {chosen.length > 1 && !rangeError && (
                <p className="text-sm text-ink-muted">{t('ระบบจะจอง {0} รอบต่อเนื่อง ({1}) ในที่นั่งเดียวกัน · เช็กอินครั้งเดียวที่รอบแรก', chosen.length, formatDuration(chosen.length * 60))}</p>
              )}
            </>
          ) : (
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
            {slots.map((s) => {
              const mine = held.get(s.slot)
              const disabled = s.past || s.remaining <= 0 || Boolean(mine)
              const active = chosen.includes(s.slot)
              return (
                <button
                  key={s.slot}
                  type="button"
                  disabled={disabled}
                  aria-pressed={active}
                  aria-label={`${slotLabel(s.slot)} · ${mine ? t`คุณจองไว้แล้วที่ ${mine.space ? placeName(mine.space) : t('พื้นที่อื่น')}` : slotRemainingText(s, space.category)}`}
                  onClick={() => onRange({ start: slotToMin(s.slot), end: slotToMin(s.slot) + 60 })}
                  className={`flex min-h-14 flex-col items-center justify-center rounded-control border px-1 transition-colors ${
                    active
                      ? 'border-primary bg-primary text-on-primary'
                      : mine
                        ? 'border-dashed border-primary/60 bg-surface-2 text-ink-muted'
                        : disabled
                          ? 'hatch border-border bg-surface-2 text-ink-subtle'
                        : 'border-border bg-surface hover:border-crowd-low hover:bg-crowd-low-soft'
                  }`}
                >
                  <span className="text-sm font-semibold tabular">{slotLabel(s.slot)}</span>
                  <span className={`text-xs ${active ? '' : mine ? 'font-semibold text-primary-ink' : disabled ? '' : 'text-crowd-low-ink'}`}>{slotRemainingText(s, space.category, mine)}</span>
                </button>
              )
            })}
          </div>
          )}
          </div>
        )}
        {held.size > 0 && (
          <p className="mt-3 text-sm text-ink-muted">{t('คุณได้จองในเวลานี้ไปแล้ว จองซ้อนเวลาเดียวกันไม่ได้')}</p>
        )}
        {dayFull && (
          <Callout tone="neutral" icon={CalendarDays} className="mt-4">
            {t('ขออภัยที่นั่งเต็มแล้ว')}
            {date < maxDate && (
              <button type="button" onClick={() => onDate(addDays(date, 1))} className="ml-2 font-semibold text-primary-ink underline underline-offset-4">
                {t('ดูวันถัดไป')}
              </button>
            )}
          </Callout>
        )}
      </fieldset>
      <div className="border-t border-border pt-5">
        <BuildingHours schedule={space.hours} buildingName={buildingName(space)} now={now} />
      </div>
      {(space.amenities?.length > 0 || space.rules?.length > 0) && (
        <div className="space-y-5 border-t border-border pt-5">
          <FacilityList space={space} />
          <RuleList space={space} />
        </div>
      )}
    </div>
  )
}

/* ---------------- Step 2 ---------------- */

/** Places left and capacity of one pickable zone for the chosen time (utils/seats.js zonesFor). */
function zoneAvailability(z, space, selectedSlot) {
  const remaining = selectedSlot?.remaining ?? 0
  if (z.kind === 'room') return { free: remaining, cap: 1 }
  if (z.kind === 'seats') {
    const taken = selectedSlot?.takenSeats ?? []
    return { free: Math.min(remaining, z.seats.filter((x) => !taken.includes(x)).length), cap: z.seats.length }
  }
  if (z.id === 'all') return { free: remaining, cap: space.capacity }
  const row = selectedSlot?.zones?.find((x) => String(x.id) === z.id)
  return { free: row?.remaining ?? 0, cap: z.capacity }
}

function ZoneOption({ z, space, active, selectedSlot, onZone }) {
  const { free, cap } = zoneAvailability(z, space, selectedSlot)
  const density = cap ? 1 - free / cap : 1
  const text = z.kind === 'room'
    ? (free > 0 ? t('ห้องว่างในรอบนี้') : t('ห้องถูกจองแล้ว'))
    : z.kind === 'walkin' ? t`Walk-in · ว่าง ${free} จาก ${cap} ที่ · ไม่ต้องเลือกที่นั่ง` : t`ว่าง ${free} จาก ${cap} ที่นั่ง`
  return (
    <button
      type="button"
      role="radio"
      aria-checked={active}
      aria-label={`${z.name} · ${text}`}
      disabled={free <= 0}
      onClick={() => onZone(z.id)}
      className={`flex w-full items-center gap-4 rounded-card border p-4 text-left transition-colors disabled:opacity-50 ${
        active ? 'border-primary bg-primary-soft ring-1 ring-primary' : 'border-border bg-surface hover:border-border-strong'
      }`}
    >
      <span
        aria-hidden="true"
        className={`grid size-5 shrink-0 place-items-center rounded-full border-2 ${active ? 'border-primary' : 'border-border-strong'}`}
      >
        {active && <span className="size-2.5 rounded-full bg-primary" />}
      </span>
      {z.imageUrl && (
        <img src={z.imageUrl} alt="" loading="lazy" width="80" height="50" className="aspect-[16/10] w-20 shrink-0 rounded-[8px] object-cover ring-1 ring-border" />
      )}
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">{z.name}</span>
        {z.description && <span className="block text-sm text-ink-muted">{z.description}</span>}
        <span className="block text-sm text-ink-muted tabular">{text}</span>
      </span>
      <CrowdBadge density={density} />
    </button>
  )
}

function ZoneStep({ space, zones, zone, onZone, selectedSlot }) {
  const fixed = zones.filter((z) => z.kind === 'seats')
  const walkIn = zones.filter((z) => z.kind === 'walkin')
  // Hybrid spaces: two clearly labelled groups, so the choice is "a numbered seat" or "walk-in".
  const groups = fixed.length && walkIn.length
    ? [
        { id: 'fixed', title: t('จองระบุที่นั่ง'), hint: t('เลือกโซน แล้วเลือกที่นั่งตามหมายเลขในขั้นถัดไป'), items: fixed },
        { id: 'walkin', title: t('Walk-in / นั่งอิสระ'), hint: t('ไม่ต้องเลือกที่นั่ง นั่งที่ว่างในโซนได้เลย'), items: walkIn },
      ]
    : [{ id: 'all', items: zones }]
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-semibold">{buildingName(space)} · {t(space.floor)}</p>
      </div>
      {space.description && <p className="text-sm text-ink-muted">{space.description}</p>}
      {space.category !== 'meeting' && selectedSlot && (
        <CapacityMeter
          title={t("ช่วงเวลาที่เลือก")}
          summary={capacityFromBookings(space.capacity, selectedSlot.remaining)}
          className="rounded-card border border-border bg-surface p-4"
        />
      )}
      <div className="space-y-5" role="radiogroup" aria-label={t("โซน")}>
        {groups.map((g) => (
          <div key={g.id} className="space-y-3">
            {g.title && (
              <div>
                <p className="font-semibold">{g.title}</p>
                <p className="text-sm text-ink-muted">{g.hint}</p>
              </div>
            )}
            {g.items.map((z) => (
              <ZoneOption key={z.id} z={z} space={space} active={zone === z.id} selectedSlot={selectedSlot} onZone={onZone} />
            ))}
          </div>
        ))}
      </div>
      <p className="text-xs text-ink-subtle">{t('ความหนาแน่นในขั้นนี้คำนวณจากการจองในรอบที่เลือก ไม่ใช่จำนวนคนตอนนี้')}</p>
    </div>
  )
}

/* ---------------- Step 3 ---------------- */

function SeatStep({ space, zoneInfo, zoneSeats, selectedSlot, seat, onSeat, attrFilter, onAttr }) {
  const { groupWindowMin } = usePolicy()
  if (zoneInfo?.kind === 'walkin') {
    const { free, cap } = zoneAvailability(zoneInfo, space, selectedSlot)
    return (
      <div className="space-y-4">
        <Callout tone="neutral" icon={Users} title={t("Walk-in · ไม่ต้องเลือกที่นั่ง")}>
          {t('นั่งที่ว่างใน')}{zoneInfo.id === 'all' ? t('พื้นที่') : zoneInfo.name}{t('ได้ตามสะดวกเมื่อมาถึง รับได้สูงสุด {0} คน ช่วงที่เลือกเหลือ {1} ที่', cap, free)}
        </Callout>
        <CapacityMeter summary={capacityFromBookings(cap, free)} title={zoneInfo.id === 'all' ? t('ที่นั่งอิสระ') : zoneInfo.name} />
      </div>
    )
  }
  if (space.category === 'meeting' && !needsGroup(space)) {
    return (
      <Callout tone="neutral" icon={QrCode} title={t("ไม่กำหนดจำนวนผู้ใช้ขั้นต่ำ")}>
        {t('ยืนยันแล้วได้ห้องทันที ไม่ต้องรอเพื่อนเข้าร่วม รองรับได้สูงสุด {0} คน', space.capacity)}
      </Callout>
    )
  }
  if (space.category === 'meeting') {
    return (
      <div className="space-y-3">
        <Callout tone="neutral" icon={QrCode} title={t`ห้องประชุมต้องมีอย่างน้อย ${groupMinimum(space)} คน`}>
          {t('หลังยืนยัน คุณจะได้ QR ให้เพื่อนสแกนเข้าร่วม สมาชิกต้องครบภายใน {0} นาทีหลังเริ่มรอบ ไม่อย่างนั้นห้องจะถูกปล่อยคืนอัตโนมัติ', groupWindowMin)}
        </Callout>
        <p className="text-sm text-ink-muted">{t('รองรับได้สูงสุด {0} คน', space.capacity)}</p>
      </div>
    )
  }

  const taken = selectedSlot?.takenSeats ?? []
  const matching = zoneSeats.filter((l) => !taken.includes(l) && attrFilter.every((a) => seatAttributes(space.seats.indexOf(l)).includes(a)))

  return (
    <div className="space-y-4">
      <div>
        <p className="mb-2 text-sm font-semibold">{t('อยากได้ที่นั่งแบบไหน?')}</p>
        <div className="flex flex-wrap gap-2">
          {ATTRIBUTES.map((a) => (
            <Chip key={a.id} selected={attrFilter.includes(a.id)} onClick={() => onAttr(a.id)}>
              {a.label}
            </Chip>
          ))}
        </div>
        <p className="mt-2 text-sm text-ink-muted tabular" aria-live="polite">
          {attrFilter.length ? t`ตรงเงื่อนไขและว่าง ${matching.length} ที่` : t`ว่าง ${zoneSeats.filter((l) => !taken.includes(l)).length} ที่ในโซนนี้`}
        </p>
      </div>
      <SeatLegend />
      <SeatMap space={space} seats={zoneSeats} takenSeats={taken} selected={seat} onSelect={onSeat} attrFilter={attrFilter} />
    </div>
  )
}

/* ---------------- Drawer ---------------- */

export default function BookingDrawer({ space, onClose }) {
  const navigate = useNavigate()
  const myBookings = useMyBookings()
  const { enabled: creditOn, credit } = useCredit()
  const POLICY = usePolicy()
  const { user } = useAuth()
  // Admins are exempt from the per-person limits (daily cap, credit tier), as on the server.
  const limited = user?.role !== 'admin'
  const today = toDateString()
  const maxDate = addDays(today, POLICY.bookingWindowDays)

  const now = useNow(60_000)
  const [step, setStep] = useState(1)
  // Start on the first date the building is open and still has a slot ahead (today is often closed at night).
  const [date, setDate] = useState(() => {
    const days = Array.from({ length: POLICY.bookingWindowDays + 1 }, (_, i) => addDays(today, i))
    const hourNow = Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Bangkok', hour: '2-digit', hourCycle: 'h23' }).format(new Date()))
    return days.find((d) => slotsFor(hoursOn(space.hours, d)).some((s) => d > today || Number(s.slice(0, 2)) >= hourNow)) ?? today
  })
  // Continuous range of whole hours (minutes since midnight); null = the first free hour.
  const [range, setRange] = useState(null)
  const [timeMode, setTimeMode] = useState('dial')
  const zones = useMemo(() => zonesFor(space), [space])
  const [zone, setZone] = useState(zones.length === 1 ? zones[0].id : '')
  const [seat, setSeat] = useState('')
  const [attrFilter, setAttrFilter] = useState([])
  const [error, setError] = useState('')
  const [clash, setClash] = useState(null) // the user's own booking that holds this slot, after a 409
  const [busy, setBusy] = useState(false)

  // The user's own bookings on this date, by slot: those slots can't be booked again.
  const held = useMemo(
    () => new Map((myBookings.data ?? []).filter((b) => b.date === date && HOLDING.includes(b.status)).map((b) => [b.slot, b])),
    [myBookings.data, date],
  )

  // Hours this person already holds or used on the date: the admin's daily cap counts them all.
  const hoursOnDate = useMemo(
    () => (myBookings.data ?? []).filter((b) => b.date === date && b.ownerId === user?.id && !['cancelled', 'expired'].includes(b.status)).length,
    [myBookings.data, date, user?.id],
  )
  const cap = limited ? POLICY.maxHoursPerDay : 0

  const slots = usePolling(() => getAvailability(space.id, date), 15_000, `${space.id}|${date}`)
  const daySlots = useMemo(() => slots.data?.slots ?? [], [slots.data])
  const heldSet = useMemo(() => new Set(held.keys()), [held])
  const timeRange = range ?? firstFreeRange(daySlots, heldSet)
  const chosen = slotsInRange(timeRange)
  const selectedSlot = mergeSlots(daySlots, chosen)
  const rangeError = !timeRange || !daySlots.length
    ? ''
    : !rangeBookable(timeRange, daySlots, heldSet)
      ? t('ช่วงนี้มีชั่วโมงที่เต็ม ผ่านไปแล้ว ปิดรับเช็กอินแล้ว หรือคุณจองไว้แล้ว · เลื่อนเวลาเริ่มหรือสิ้นสุด')
      : space.category === 'meeting' && chosen.length > 1
        ? t('ห้องประชุมจองได้ครั้งละ 1 ชั่วโมง')
        : cap && hoursOnDate + chosen.length > cap
          ? t`จองได้สูงสุดวันละ ${cap} ชั่วโมง${POLICY.examMode ? t(' (ช่วงสอบ)') : ''}${hoursOnDate ? t` · วันที่เลือกจองไว้แล้ว ${hoursOnDate} ชั่วโมง` : ''}`
          : limited && creditOn && credit?.tier === 'limited' && chosen.length > 1
            ? t('คะแนนเครดิตระดับจำกัด จองได้วันละ 1 ชั่วโมง')
            : ''
  const zoneSeats = zones.find((z) => z.id === zone)?.seats ?? []
  const zoneInfo = zones.find((z) => z.id === zone)
  // A numbered seat is needed only in a fixed-seat zone; walk-in zones and rooms take none.
  const needsSeat = zoneInfo?.kind === 'seats'
  const isMeeting = space.category === 'meeting'

  const timeOk = chosen.length > 0 && !rangeError
  const canNext = step === 1 ? timeOk : step === 2 ? Boolean(zone) : false
  const ready = timeOk && zone && (!needsSeat || seat)

  function changeDate(value) {
    setDate(value)
    setRange(null)
    setSeat('')
  }
  function toggleAttr(id) {
    setAttrFilter((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]))
  }

  function pickAnotherTime() {
    setClash(null)
    setError('')
    setRange(null)
    setSeat('')
    setStep(1)
  }

  async function confirm() {
    setBusy(true)
    setError('')
    setClash(null)
    // One POST per hour (the server books fixed 1-hour slots). If a later hour fails, the hours
    // already booked are cancelled again, inside the server's no-penalty cancel grace.
    const made = []
    try {
      for (const hour of chosen) {
        made.push(await createBooking({
          spaceId: space.id,
          date,
          slot: hour,
          seatId: needsSeat ? seat : undefined,
          zoneId: zoneInfo?.kind === 'walkin' && zoneInfo.id !== 'all' ? Number(zoneInfo.id) : undefined,
        }))
      }
      const booking = made[0]
      myBookings.refresh()
      if (isMeeting) {
        navigate(`/bookings/${booking.id}`, { state: { flash: t('ล็อกห้องไว้ให้แล้ว ชวนเพื่อนสแกน QR ให้ครบก่อนหมดเวลา') } })
      } else {
        const hours = made.length > 1 ? t` ${made.length} ชั่วโมง` : ''
        navigate('/my-bookings', { state: { flash: t`จองสำเร็จ${hours} · ${booking.id}`, highlight: booking.id } })
      }
    } catch (err) {
      await Promise.allSettled(made.map((b) => cancelBooking(b.id)))
      if (made.length) myBookings.refresh()
      setBusy(false)
      slots.refresh()
      if (err.status === 409) {
        // The slot clashes with one of the user's own bookings (e.g. made in another tab): say which, offer a way out.
        const list = (await myBookings.refresh()) ?? myBookings.data ?? []
        const mine = list.find((b) => b.date === date && chosen.includes(b.slot) && HOLDING.includes(b.status) && !made.some((m) => m.id === b.id))
        if (mine) return setClash(mine)
      }
      setError(err.message)
    }
  }

  const when = timeOk ? t`${formatDate(date)} · ${formatMinutes(timeRange.start)}–${formatMinutes(timeRange.end)} น.` : ''
  const zoneName = zone && zones.length > 1 ? zones.find((z) => z.id === zone)?.name.split(' · ')[0] : ''
  const blocker =
    step === 1 && !timeOk ? (rangeError || t('เลือกช่วงเวลาก่อน')) : step === 2 && !zone ? t('เลือกโซนก่อน') : step === 3 && !ready ? t('เลือกที่นั่งบนผังก่อนยืนยัน') : ''

  const { label: crowdText } = crowdLevel(space.density)
  const live = liveStatus(space.hours, now)
  const nowText = live.state === 'closed' ? t`ตอนนี้ปิดอยู่ · ${live.detail}` : t`ตอนนี้${crowdText}${live.state === 'closing_soon' ? t` · ใกล้ปิด ${live.detail}` : ''}`

  return (
    <Drawer
      open
      onClose={onClose}
      title={placeName(space)}
      subtitle={`${categoryLabel(space.category)} · ${buildingName(space)} ${t(space.floor)} · ${nowText}`}
      header={<Stepper steps={STEPS.map((s) => t(s))} current={step} onStep={setStep} />}
      footer={
        <div className="space-y-3">
          {clash && (
            <div role="alert" className="space-y-3 rounded-control bg-danger-soft p-4 text-sm text-danger">
              <p className="font-semibold">{t('คุณจองเวลานี้ไว้แล้วที่')} {clash.space ? placeName(clash.space) : t('พื้นที่อื่น')} ({slotLabel(clash.slot)})</p>
              <div className="flex flex-wrap items-center gap-2">
                <Button onClick={pickAnotherTime} className="min-h-10 px-4 text-sm">{t('เลือกเวลาอื่น')}</Button>
                <Link to={`/bookings/${clash.id}`} className="inline-flex min-h-10 items-center px-2 font-semibold text-primary-ink underline-offset-4 hover:underline">
                  {t('ดูการจองเดิม →')}
                </Link>
              </div>
            </div>
          )}
          {error && <ErrorState message={error} />}
          <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 text-sm" aria-live="polite">
            <p className="text-ink-muted tabular">
              {when || t('ยังไม่ได้เลือกวันและเวลา')}
              {zoneName && ` · ${zoneName}`}
            </p>
            {seat ? (
              <p className="font-mono text-[15px] font-semibold text-ink">{fullSeatId(space, seat)}</p>
            ) : (
              blocker && <p id="booking-blocker" className="text-ink-subtle">{blocker}</p>
            )}
          </div>
          <div className="flex items-center gap-3">
            {step > 1 && (
              <Button variant="secondary" icon={ArrowLeft} onClick={() => setStep(step - 1)} className="px-4" aria-label={t("ย้อนกลับ")}>
                <span className="hidden sm:inline">{t('ย้อนกลับ')}</span>
              </Button>
            )}
            <span className="flex-1" />
            {step < 3 ? (
              <Button disabled={!canNext} aria-describedby={blocker ? 'booking-blocker' : undefined} onClick={() => setStep(step + 1)}>
                {t('ถัดไป')} <ArrowRight className="size-[18px]" aria-hidden="true" />
              </Button>
            ) : (
              <Button disabled={!ready} aria-describedby={blocker ? 'booking-blocker' : undefined} busy={busy} onClick={confirm}>
                {busy ? t('กำลังจอง…') : isMeeting ? t('ยืนยันและสร้าง QR') : t('ยืนยันการจอง')}
              </Button>
            )}
          </div>
        </div>
      }
    >
      {slots.error && !slots.data && <ErrorState message={slots.error.message} onRetry={slots.refresh} className="mb-4" />}
      {step === 1 && (
        <DateTimeStep
          space={space}
          date={date}
          onDate={changeDate}
          slots={slots.data?.slots}
          day={slots.data?.day}
          now={now}
          range={timeRange}
          chosen={chosen}
          onRange={(v) => {
            setRange(v)
            setSeat('')
          }}
          mode={timeMode}
          onMode={setTimeMode}
          rangeError={rangeError}
          maxDate={maxDate}
          held={held}
        />
      )}
      {step === 2 && (
        <ZoneStep
          space={space}
          zones={zones}
          zone={zone}
          onZone={(z) => {
            setZone(z)
            setSeat('')
          }}
          selectedSlot={selectedSlot}
        />
      )}
      {step === 3 && <RuleList space={space} prominent className="mb-5" />}
      {step === 3 && (
        <PlacePhotos
          title={t("ตรวจสอบสถานที่ก่อนยืนยัน")}
          className="mb-5"
          building={{ url: space.buildingImageUrl, caption: buildingName(space) }}
          area={{ url: space.imageUrl, caption: `${placeName(space)} · ${t(space.floor)}` }}
          zone={{ url: zones.find((z) => z.id === zone)?.imageUrl, caption: zones.find((z) => z.id === zone)?.name }}
        />
      )}
      {step === 3 && (
        <SeatStep
          space={space}
          zoneInfo={zoneInfo}
          zoneSeats={zoneSeats}
          selectedSlot={selectedSlot}
          seat={seat}
          onSeat={setSeat}
          attrFilter={attrFilter}
          onAttr={toggleAttr}
        />
      )}
      {/* Policy reminder scrolls with the step instead of pinning a tall card over the seat map on phones. */}
      {step === 3 && (
        <Callout tone="primary" icon={ShieldCheck} title={t("ก่อนยืนยัน")} className="mt-5">
          {t('เช็กอินภายใน {0} นาทีหลังเริ่มรอบ ไม่เช็กอิน = No-show', POLICY.checkinGraceMin)}{creditOn && t` (${POLICY.points.noShow} คะแนน)`} {t('และที่นั่งถูกปล่อยคืน · พักได้ 1 ครั้ง {0} นาที (ช่วงมื้ออาหาร {1} นาที) · เช็กเอาต์ก่อนเวลาไม่เสียคะแนนและจองใหม่ได้ทันที', POLICY.breakMin, POLICY.breakPassMin)}
          {creditOn && t` · ยกเลิกก่อนเริ่ม ${POLICY.lateCancelMin} นาทีไม่เสียคะแนน`}
        </Callout>
      )}
    </Drawer>
  )
}
