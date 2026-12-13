// Continuous start/end time selection on a 24-hour radial clock, with quick duration chips and a
// live summary. Replaces fixed hourly slots. Times are minutes since midnight (0–1440); 1440 is
// "24:00". Fully keyboard operable: each handle is a slider (arrows ±step, PageUp/PageDown ±1 h,
// Home/End to the limits). Pointer: drag a handle, or tap the dial to move the nearer one.
import { Clock } from 'lucide-react'
import { useId, useRef, useState } from 'react'
import type { KeyboardEvent, PointerEvent } from 'react'
import { formatDuration, formatMinutes } from '../utils/timeRange.ts'
import type { TimeRange } from '../utils/timeRange.ts'
import { t } from '../i18n/index.js'

export type { TimeRange }

export interface InteractiveTimePickerProps {
  value: TimeRange
  onChange: (next: TimeRange) => void
  /** Earliest selectable minute (e.g. opening time 480 = 08:00). Default 0. */
  min?: number
  /** Latest selectable minute (e.g. closing time 1200 = 20:00). Default 1440. */
  max?: number
  /** Snap size in minutes. Default 15. */
  step?: number
  /** Already-booked ranges to show on the dial; overlapping them marks the choice invalid. */
  busy?: ReadonlyArray<TimeRange>
  label?: string
  className?: string
}

type Handle = 'start' | 'end'

const DAY = 1440
const SIZE = 300
const C = SIZE / 2
const R = 116
const TRACK = 24

const angleOf = (m: number) => (m / DAY) * 2 * Math.PI - Math.PI / 2
const point = (m: number, r = R) => ({ x: C + r * Math.cos(angleOf(m)), y: C + r * Math.sin(angleOf(m)) })

function arcPath(from: number, to: number, r = R): string {
  if (to - from >= DAY) to = from + DAY - 0.01 // a full circle needs two arcs; one almost-full arc is visually identical
  const a = point(from, r)
  const b = point(to, r)
  const large = to - from > DAY / 2 ? 1 : 0
  return `M ${a.x.toFixed(2)} ${a.y.toFixed(2)} A ${r} ${r} 0 ${large} 1 ${b.x.toFixed(2)} ${b.y.toFixed(2)}`
}

const overlaps = (a: TimeRange, b: TimeRange) => a.start < b.end && b.start < a.end

