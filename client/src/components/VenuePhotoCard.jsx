import { Users } from 'lucide-react'
import { spaceFacilities } from '../utils/amenities.js'
import { formatDistance } from '../utils/distance.js'
import { categoryLabel } from '../utils/format.js'
import CrowdBadge, { CrowdMeter } from './CrowdBadge.jsx'
import { OpenStatusBadge } from './HoursBadge.jsx'
import { buttonClass } from './buttonClass.js'
import VenueThumb from './VenueThumb.jsx'
import { groupMinimum, needsGroup } from '../../../shared/spaceOptions.js'
import { seatingModeOf, usesWalkInZones } from '../i18n/shared.js'
import { CapacityMeter } from './SeatMonitorStatus.tsx'
import { capacityFromBookings } from '../utils/seatMonitor.ts'
import { t } from '../i18n/index.js'
import { buildingName, placeName } from '../i18n/names.js'

const MODE_TAG = { FREE_SEATING: 'Walk-in', HYBRID: 'Hybrid' }

/**
 * `live` is the building's opening status right now (shared/hours.js liveStatus).
 */
export default function VenuePhotoCard({ space, onChoose, live = null }) {
  const closed = live?.state === 'closed'
  const full = !closed && space.density >= 1
  const free = Math.max(0, space.capacity - space.activeCount)
  const facilities = spaceFacilities(space)
  const icons = facilities.slice(0, 4)
  const more = facilities.length - icons.length
  const mode = seatingModeOf(space)

  return (
    <article className="card flex h-full flex-col overflow-hidden transition-shadow hover:shadow-raised">
      <div className="relative">
        <VenueThumb space={space} className="aspect-[16/10] w-full" />
        <span className="absolute top-3 left-3">
          {closed ? (
            <OpenStatusBadge live={live} compact className="h-7 bg-surface/95 shadow-xs" />
          ) : (
            <CrowdBadge density={space.density} solid />
          )}
        </span>
        <span className="absolute top-3 right-3 rounded-pill bg-surface/95 px-2.5 py-0.5 text-xs font-semibold text-ink-muted shadow-xs">
          {categoryLabel(space.category)}
          {MODE_TAG[mode] && ` · ${MODE_TAG[mode]}`}
        </span>
      </div>

      <div className="flex flex-1 flex-col gap-3 p-5">
        <div className="min-w-0">
          <h3 className="text-h3 font-semibold">{placeName(space)}</h3>
          <p className="text-sm text-ink-muted">
            {buildingName(space)} · {t(space.floor)}
            {space.distance != null && space.distance > 0 && ` · ${formatDistance(space.distance)}`}
          </p>
        </div>

        {closed ? (
          <p className="flex items-center justify-between gap-3 text-sm">
            <span className="min-w-0 text-ink-muted">
              {`${live.label} · ${live.detail}${live.reason ? ` · ${live.reason}` : ''}`}
            </span>
            <span className="shrink-0 font-medium tabular">{t('{0} ที่นั่ง', space.capacity)}</span>
          </p>
        ) : usesWalkInZones(mode) ? (
          // Walk-in places: live booked / capacity, the same meter staff see on the monitor.
          <div className="space-y-1.5">
            {live?.state === 'closing_soon' && <p className="text-sm font-medium text-warning">{t('ใกล้ปิด · {0}', live.detail)}</p>}
            <CapacityMeter summary={capacityFromBookings(space.capacity, free)} title={t("ตอนนี้")} />
          </div>
        ) : (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-sm">
              <span className={live?.state === 'closing_soon' ? 'font-medium text-warning' : 'text-ink-muted'}>
                {live?.state === 'closing_soon' ? t`ใกล้ปิด · ${live.detail}` : t('ตอนนี้')}
              </span>
              <span className="font-medium tabular">
                {space.category === 'meeting' ? (space.activeCount ? t('มีการใช้งาน') : t('ว่าง')) : t`ว่าง ${free}/${space.capacity} ที่`}
              </span>
            </div>
            <CrowdMeter density={space.density} />
          </div>
        )}

        <ul className="flex flex-wrap gap-1.5" aria-label={t("สิ่งอำนวยความสะดวก")}>
          {icons.map(({ value, label, Icon }) => (
            <li key={value} className="inline-flex h-7 items-center gap-1.5 rounded-[6px] bg-surface-2 px-2 text-xs font-medium text-ink-muted">
              <Icon className="size-3.5" aria-hidden="true" />
              {label}
            </li>
          ))}
          {more > 0 && (
            <li className="inline-flex h-7 items-center rounded-[6px] bg-surface-2 px-2 text-xs font-medium text-ink-muted tabular" aria-label={t`และอีก ${more} รายการ`}>
              +{more}
            </li>
          )}
          {space.category === 'meeting' && (
            <li className="inline-flex h-7 items-center gap-1.5 rounded-[6px] bg-surface-2 px-2 text-xs font-medium text-ink-muted">
              <Users className="size-3.5" aria-hidden="true" />
              {t('{0} คน', needsGroup(space) ? `${groupMinimum(space)}–${space.capacity}` : `1–${space.capacity}`)}
            </li>
          )}
        </ul>

        <div className="mt-auto pt-1">
          <button
            type="button"
            onClick={() => onChoose(space)}
            className={buttonClass('primary', 'w-full')}
            aria-label={`${full ? t('ดูรอบอื่นของ') : t('จอง')} ${placeName(space)}`}
          >
            {full ? t('เต็มตอนนี้ · ดูรอบอื่น') : t('จองที่นี่')}
          </button>
        </div>
      </div>
    </article>
  )
}
