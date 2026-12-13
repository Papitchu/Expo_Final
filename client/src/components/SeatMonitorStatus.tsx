// Live monitor display for seat sessions (hooks/useSeatSessionLogic.ts): a status pill per seat and
// an aggregate meter for free-seating zones. Colours come from the --color-status-* tokens in
// styles/app.css, so light and dark themes both meet AA; every state also has a text label and an
// icon, so colour is never the only signal.
import { formatCountdown, STATUS_STYLE } from '../utils/seatMonitor.ts'
import { MONITOR_STATES } from '../hooks/useSeatSessionLogic.ts'
import type { CapacitySummary, MonitorState, MonitorView } from '../hooks/useSeatSessionLogic.ts'
import { t } from '../i18n/index.js'

const COUNTDOWN_LABEL: Partial<Record<MonitorState, string>> = {
  get RESERVED() { return t('เช็กอินภายใน') },
  get OCCUPIED() { return t('เหลือ') },
  get ON_BREAK() { return t('กลับภายใน') },
  get WARNING() { return t('ปล่อยที่นั่งใน') },
}

interface StatusPillProps {
  view: MonitorView
  /** Seat label or person, shown before the state. */
  name?: string
  className?: string
}

/** One seat's live state: icon, Thai label and its countdown. */
export function SeatStatusPill({ view, name, className = '' }: StatusPillProps) {
  const style = STATUS_STYLE[view.state]
  const Icon = style.icon
  const countdown = view.remainingMs != null && COUNTDOWN_LABEL[view.state]
  return (
    <span
      className={`inline-flex min-h-8 max-w-full flex-wrap items-center gap-x-1.5 rounded-[16px] px-3 py-1 text-[13px] leading-5 font-semibold ${style.pill} ${className}`}
      title={MONITOR_STATES[view.state].hint}
    >
      <Icon className="size-4 shrink-0" aria-hidden="true" />
      {name && <span className="tabular whitespace-nowrap">{name} ·</span>}
      <span className="whitespace-nowrap">{view.label}</span>
      {countdown && (
        <span className="tabular font-medium whitespace-nowrap">
          · {countdown} {formatCountdown(view.remainingMs ?? 0)}
        </span>
      )}
      {view.endingSoon && view.state === 'OCCUPIED' && <span className="sr-only">{t('ใกล้หมดเวลา')}</span>}
    </span>
  )
}

/** Colour key for the monitor; doubles as the legend under seat grids. */
export function MonitorLegend({ className = '' }: { className?: string }) {
  return (
    <ul className={`flex flex-wrap gap-x-4 gap-y-2 text-sm text-ink-muted ${className}`}>
      {(Object.keys(MONITOR_STATES) as MonitorState[]).map((state) => (
        <li key={state} className="inline-flex items-center gap-2">
          <span className={`size-3 rounded-full ${STATUS_STYLE[state].dot}`} aria-hidden="true" />
          {MONITOR_STATES[state].label}
        </li>
      ))}
    </ul>
  )
}

/** Free-seating monitor: "42/100 ที่นั่ง" with a stacked bar instead of a seat grid. */
export function CapacityMeter({ summary, title, className = '' }: { summary: CapacitySummary; title?: string; className?: string }) {
  const parts: MonitorState[] = ['OCCUPIED', 'ON_BREAK', 'WARNING', 'RESERVED']
  const pct = (n: number) => (summary.capacity ? (n / summary.capacity) * 100 : 0)
  return (
    <div className={`space-y-2 ${className}`}>
      <div className="flex items-baseline justify-between gap-3">
        {title && <span className="font-semibold">{title}</span>}
        <span className="ml-auto tabular text-h3 font-semibold" aria-label={t`ใช้งาน ${summary.inUse} จาก ${summary.capacity} ที่นั่ง`}>
          {summary.inUse}
          <span className="text-base font-medium text-ink-muted">{t('/{0} ที่นั่ง', summary.capacity)}</span>
        </span>
      </div>
      <div
        className="flex h-3 overflow-hidden rounded-pill bg-status-available-soft"
        role="meter"
        aria-valuemin={0}
        aria-valuemax={summary.capacity}
        aria-valuenow={summary.inUse}
        aria-valuetext={summary.label}
      >
        {parts.map((state) =>
          summary.counts[state] ? (
            <span key={state} className={STATUS_STYLE[state].bar} style={{ width: `${pct(summary.counts[state])}%` }} />
          ) : null,
        )}
      </div>
      <p className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-ink-muted tabular">
        <span>{t('ว่าง {0}', summary.available)}</span>
        <span>{t('ใช้งาน {0}', summary.counts.OCCUPIED)}</span>
        <span>{t('พัก {0}', summary.counts.ON_BREAK)}</span>
        <span>{t('รอเช็กอิน {0}', summary.counts.RESERVED)}</span>
        {summary.counts.WARNING > 0 && <span className="font-semibold text-status-warning-ink">{t('ไม่อยู่ที่นั่ง {0}', summary.counts.WARNING)}</span>}
      </p>
    </div>
  )
}
