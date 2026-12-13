import { AlertTriangle, Check, Clock, Lock, Pause, Plug, User } from 'lucide-react'
import { seatAttributes, fullSeatId } from '../utils/seats.js'
import { t } from '../i18n/index.js'

// Seat states (.impeccable/design-full.md §2.4): shape/icon + printed ID, never color alone.
const STATE = {
  available: { cls: 'border-[1.5px] border-crowd-low bg-surface text-ink hover:bg-crowd-low-soft', icon: null, get text() { return t('ว่าง') } },
  selected: { cls: 'border-[1.5px] border-primary bg-primary text-on-primary shadow-raised', icon: Check, get text() { return t('ที่เลือก') } },
  unavailable: { cls: 'hatch border border-border bg-surface-2 text-ink-subtle', icon: Lock, get text() { return t('ไม่ว่าง') } },
  reserved: { cls: 'border border-transparent bg-seat-reserved text-seat-reserved-ink', icon: Clock, get text() { return t('จองแล้ว · รอเช็กอิน') } },
  occupied: { cls: 'border border-transparent bg-seat-occupied text-ink', icon: User, get text() { return t('ใช้งานอยู่') } },
  break: { cls: 'border border-dashed border-ink-subtle bg-seat-occupied text-ink', icon: Pause, get text() { return t('พัก (Break Pass)') } },
  alert: { cls: 'border border-transparent bg-seat-alert text-white', icon: AlertTriangle, get text() { return t('เกินเวลา / ยึดที่') } },
}

export function SeatTile({ label, state, space, attrs = [], dim = false, onClick, size = 'md' }) {
  const s = STATE[state]
  const Icon = s.icon
  const interactive = Boolean(onClick) && state !== 'unavailable'
  const id = space ? fullSeatId(space, label) : label
  const dims = size === 'lg' ? 'h-16 min-w-16' : 'h-14 min-w-14 md:h-[52px] md:min-w-[52px]'
  return (
    <button
      type="button"
      disabled={!interactive}
      aria-pressed={onClick ? state === 'selected' : undefined}
      aria-label={t`ที่นั่ง ${id} · ${s.text}${attrs.includes('outlet') ? t(' · มีปลั๊ก') : ''}${attrs.includes('window') ? t(' · ริมหน้าต่าง') : ''}`}
      title={`${id} · ${s.text}`}
      onClick={interactive ? onClick : undefined}
      className={`relative flex flex-col items-center justify-center gap-0.5 rounded-control px-1 transition-[background-color,box-shadow,opacity,transform] ${dims} ${s.cls} ${
        dim ? 'opacity-35' : ''
      } ${interactive ? 'active:scale-95' : 'cursor-default'}`}
    >
      {Icon ? <Icon className="size-4" aria-hidden="true" strokeWidth={2.25} /> : null}
      <span className="font-mono text-[12px] leading-none font-semibold">{label}</span>
      {attrs.includes('outlet') && state !== 'selected' && (
        <Plug className="absolute top-1 right-1 size-2.5 opacity-70" aria-hidden="true" />
      )}
    </button>
  )
}

export function SeatLegend({ states = ['available', 'selected', 'unavailable'], className = '' }) {
  return (
    <ul className={`flex flex-wrap gap-x-4 gap-y-2 text-sm text-ink-muted ${className}`} aria-label={t("คำอธิบายสถานะที่นั่ง")}>
      {states.map((k) => {
        const Icon = STATE[k].icon
        return (
          <li key={k} className="inline-flex items-center gap-2">
            <span aria-hidden="true" className={`grid size-5 place-items-center rounded-[5px] ${STATE[k].cls}`}>
              {Icon && <Icon className="size-3" strokeWidth={2.5} />}
            </span>
            {STATE[k].text}
          </li>
        )
      })}
      <li className="inline-flex items-center gap-2">
        <Plug className="size-3.5" aria-hidden="true" /> {t('มีปลั๊ก')}
      </li>
    </ul>
  )
}

/**
 * Student seat picker for one zone. `seats` = labels in the zone; indexes come from the full space list
 * so attributes stay stable across zones.
 */
export default function SeatMap({ space, seats, takenSeats, selected, onSelect, attrFilter = [] }) {
  return (
    <div className="rounded-card bg-surface-2 p-4">
      <div className="mb-3 flex items-center justify-between text-xs font-medium text-ink-subtle">
        <span>{t('◀ ฝั่งหน้าต่าง')}</span>
        <span>{t('ทางเดิน ▶')}</span>
      </div>
      <div className="grid grid-cols-4 justify-items-center gap-2 sm:gap-3" role="group" aria-label={t("ผังที่นั่ง")}>
        {seats.map((label) => {
          const index = space.seats.indexOf(label)
          const attrs = seatAttributes(index)
          const taken = takenSeats.includes(label)
          const state = taken ? 'unavailable' : selected === label ? 'selected' : 'available'
          const dim = !taken && attrFilter.length > 0 && !attrFilter.every((a) => attrs.includes(a))
          return (
            <SeatTile key={label} label={label} state={state} space={space} attrs={attrs} dim={dim} onClick={() => onSelect(label)} />
          )
        })}
      </div>
    </div>
  )
}
