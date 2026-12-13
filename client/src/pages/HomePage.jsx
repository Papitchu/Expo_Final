import { Armchair, QrCode, Users } from 'lucide-react'
import { useMemo, useState } from 'react'
import CampusMapHero from '../components/CampusMapHero.jsx'
import CrossLinkCard from '../components/CrossLinkCard.jsx'
import { ErrorState } from '../components/ui.jsx'
import { useCredit } from '../context/bookings.js'
import VenuePreviewStrip from '../components/VenuePreviewStrip.jsx'
import { useGeolocation } from '../hooks/useGeolocation.js'
import { useNow } from '../hooks/useNow.js'
import { usePolling } from '../hooks/usePolling.js'
import { usePolicy } from '../services/features.js'
import { listSpaces } from '../services/spaces.js'
import { groupByBuilding } from '../utils/density.js'
import { haversine } from '../utils/distance.js'
import { liveStatus, nextOpening } from '../i18n/shared.js'
import { campusNextOpenLabel } from '../utils/time.js'
import { t } from '../i18n/index.js'

const LIVE_REFRESH_MS = 20_000
const fetchLive = async () => ({ spaces: await listSpaces(), at: Date.now() })

const LINKS = [
  { to: '/book', icon: Armchair, get title() { return t('ดูพื้นที่ทั้งหมดพร้อมรูป') }, get description() { return t('ค้นหา กรองตามสิ่งอำนวยความสะดวก แล้วเลือกที่นั่งที่ใช่') }, get cta() { return t('สำรวจพื้นที่ทั้งหมด') } },
  { to: '/my-bookings', icon: QrCode, get title() { return t('การจองและ QR เช็กอิน') }, get description() { return t('เช็กอินตามเวลา และใช้ Break Pass') }, get cta() { return t('ดูการจองและ QR') } },
  { to: '/book?type=meeting', icon: Users, get title() { return t('จองห้องประชุมกลุ่ม') }, get description() { return t('ล็อกห้องแล้วชวนเพื่อนสแกน QR เข้าร่วม (จำนวนขั้นต่ำตามที่แต่ละห้องกำหนด)') }, get cta() { return t('สร้างห้องประชุมกลุ่ม') } },
]

export default function HomePage() {
  const { data, error, loading, refresh } = usePolling(fetchLive, LIVE_REFRESH_MS)
  const spaces = data?.spaces ?? null
  const now = useNow(60_000)
  const { enabled: creditOn } = useCredit()
  const { checkinGraceMin } = usePolicy()
  const links = LINKS.map((l) => (l.to === '/my-bookings'
    ? { ...l, description: t`เช็กอินภายใน ${checkinGraceMin} นาที และใช้ Break Pass${creditOn ? t(' และดูคะแนนเครดิต') : ''}` }
    : l))

  const geo = useGeolocation()
  const [manualBuilding, setManualBuilding] = useState('')

  const grouped = useMemo(() => groupByBuilding(spaces ?? []), [spaces])

  const origin = useMemo(() => {
    if (geo.status === 'ok') return geo.coords
    const ref = manualBuilding && grouped.find((b) => b.name === manualBuilding)
    return ref ? { lat: ref.lat, lng: ref.lng } : null
  }, [geo.status, geo.coords, manualBuilding, grouped])

  // Each building follows its own opening hours; open buildings sort ahead of closed ones.
  const buildings = useMemo(() => {
    const rows = grouped.map((b) => ({ ...b, live: liveStatus(b.hours, now), distance: origin ? haversine(origin, b) : null }))
    const shut = (b) => (b.live.state === 'closed' ? 1 : 0)
    return rows.sort((a, b) => shut(a) - shut(b) || (origin ? a.distance - b.distance : a.density - b.density))
  }, [grouped, origin, now])

  const open = !spaces || buildings.some((b) => b.live.state !== 'closed')
  const openings = open ? [] : buildings.map((b) => nextOpening(b.hours, now))
  const nextOpen = open ? '' : campusNextOpenLabel(openings, now)
  const nextFrom = openings.filter(Boolean).sort((a, b) => `${a.date}${a.from}`.localeCompare(`${b.date}${b.from}`))[0]?.from ?? ''
  const nearest = origin ? buildings.find((b) => b.live.state !== 'closed' && b.density < 1) : null
  const spaceClosed = useMemo(() => {
    const byBuilding = new Map(buildings.map((b) => [b.name, b.live.state === 'closed']))
    return (space) => byBuilding.get(space.building) ?? false
  }, [buildings])

  return (
    <div className="mx-auto max-w-content space-y-12 px-4 py-6 md:px-6 md:py-10 xl:space-y-16 xl:px-8">
      {error && <ErrorState message={error.message} onRetry={refresh} />}

      <CampusMapHero
        buildings={buildings}
        loading={loading}
        geo={geo}
        nearest={nearest}
        manualBuilding={manualBuilding}
        onManualBuilding={setManualBuilding}
        updatedAt={data?.at ?? null}
        closed={!open}
        nextOpen={nextOpen}
        nextFrom={nextFrom}
      />

      {spaces && <VenuePreviewStrip spaces={spaces} closed={!open} isClosed={spaceClosed} />}

      <nav aria-labelledby="next-title">
        <h2 id="next-title" className="sr-only">{t('ไปยังหน้าอื่น')}</h2>
        <ul className="grid gap-4 md:grid-cols-3 md:gap-6">
          {links.map((l) => (
            <li key={l.to}>
              <CrossLinkCard {...l} />
            </li>
          ))}
        </ul>
      </nav>
    </div>
  )
}
