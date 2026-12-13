import { useEffect, useMemo, useRef, useState } from 'react'
import { gridStep, planFrame } from '../utils/geo.js'
import { t } from '../i18n/index.js'

/** Live pixel size of an element. */
function useBoxSize(ref) {
  const [size, setSize] = useState({ width: 0, height: 0 })
  useEffect(() => {
    const el = ref.current
    if (!el) return undefined
    const ro = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect
      setSize((cur) => (cur.width === width && cur.height === height ? cur : { width, height }))
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [ref])
  return size
}

/**
 * True-to-scale campus plan used when Google Maps is off. Pins are placed by geo.js
 * (same projection on the student map and the admin pin picker), never stretched to fit.
 * `children(frame)` renders the pins; `frame` is null until the box has been measured.
 */
export default function SchematicPlan({ points, frameOverride, children, label = t('แผนผังตามพิกัดจริง · ไม่มีรายละเอียดถนน'), className = '', boxProps = {} }) {
  const boxRef = useRef(null)
  const { width, height } = useBoxSize(boxRef)
  const computed = useMemo(() => (width && height ? planFrame(points, width, height) : null), [points, width, height])
  const frame = frameOverride ?? computed
  const grid = frame ? gridStep(frame) : null

  return (
    <div ref={boxRef} className={`relative size-full overflow-hidden bg-[#EEF0EA] text-ink dark:bg-[#1F2320] ${className}`} {...boxProps}>
      {grid && (
        <svg className="pointer-events-none absolute inset-0 size-full" aria-hidden="true">
          <defs>
            <pattern
              id="plan-grid"
              width={grid.px}
              height={grid.px}
              patternUnits="userSpaceOnUse"
              x={(frame.width / 2) % grid.px}
              y={(frame.height / 2) % grid.px}
            >
              <path d={`M${grid.px} 0H0V${grid.px}`} fill="none" stroke="currentColor" strokeOpacity="0.08" strokeWidth="1" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#plan-grid)" />
        </svg>
      )}
      {frame && children(frame)}
      <p className="pointer-events-none absolute left-3 top-3 rounded-pill bg-surface/95 px-3 py-1 text-xs font-medium text-ink-muted shadow-xs">
        {label}
      </p>
      {grid && (
        <div className="pointer-events-none absolute bottom-3 left-3 flex flex-col items-start gap-0.5 rounded bg-surface/90 px-2 py-1 text-[11px] font-medium text-ink-muted shadow-xs">
          <span className="block h-1 border-x border-b border-ink-muted" style={{ width: grid.px }} aria-hidden="true" />
          <span>{grid.metres >= 1000 ? t`${grid.metres / 1000} กม.` : t`${grid.metres} ม.`} {t('ต่อช่อง')}</span>
        </div>
      )}
    </div>
  )
}
