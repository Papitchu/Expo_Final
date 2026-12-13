// Opening-hours UI shared by the student views and the admin portal. The rules themselves
// live in shared/hours.js (the API books against the same functions).
import { CalendarClock, Clock, DoorClosed, DoorOpen, Wrench } from 'lucide-react'
import {
  WEEKDAYS, addDays, bangkokNow, hoursOn, isoWeekday, overrideLabel, rangeLabel, upcomingOverrides,
} from '../i18n/shared.js'
import { formatDate } from '../utils/format.js'
import { Badge } from './ui.jsx'
import { t } from '../i18n/index.js'

const LIVE = {
  open: { tone: 'success', icon: DoorOpen },
  closing_soon: { tone: 'warning', icon: Clock },
  closed: { tone: 'neutral', icon: DoorClosed },
}

/** "เปิดอยู่ · ถึง 20:00 น." / "ใกล้ปิด · ปิด 20:00 น." / "ปิดอยู่ · เปิด พรุ่งนี้ 08:00 น." */
export function OpenStatusBadge({ live, compact = false, className = '' }) {
  if (!live) return null
  const maintenance = live.day?.status === 'maintenance'
  const s = maintenance ? { tone: 'danger', icon: Wrench } : LIVE[live.state]
  const label = live.label
  return (
    <Badge tone={s.tone} icon={s.icon} className={className}>
      {label}
      {!compact && <span className="font-medium opacity-90">· {live.detail}</span>}
    </Badge>
  )
}

/**
 * Student view of a building's hours: the next seven days (date exceptions applied, today
 * first) and the coming holidays / exam-week changes with their reasons.
 */
export function BuildingHours({ schedule, buildingName, now }) {
  const today = bangkokNow(now).date
  const week = Array.from({ length: 7 }, (_, i) => hoursOn(schedule, addDays(today, i)))
  const later = upcomingOverrides(schedule, addDays(today, 7), 4)
  const maintenance = schedule?.maintenance

  return (
    <section aria-labelledby="hours-title" className="space-y-3">
      <h3 id="hours-title" className="flex items-center gap-2 text-sm font-semibold">
        <CalendarClock className="size-4 text-ink-muted" aria-hidden="true" />
        {t('เวลาเปิด–ปิด{0}', buildingName ? ` · ${buildingName}` : '')}
      </h3>
      {maintenance && (
        <p className="flex items-start gap-2 rounded-control bg-danger-soft p-3 text-sm text-danger">
          <Wrench className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>{t('ปิดปรับปรุงชั่วคราว: {0} · ยังจองไม่ได้จนกว่าจะเปิดอีกครั้ง', maintenance)}</span>
        </p>
      )}
      <ul className="divide-y divide-border rounded-control border border-border text-sm">
        {week.map((day) => {
          const wd = WEEKDAYS[isoWeekday(day.date) - 1]
          const special = day.source === 'override'
          return (
            <li key={day.date} className={`flex items-center gap-3 px-3 py-2 ${day.date === today ? 'bg-surface-2' : ''}`}>
              <span className="w-24 shrink-0 font-medium">
                {day.date === today ? t('วันนี้') : `${wd.label}`}
                <span className="ml-1 text-xs font-normal text-ink-subtle tabular">{Number(day.date.slice(8))}</span>
              </span>
              <span className={`tabular ${day.open ? 'text-ink' : 'text-ink-muted'}`}>{rangeLabel(day)}</span>
              {special && (
                <span className="ml-auto min-w-0 break-words text-xs font-medium text-primary-ink" title={day.note ?? ''}>
                  {overrideLabel(day.status)}{day.note ? ` · ${day.note}` : ''}
                </span>
              )}
            </li>
          )
        })}
      </ul>
      {later.length > 0 && (
        <div className="space-y-1">
          <p className="text-xs font-semibold text-ink-muted">{t('กำหนดการพิเศษถัดไป')}</p>
          <ul className="space-y-1 text-sm">
            {later.map((o) => (
              <li key={o.date} className="flex flex-wrap gap-x-2">
                <span className="tabular">{formatDate(o.date)}</span>
                <span className="text-ink-muted">
                  {overrideLabel(o.status)}
                  {o.status !== 'closed' && ` ${rangeLabel({ open: true, from: o.open, to: o.close })}`}
                  {o.note ? ` · ${o.note}` : ''}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  )
}
