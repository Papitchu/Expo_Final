// Monitor colours and countdown text for seat sessions (components/SeatMonitorStatus.tsx).
// Classes use the --color-status-* tokens in styles/app.css.
import { AlertTriangle, CheckCircle2, Clock, Coffee, User } from 'lucide-react'
import type { ComponentType } from 'react'
import type { CapacitySummary, MonitorState } from '../hooks/useSeatSessionLogic.ts'
import { t } from '../i18n/index.js'

type IconType = ComponentType<{ className?: string; 'aria-hidden'?: boolean | 'true' }>

export const STATUS_STYLE: Record<MonitorState, { pill: string; dot: string; bar: string; icon: IconType }> = {
  AVAILABLE: { pill: 'bg-status-available-soft text-status-available-ink', dot: 'bg-status-available', bar: 'bg-status-available', icon: CheckCircle2 },
  RESERVED: { pill: 'bg-status-reserved-soft text-status-reserved-ink', dot: 'bg-status-reserved', bar: 'bg-status-reserved', icon: Clock },
  OCCUPIED: { pill: 'bg-status-occupied-soft text-status-occupied-ink', dot: 'bg-status-occupied', bar: 'bg-status-occupied', icon: User },
  ON_BREAK: { pill: 'bg-status-break-soft text-status-break-ink', dot: 'bg-status-break', bar: 'bg-status-break', icon: Coffee },
  WARNING: { pill: 'bg-status-warning-soft text-status-warning-ink', dot: 'bg-status-warning', bar: 'bg-status-warning', icon: AlertTriangle },
}

/** 125000 → "2:05"; one hour or more → "1:02:05". */
export function formatCountdown(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000))
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = String(total % 60).padStart(2, '0')
  return h ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`
}

/**
 * Monitor summary for a free-seating area from booking availability: places booked for the
 * chosen time count as RESERVED (they are bookings, not people detected on site).
 */
export function capacityFromBookings(capacity: number, remaining: number): CapacitySummary {
  const inUse = Math.max(0, Math.min(capacity, capacity - remaining))
  const available = capacity - inUse
  return {
    capacity,
    counts: { AVAILABLE: available, RESERVED: inUse, OCCUPIED: 0, ON_BREAK: 0, WARNING: 0 },
    inUse,
    available,
    label: t`${inUse}/${capacity} ที่นั่ง`,
  }
}