export default function InteractiveTimePicker({
  value,
  onChange,
  min = 0,
  max = DAY,
  step = 15,
  busy = [],
  label = t('เลือกช่วงเวลา'),
  className = '',
}: InteractiveTimePickerProps) {
  const id = useId()
  const svgRef = useRef<SVGSVGElement>(null)
  const [dragging, setDragging] = useState<Handle | null>(null)

  const snap = (m: number) => Math.round(m / step) * step
  const clampRange = (next: TimeRange, moved: Handle): TimeRange => {
    let start = Math.min(Math.max(snap(next.start), min), max - step)
    let end = Math.min(Math.max(snap(next.end), min + step), max)
    if (end - start < step) {
      if (moved === 'start') start = end - step
      else end = start + step
    }
    return { start, end }
  }
  const set = (next: TimeRange, moved: Handle) => {
    const r = clampRange(next, moved)
    if (r.start !== value.start || r.end !== value.end) onChange(r)
  }

  /** Pointer → minutes, unwrapped to the turn nearest `near` so dragging past midnight never jumps. */
  const minutesAt = (e: PointerEvent, near: number): number => {
    const svg = svgRef.current
    if (!svg) return near
    const box = svg.getBoundingClientRect()
    const x = ((e.clientX - box.left) / box.width) * SIZE - C
    const y = ((e.clientY - box.top) / box.height) * SIZE - C
    let deg = (Math.atan2(y, x) * 180) / Math.PI + 90
    if (deg < 0) deg += 360
    const m = (deg / 360) * DAY
    return [m - DAY, m, m + DAY].reduce((best, c) => (Math.abs(c - near) < Math.abs(best - near) ? c : best))
  }

  const moveHandle = (handle: Handle, m: number) =>
    set(handle === 'start' ? { start: m, end: value.end } : { start: value.start, end: m }, handle)

  const onPointerDown = (e: PointerEvent<SVGSVGElement>) => {
    const target = (e.target as Element).closest('[data-handle]')
    let handle = target?.getAttribute('data-handle') as Handle | null
    if (!handle) {
      const startM = minutesAt(e, value.start)
      const endM = minutesAt(e, value.end)
      handle = Math.abs(startM - value.start) <= Math.abs(endM - value.end) ? 'start' : 'end'
      moveHandle(handle, handle === 'start' ? startM : endM)
    }
    setDragging(handle)
    svgRef.current?.setPointerCapture(e.pointerId)
    ;(svgRef.current?.querySelector(`[data-handle="${handle}"]`) as SVGElement | null)?.focus()
    e.preventDefault()
  }
  const onPointerMove = (e: PointerEvent<SVGSVGElement>) => {
    if (!dragging) return
    moveHandle(dragging, minutesAt(e, dragging === 'start' ? value.start : value.end))
  }
  const endDrag = (e: PointerEvent<SVGSVGElement>) => {
    if (dragging && svgRef.current?.hasPointerCapture(e.pointerId)) svgRef.current.releasePointerCapture(e.pointerId)
    setDragging(null)
  }

  const onKey = (handle: Handle) => (e: KeyboardEvent) => {
    const current = handle === 'start' ? value.start : value.end
    const delta: Record<string, number> = {
      ArrowRight: step, ArrowUp: step, ArrowLeft: -step, ArrowDown: -step, PageUp: 60, PageDown: -60,
    }
    let next: number | null = null
    if (e.key in delta) next = current + delta[e.key]
    else if (e.key === 'Home') next = handle === 'start' ? min : value.start + step
    else if (e.key === 'End') next = handle === 'start' ? value.end - step : max
    if (next == null) return
    e.preventDefault()
    moveHandle(handle, next)
  }

  const duration = value.end - value.start
  const clash = busy.find((b) => overlaps(b, value))
  const presets: Array<{ label: string; range: TimeRange }> = [
    ...[1, 2, 3].map((h) => ({ label: t`+${h} ชม.`, range: { start: value.start, end: value.start + h * 60 } })),
    { label: t('ทั้งวัน'), range: { start: min, end: max } },
  ]
  const hourMarks = Array.from({ length: 24 }, (_, h) => h * 60)

  const handleProps = (handle: Handle) => {
    const m = handle === 'start' ? value.start : value.end
    const p = point(m)
    return {
      'data-handle': handle,
      role: 'slider',
      tabIndex: 0,
      'aria-label': handle === 'start' ? t('เวลาเริ่ม') : t('เวลาสิ้นสุด'),
      'aria-valuemin': handle === 'start' ? min : value.start + step,
      'aria-valuemax': handle === 'start' ? value.end - step : max,
      'aria-valuenow': m,
      'aria-valuetext': formatMinutes(m),
      'aria-describedby': `${id}-summary`,
      onKeyDown: onKey(handle),
      transform: `translate(${p.x} ${p.y})`,
      className: 'cursor-grab outline-none focus-visible:[&>circle:first-child]:stroke-ring active:cursor-grabbing',
    }
  }

  return (
    // Container query: the dial sits beside the controls only when the picker itself is wide (not in a drawer).
    <fieldset className={`@container space-y-4 ${className}`}>
      <legend className="mb-2 flex items-center gap-2 font-semibold">
        <Clock className="size-[18px] text-ink-muted" aria-hidden="true" /> {label}
      </legend>

      <div className="flex flex-col items-center gap-5 @xl:flex-row @xl:items-start @xl:gap-8">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${SIZE} ${SIZE}`}
          className="w-full max-w-[300px] shrink-0 touch-none select-none"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
        >
          {/* Whole day (closed time) and the selectable window. */}
          <circle cx={C} cy={C} r={R} fill="none" strokeWidth={TRACK} className="stroke-surface-2" />
          {(min > 0 || max < DAY) && (
            <path d={arcPath(min, max)} fill="none" strokeWidth={TRACK} className="stroke-border-strong" />
          )}
          {busy.map((b) => (
            <path key={`${b.start}-${b.end}`} d={arcPath(b.start, b.end)} fill="none" strokeWidth={TRACK - 10} className="stroke-status-occupied opacity-60" />
          ))}
          <path d={arcPath(value.start, value.end)} fill="none" strokeWidth={TRACK} strokeLinecap="round" className={clash ? 'stroke-danger' : 'stroke-primary'} />

          {hourMarks.map((m) => {
            const major = m % 180 === 0
            const a = point(m, R - TRACK / 2 - 6)
            const b = point(m, R - TRACK / 2 - (major ? 14 : 10))
            const tp = point(m, R - TRACK / 2 - 28)
            return (
              <g key={m} className={m < min || m > max ? 'opacity-40' : ''}>
                <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} strokeWidth={major ? 2 : 1} className="stroke-ink-subtle" />
                {major && (
                  <text x={tp.x} y={tp.y} textAnchor="middle" dominantBaseline="central" className="fill-ink-muted text-[13px] font-medium tabular">
                    {String(m / 60).padStart(2, '0')}
                  </text>
                )}
              </g>
            )
          })}

          <text x={C} y={C - 10} textAnchor="middle" className="fill-ink-muted text-[12px]">{t('รวม')}</text>
          <text x={C} y={C + 12} textAnchor="middle" className="fill-ink text-[16px] font-semibold tabular">{formatDuration(duration)}</text>

          {(['start', 'end'] as const).map((h) => (
            <g key={h} {...handleProps(h)}>
              {/* 44px hit area, visible 28px knob; the focus ring is the outer circle's stroke. */}
              <circle r={22} className="fill-transparent stroke-transparent" strokeWidth={3} />
              <circle r={14} strokeWidth={3} className={`fill-surface ${h === 'start' ? 'stroke-primary' : 'stroke-ink'}`} />
              <text textAnchor="middle" dominantBaseline="central" className="pointer-events-none fill-ink text-[11px] font-bold">
                {h === 'start' ? 'S' : 'E'}
              </text>
            </g>
          ))}
        </svg>

        <div className="w-full min-w-0 space-y-4">
          <div role="group" aria-label={t("ระยะเวลาด่วน")} className="flex flex-wrap gap-2">
            {presets.map((p) => {
              const fits = p.range.end <= max && p.range.start >= min && p.range.end - p.range.start >= step
              const active = p.range.start === value.start && p.range.end === value.end
              return (
                <button
                  key={p.label}
                  type="button"
                  disabled={!fits}
                  aria-pressed={active}
                  onClick={() => set(p.range, 'end')}
                  className={`min-h-tap rounded-pill border px-4 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${
                    active ? 'border-primary bg-primary text-on-primary' : 'border-border-strong bg-surface text-ink hover:bg-surface-2'
                  }`}
                >
                  {p.label}
                </button>
              )
            })}
          </div>

          <div
            id={`${id}-summary`}
            aria-live="polite"
            className={`grid grid-cols-3 divide-x rounded-control border text-center ${clash ? 'divide-danger/30 border-danger bg-danger-soft' : 'divide-border border-border bg-surface-2'}`}
          >
            {[
              [t('เริ่ม'), formatMinutes(value.start)],
              [t('สิ้นสุด'), formatMinutes(value.end)],
              [t('รวม'), formatDuration(duration)],
            ].map(([k, v]) => (
              <div key={k} className="px-2 py-3">
                <p className="text-xs text-ink-muted">{k}</p>
                <p className="tabular text-base font-semibold sm:text-lg">{v}</p>
              </div>
            ))}
          </div>
          {clash ? (
            <p role="alert" className="text-sm font-medium text-danger">
              {t('ทับกับช่วงที่ถูกจองแล้ว {0}–{1} · เลื่อนเวลาเริ่มหรือสิ้นสุด', formatMinutes(clash.start), formatMinutes(clash.end))}
            </p>
          ) : (
            <p className="text-sm text-ink-muted">
              {t('เปิดให้จอง {0}–{1} · ลากหมุด S/E บนหน้าปัด หรือใช้ปุ่มลูกศรทีละ {2} นาที', formatMinutes(min), formatMinutes(max), step)}
            </p>
          )}
        </div>
      </div>
    </fieldset>
  )
}
