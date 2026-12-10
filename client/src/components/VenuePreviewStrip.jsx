import { ArrowRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { spaceFacilities } from '../utils/amenities.js'
import { categoryLabel } from '../utils/format.js'
import CrowdBadge from './CrowdBadge.jsx'
import { buttonClass } from './buttonClass.js'
import { EmptyState, SectionTitle } from './ui.jsx'
import VenueThumb from './VenueThumb.jsx'
import { Armchair } from 'lucide-react'

/**
 * The 3–4 venues with the most room right now, open buildings first. `closed` = every building
 * is closed (the strip then offers the next round); `isClosed(space)` = that space's building is.
 */
export default function VenuePreviewStrip({ spaces, closed = false, isClosed = () => closed }) {
  const top = [...spaces]
    .filter((s) => closed || (!isClosed(s) && s.density < 1))
    .sort((a, b) => a.density - b.density || b.capacity - b.activeCount - (a.capacity - a.activeCount))
    .slice(0, 4)

  return (
    <section aria-labelledby="preview-title">
      <SectionTitle
        id="preview-title"
        action={
          <Link to="/book" className="inline-flex min-h-tap items-center gap-1 font-semibold text-primary-ink no-underline hover:underline underline-offset-4">
            ดูพื้นที่ทั้งหมด <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        }
      >
        {closed ? 'จองล่วงหน้าสำหรับรอบถัดไป' : 'ว่างที่สุดตอนนี้'}
      </SectionTitle>

      {top.length === 0 ? (
        <div className="card">
          <EmptyState icon={Armchair} title="ตอนนี้ทุกพื้นที่เต็ม">ลองเลือกรอบถัดไปในหน้าจองที่นั่ง</EmptyState>
        </div>
      ) : (
        <ul className="card divide-y divide-border">
          {top.map((s, i) => {
            const free = Math.max(0, s.capacity - s.activeCount)
            const shut = isClosed(s)
            const tags = spaceFacilities(s).slice(0, 3)
            return (
              <li key={s.id} className="flex items-center gap-3 p-3 sm:gap-4 md:p-4">
                <VenueThumb space={s} showTag={false} className="h-16 w-20 shrink-0 rounded-control md:h-[76px] md:w-28" />
                <div className="min-w-0 flex-1">
                  <p className="flex min-w-0 items-center gap-2">
                    <span className="truncate font-semibold text-ink">{s.name}</span>
                    {i === 0 && (
                      <span className="shrink-0 rounded-pill border border-primary/60 px-2 py-px text-xs font-semibold text-primary-ink">แนะนำ</span>
                    )}
                  </p>
                  <p className="truncate text-sm text-ink-muted">
                    {categoryLabel(s.category)} · {s.building} {s.floor}
                  </p>
                  <p className="mt-0.5 text-sm text-ink tabular">
                    {shut ? `${s.capacity} ที่นั่ง` : <>ว่าง <strong className="font-semibold">{free}</strong> จาก {s.capacity} ที่นั่ง</>}
                  </p>
                  {tags.length > 0 && (
                    <ul className="mt-2 hidden flex-wrap gap-1.5 sm:flex" aria-label="สิ่งอำนวยความสะดวก">
                      {tags.map(({ value, label, Icon }) => (
                        <li key={value} className="inline-flex h-6 items-center gap-1 rounded-pill border border-border px-2 text-xs text-ink-muted">
                          <Icon className="size-3.5" aria-hidden="true" />
                          {label}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
                {!shut && (
                  <div className="hidden shrink-0 md:block">
                    <CrowdBadge density={s.density} />
                  </div>
                )}
                <Link to={`/book?space=${encodeURIComponent(s.id)}`} aria-label={`จอง ${s.name}`} className={buttonClass('primary', 'shrink-0 px-5 font-bold')}>
                  จอง
                </Link>
              </li>
            )
          })}
        </ul>
      )}
      <p className="mt-2 text-xs text-ink-subtle">ภาพในรายการเป็นภาพประกอบ ยังไม่ใช่ภาพถ่ายจริงของพื้นที่</p>
    </section>
  )
}
