import { LocateFixed, MapPin, Moon, Navigation } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useGoogleMaps } from '../hooks/useGoogleMaps.js'
import { crowdGlyphMarkup } from '../utils/crowdGlyph.js'
import { crowdLevel } from '../utils/density.js'
import { formatDistance } from '../utils/distance.js'
import { nextOpenLabel } from '../utils/time.js'
import CrowdBadge, { CrowdGlyph, CrowdLegend, CrowdMeter } from './CrowdBadge.jsx'
import { Skeleton } from './ui.jsx'

const MAP_ID = import.meta.env.VITE_GOOGLE_MAPS_MAP_ID || 'DEMO_MAP_ID'
const FALLBACK_MESSAGES = {
  denied: 'ไม่ได้รับอนุญาตให้ใช้ตำแหน่ง',
  error: 'ระบุตำแหน่งไม่สำเร็จ',
  unavailable: 'เบราว์เซอร์นี้ไม่รองรับตำแหน่ง',
}

const pinLabel = (b, closed) => {
  if (closed) return `${b.name}: ปิดอยู่`
  const { label, pct } = crowdLevel(b.density)
  return `${b.name}: ${label} ${pct}%`
}

/** Neutral stand-in for the crowd glyph while spaces are closed: no colour, no %. */
const CLOSED_DOT = '<span style="display:block;width:14px;height:14px;border-radius:999px;background:#A8A29E"></span>'

function ClosedBadge() {
  return (
    <span className="inline-flex h-7 shrink-0 items-center gap-1.5 rounded-pill bg-surface-2 px-2.5 text-xs font-semibold text-ink-muted">
      <Moon className="size-3.5" aria-hidden="true" /> ปิดอยู่
    </span>
  )
}

/* ---------------- Google Maps ---------------- */

function pinMarkup(b, selected, closed) {
  const { level, label, pct } = crowdLevel(b.density)
  const ring = selected ? 'outline outline-[3px] outline-[#1C1917] scale-110' : ''
  return `
    <span class="grid size-11 place-items-center rounded-full bg-white shadow-pin ${ring}">${closed ? CLOSED_DOT : crowdGlyphMarkup(level, 26)}</span>
    <span class="mt-1 whitespace-nowrap rounded-full bg-white px-2.5 py-0.5 text-xs font-semibold text-[#1C1917] shadow-pin">
      ${b.name} · ${closed ? 'ปิดอยู่' : `${label} • ${pct}%`}
    </span>`
}

