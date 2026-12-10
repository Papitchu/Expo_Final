import { ArrowRight } from 'lucide-react'
import { Link } from 'react-router-dom'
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
            return (
              <li key={s.id} className="flex items-center gap-4 p-3 md:p-4">
                <VenueThumb space={s} showTag={false} className="h-16 w-20 shrink-0 rounded-control md:h-[72px] md:w-28" />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{s.name}</p>
                  <p className="truncate text-sm text-ink-muted">
                    {categoryLabel(s.category)} · {s.building} {s.floor}
                  </p>
                  {!shut && (
                    <div className="mt-1.5 flex flex-wrap items-center gap-2 md:hidden">
                      <CrowdBadge density={s.density} />
                    </div>
                  )}
                </div>
                <div className="hidden shrink-0 text-right md:block">
                  {shut ? (
                    <p className="text-sm text-ink-muted tabular">{s.capacity} ที่นั่ง</p>
                  ) : (
                    <>
                      <CrowdBadge density={s.density} />
                      <p className="mt-1 text-sm text-ink-muted tabular">ว่าง {free} ที่</p>
                    </>
                  )}
                </div>
                <Link to={`/book?space=${encodeURIComponent(s.id)}`} aria-label={`จอง ${s.name}`} className={buttonClass(i === 0 ? 'primary' : 'secondary', 'shrink-0 px-5')}>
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
