import { Armchair, QrCode, Users } from 'lucide-react'
import { useMemo, useState } from 'react'
import CampusMapHero from '../components/CampusMapHero.jsx'
import CrossLinkCard from '../components/CrossLinkCard.jsx'
import { ErrorState } from '../components/ui.jsx'
import VenuePreviewStrip from '../components/VenuePreviewStrip.jsx'
import { useGeolocation } from '../hooks/useGeolocation.js'
import { useNow } from '../hooks/useNow.js'
import { usePolling } from '../hooks/usePolling.js'
import { listSpaces } from '../services/spaces.js'
import { groupByBuilding } from '../utils/density.js'
import { haversine } from '../utils/distance.js'
import { isOpenAt } from '../utils/time.js'

const LIVE_REFRESH_MS = 20_000
const fetchLive = async () => ({ spaces: await listSpaces(), at: Date.now() })

const LINKS = [
  { to: '/book', icon: Armchair, title: 'ดูพื้นที่ทั้งหมดพร้อมรูป', description: 'ค้นหา กรองตามสิ่งอำนวยความสะดวก แล้วเลือกที่นั่งที่ใช่' },
  { to: '/my-bookings', icon: QrCode, title: 'การจองและ QR เช็กอิน', description: 'เช็กอินภายใน 15 นาที ใช้ Break Pass และดูคะแนนเครดิต' },
  { to: '/book?type=meeting', icon: Users, title: 'จองห้องประชุมกลุ่ม', description: '3 คนขึ้นไป ล็อกห้องแล้วชวนเพื่อนสแกน QR เข้าร่วม' },
]

export default function HomePage() {
  const { data, error, loading, refresh } = usePolling(fetchLive, LIVE_REFRESH_MS)
  const spaces = data?.spaces ?? null
  const open = isOpenAt(useNow(60_000))

  const geo = useGeolocation()
  const [manualBuilding, setManualBuilding] = useState('')

  const grouped = useMemo(() => groupByBuilding(spaces ?? []), [spaces])

  const origin = useMemo(() => {
    if (geo.status === 'ok') return geo.coords
    const ref = manualBuilding && grouped.find((b) => b.name === manualBuilding)
    return ref ? { lat: ref.lat, lng: ref.lng } : null
  }, [geo.status, geo.coords, manualBuilding, grouped])

  const buildings = useMemo(() => {
    const rows = grouped.map((b) => ({ ...b, distance: origin ? haversine(origin, b) : null }))
    return rows.sort((a, b) => (origin ? a.distance - b.distance : a.density - b.density))
  }, [grouped, origin])

  const nearest = open && origin ? buildings.find((b) => b.density < 1) : null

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
      />

      {spaces && <VenuePreviewStrip spaces={spaces} closed={!open} />}

      <nav aria-labelledby="next-title">
        <h2 id="next-title" className="sr-only">ไปยังหน้าอื่น</h2>
        <ul className="grid gap-4 md:grid-cols-3 md:gap-6">
          {LINKS.map((l) => (
            <li key={l.to}>
              <CrossLinkCard {...l} />
            </li>
          ))}
        </ul>
      </nav>
    </div>
  )
}