function GoogleCampusMap({ maps, buildings, selected, onSelect, onFail, closed }) {
  const boxRef = useRef(null)
  const mapRef = useRef(null)
  const markersRef = useRef(new globalThis.Map())
  const [ready, setReady] = useState(false)
  const onSelectRef = useRef(onSelect)
  useEffect(() => {
    onSelectRef.current = onSelect
  })

  useEffect(() => {
    let alive = true
    ;(async () => {
      try {
        const { Map: GMap } = await maps.importLibrary('maps')
        await maps.importLibrary('marker')
        if (!alive || !boxRef.current) return
        const center = buildings.reduce(
          (acc, b) => ({ lat: acc.lat + b.lat / buildings.length, lng: acc.lng + b.lng / buildings.length }),
          { lat: 0, lng: 0 },
        )
        mapRef.current = new GMap(boxRef.current, {
          center, zoom: 17, mapId: MAP_ID, gestureHandling: 'cooperative',
          streetViewControl: false, mapTypeControl: false, fullscreenControl: false, clickableIcons: false,
        })
        setReady(true)
      } catch {
        onFail()
      }
    })()
    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [maps])

  useEffect(() => {
    const map = mapRef.current
    if (!ready || !map || !maps.marker) return
    const markers = markersRef.current
    for (const b of buildings) {
      let marker = markers.get(b.name)
      if (!marker) {
        const el = document.createElement('button')
        el.type = 'button'
        el.className = 'flex flex-col items-center bg-transparent p-0 cursor-pointer'
        el.addEventListener('click', () => onSelectRef.current(b.name))
        marker = new maps.marker.AdvancedMarkerElement({ map, position: b, content: el, title: b.name })
        markers.set(b.name, marker)
      }
      const el = marker.content
      el.innerHTML = pinMarkup(b, selected === b.name, closed)
      el.setAttribute('aria-label', pinLabel(b, closed))
      el.setAttribute('aria-pressed', String(selected === b.name))
      marker.zIndex = selected === b.name ? 10 : 1
    }
    if (selected) {
      const b = buildings.find((x) => x.name === selected)
      if (b) map.panTo(b)
    }
  })

  useEffect(
    () => () => {
      for (const m of markersRef.current.values()) m.map = null
    },
    [],
  )

  return <div ref={boxRef} className="size-full" aria-label="แผนที่วิทยาเขตบางมด" role="region" />
}

/* ---------------- SVG schematic fallback ---------------- */

function project(buildings) {
  const lats = buildings.map((b) => b.lat)
  const lngs = buildings.map((b) => b.lng)
  const [minLat, maxLat, minLng, maxLng] = [Math.min(...lats), Math.max(...lats), Math.min(...lngs), Math.max(...lngs)]
  const pad = 0.2
  const scale = (v, lo, hi) => (hi - lo ? (v - lo) / (hi - lo) : 0.5)
  return buildings.map((b) => ({
    ...b,
    x: pad + scale(b.lng, minLng, maxLng) * (1 - 2 * pad),
    y: 0.18 + (1 - scale(b.lat, minLat, maxLat)) * 0.56,
  }))
}

function SchematicCampusMap({ buildings, selected, onSelect, closed }) {
  const placed = useMemo(() => project(buildings), [buildings])
  return (
    <div className="relative size-full overflow-hidden bg-[#EEF0EA] text-ink dark:bg-[#1F2320]">
      <svg className="absolute inset-0 size-full" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <pattern id="grid" width="6" height="6" patternUnits="userSpaceOnUse">
            <path d="M6 0H0V6" fill="none" stroke="currentColor" strokeOpacity="0.06" strokeWidth="0.3" />
          </pattern>
        </defs>
        <rect width="100" height="100" fill="url(#grid)" />
        <path d="M-2 64 C 28 58, 56 72, 102 55" fill="none" stroke="#FFFFFF" strokeOpacity="0.9" strokeWidth="12" vectorEffect="non-scaling-stroke" className="dark:stroke-[#34302C]" />
        <path d="M44 -2 C 47 30, 40 60, 49 102" fill="none" stroke="#FFFFFF" strokeOpacity="0.9" strokeWidth="9" vectorEffect="non-scaling-stroke" className="dark:stroke-[#34302C]" />
        <ellipse cx="80" cy="82" rx="13" ry="9" fill="#22C55E" fillOpacity="0.16" />
        <ellipse cx="14" cy="20" rx="9" ry="7" fill="#22C55E" fillOpacity="0.12" />
        <path d="M70 6 Q 86 12 96 4" fill="none" stroke="#38BDF8" strokeOpacity="0.35" strokeWidth="4" vectorEffect="non-scaling-stroke" />
      </svg>

      {placed.map((b) => {
        const { level, label, pct } = crowdLevel(b.density)
        const isSel = selected === b.name
        return (
          <button
            key={b.name}
            type="button"
            onClick={() => onSelect(b.name)}
            aria-pressed={isSel}
            aria-label={pinLabel(b, closed)}
            style={{ left: `${b.x * 100}%`, top: `${b.y * 100}%` }}
            className={`group absolute size-11 -translate-x-1/2 -translate-y-1/2 rounded-full ${isSel ? 'z-10' : 'z-0'}`}
          >
            <span
              className={`grid size-11 place-items-center rounded-full bg-white shadow-pin transition-transform dark:bg-surface ${
                isSel ? 'scale-110 outline-[3px] outline-ink outline' : 'group-hover:scale-105'
              }`}
            >
              {closed ? <span className="size-3.5 rounded-full bg-ink-subtle" /> : <CrowdGlyph level={level} size={26} />}
            </span>
            <span
              className={`absolute top-full mt-1.5 whitespace-nowrap rounded-pill bg-surface px-2.5 py-0.5 text-xs font-semibold text-ink shadow-pin ${
                b.x < 0.35 ? 'left-0' : b.x > 0.65 ? 'right-0' : 'left-1/2 -translate-x-1/2'
              } ${isSel ? 'block' : 'hidden md:block'}`}
            >
              {b.name} · {closed ? 'ปิดอยู่' : `${label} • ${pct}%`}
            </span>
          </button>
        )
      })}

      <p className="absolute left-3 top-3 rounded-pill bg-surface/95 px-3 py-1 text-xs font-medium text-ink-muted shadow-xs">
        แผนผังจำลอง · ไม่ใช่มาตราส่วนจริง
      </p>
    </div>
  )
}

/* ---------------- Location strip ---------------- */

function NearestNote({ geo, nearest, buildingNames, manualBuilding, onManualBuilding, onSelect }) {
  if (geo.status === 'locating') {
    return (
      <p className="flex items-center gap-2 text-sm text-ink-muted">
        <LocateFixed className="size-4" aria-hidden="true" /> กำลังหาตำแหน่งของคุณ…
      </p>
    )
  }
  return (
    <div className="space-y-3 text-sm">
      {geo.status !== 'ok' && <p className="text-ink-muted">{FALLBACK_MESSAGES[geo.status]} · เลือกอาคารที่คุณอยู่เพื่อเรียงตามระยะทาง</p>}
      {geo.status !== 'ok' && (
        <div className="flex flex-wrap items-center gap-2">
          <label className="sr-only" htmlFor="manual-building">อาคารที่คุณอยู่</label>
          <select
            id="manual-building"
            value={manualBuilding}
            onChange={(e) => onManualBuilding(e.target.value)}
            className="min-h-tap w-full min-w-0 flex-1 basis-48 truncate rounded-control border border-border-strong bg-surface px-3 text-ink"
          >
            <option value="">เลือกอาคารที่คุณอยู่</option>
            {buildingNames.map((n) => (
              <option key={n} value={n}>{n}</option>
            ))}
          </select>
          {geo.status !== 'unavailable' && (
            <button
              type="button"
              onClick={geo.retry}
              className="inline-flex min-h-tap items-center gap-1.5 rounded-control px-3 font-semibold text-primary-ink hover:bg-primary-soft"
            >
              <Navigation className="size-4" aria-hidden="true" /> ใช้ตำแหน่งปัจจุบัน
            </button>
          )}
        </div>
      )}
      {nearest && (
        <button
          type="button"
          onClick={() => onSelect(nearest.name)}
          className="flex w-full items-center gap-3 rounded-control bg-primary-soft p-3 text-left text-primary-soft-ink transition-colors hover:brightness-[0.98]"
        >
          <MapPin className="size-5 shrink-0" aria-hidden="true" />
          <span className="min-w-0">
            <span className="block text-xs font-medium">ใกล้คุณและยังมีที่ว่าง</span>
            <span className="block truncate font-semibold">
              {nearest.name}
              {nearest.distance > 0 && <span className="font-normal"> · {formatDistance(nearest.distance)}</span>}
            </span>
          </span>
        </button>
      )}
    </div>
  )
}

/**
 * Campus density map + building list, synced both ways.
 * Google Maps when VITE_GOOGLE_MAPS_API_KEY is set and loads; otherwise an SVG schematic with the same pins.
 */
export default function CampusMapHero({ buildings, loading, geo, nearest, manualBuilding, onManualBuilding, updatedAt, closed = false }) {
  const [selected, setSelected] = useState(null)
  const [googleFailed, setGoogleFailed] = useState(false)
  const gmaps = useGoogleMaps()
  const rowRefs = useRef(new globalThis.Map())
  const useGoogle = gmaps.status === 'ready' && !googleFailed

  const select = (name) => setSelected((cur) => (cur === name ? null : name))
  const selectOnly = (name) => setSelected(name)

  useEffect(() => {
    if (selected) rowRefs.current.get(selected)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }, [selected])

  const time = updatedAt
    ? new Date(updatedAt).toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Bangkok' })
    : null
  const totals = buildings.reduce((acc, b) => ({ free: acc.free + Math.max(0, b.capacity - b.activeCount), cap: acc.cap + b.capacity }), { free: 0, cap: 0 })

  return (
    <section aria-labelledby="map-title" className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
        <div className="min-w-0">
          <p className="mb-2 inline-flex items-center gap-2 text-sm font-medium text-ink-muted">
            <span className="relative flex size-2.5" aria-hidden="true">
              <span className={`size-2.5 rounded-full ${closed ? 'bg-ink-subtle' : 'bg-crowd-low'}`} />
            </span>
            {closed ? 'นอกเวลาให้บริการ 08:00–20:00 น.' : `สดจากระบบจอง · อัปเดตทุก 20 วินาที${time ? ` · ล่าสุด ${time} น.` : ''}`}
          </p>
          <h1 id="map-title" className="text-[30px] leading-10 font-bold tracking-[-0.01em] md:text-display">
            {closed ? `ตอนนี้ปิดอยู่ · ${nextOpenLabel()}` : 'ตอนนี้ที่ไหนยังว่าง?'}
          </h1>
          {closed ? (
            <p className="mt-1 text-ink-muted">
              จองรอบถัดไปไว้ล่วงหน้าได้เลย{' '}
              <Link to="/book" className="font-semibold text-primary-ink underline-offset-4 hover:underline">ไปหน้าจองที่นั่ง</Link>
            </p>
          ) : totals.cap > 0 && (
            <p className="mt-1 text-ink-muted">
              ว่างอยู่ <strong className="tabular font-semibold text-ink">{totals.free}</strong> จาก{' '}
              <span className="tabular">{totals.cap}</span> ที่ ใน {buildings.length} อาคาร
            </p>
          )}
        </div>
        {!closed && <CrowdLegend />}
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 md:gap-6 xl:grid-cols-12">
        <div className="card aspect-[4/3] overflow-hidden md:aspect-[16/10] xl:col-span-8 xl:aspect-auto xl:min-h-[520px]">
          {buildings.length === 0 ? (
            <div className="grid size-full place-items-center bg-surface-2 text-sm text-ink-muted">
              {loading ? 'กำลังโหลดแผนที่…' : 'ยังไม่มีข้อมูลพื้นที่'}
            </div>
          ) : useGoogle ? (
            <GoogleCampusMap maps={gmaps.maps} buildings={buildings} selected={selected} onSelect={select} onFail={() => setGoogleFailed(true)} closed={closed} />
          ) : (
            <SchematicCampusMap buildings={buildings} selected={selected} onSelect={select} closed={closed} />
          )}
        </div>

        <div className="card flex min-h-0 flex-col xl:col-span-4">
          <div className="space-y-3 border-b border-border p-5">
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="text-h3 font-semibold">อาคารทั้งหมด</h2>
              <span className="text-sm text-ink-subtle">{origin(geo, manualBuilding) ? 'เรียงตามระยะทาง' : 'เรียงตามที่ว่าง'}</span>
            </div>
            {!closed && <NearestNote
              geo={geo}
              nearest={nearest}
              buildingNames={buildings.map((b) => b.name)}
              manualBuilding={manualBuilding}
              onManualBuilding={onManualBuilding}
              onSelect={selectOnly}
            />}
          </div>
          <ul className="flex-1 overflow-y-auto p-2 xl:max-h-[392px]" aria-label="รายการอาคารและความหนาแน่น">
            {loading && buildings.length === 0 &&
              [0, 1, 2, 3].map((i) => (
                <li key={i} className="p-3"><Skeleton className="h-12" /></li>
              ))}
            {buildings.map((b) => {
              const isSel = selected === b.name
              return (
                <li key={b.name} ref={(el) => (el ? rowRefs.current.set(b.name, el) : rowRefs.current.delete(b.name))}>
                  <button
                    type="button"
                    onClick={() => select(b.name)}
                    aria-pressed={isSel}
                    className={`flex min-h-tap w-full flex-col gap-2 rounded-control px-3 py-3 text-left transition-colors ${
                      isSel ? 'bg-primary-soft ring-1 ring-primary/40 ring-inset' : 'hover:bg-surface-2'
                    }`}
                  >
                    <span className="flex w-full items-center gap-3">
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-semibold">{b.name}</span>
                        <span className="block text-sm text-ink-muted tabular">
                          {b.spaces.length} พื้นที่ · {closed ? `${b.capacity} ที่นั่ง` : `${b.activeCount}/${b.capacity} คน`}
                          {b.distance != null && b.distance > 0 && ` · ${formatDistance(b.distance)}`}
                        </span>
                      </span>
                      {closed ? <ClosedBadge /> : <CrowdBadge density={b.density} />}
                    </span>
                    {!closed && <CrowdMeter density={b.density} className="w-full" />}
                  </button>
                </li>
              )
            })}
          </ul>
          {selected && (
            <div className="border-t border-border p-3">
              <Link
                to={`/book?q=${encodeURIComponent(selected)}`}
                className="flex min-h-tap items-center justify-center rounded-control text-[15px] font-semibold text-primary-ink no-underline hover:bg-primary-soft"
              >
                ดูพื้นที่ใน {selected} →
              </Link>
            </div>
          )}
        </div>
      </div>
      {gmaps.status === 'error' && <p className="text-sm text-ink-muted">โหลด Google Maps ไม่สำเร็จ จึงแสดงแผนผังจำลองแทน</p>}
    </section>
  )
}

function origin(geo, manualBuilding) {
  return geo.status === 'ok' || Boolean(manualBuilding)
}
