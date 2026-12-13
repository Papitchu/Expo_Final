import { ArrowRight, Clock, LocateFixed, MapPin, Moon, Navigation, X } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useGoogleMaps, watchMapRenders } from '../hooks/useGoogleMaps.js'
import { buildingCode } from '../utils/buildingCode.js'
import { crowdLevel } from '../utils/density.js'
import { formatDistance } from '../utils/distance.js'
import { CAMPUS_CENTER, toPlan } from '../utils/geo.js'
import CrowdBadge, { CrowdLegend, CrowdMeter } from './CrowdBadge.jsx'
import { OpenStatusBadge } from './HoursBadge.jsx'
import SchematicPlan from './SchematicPlan.jsx'
import { Skeleton } from './ui.jsx'
import { t, locale } from '../i18n/index.js'
import { placeName } from '../i18n/names.js'

const MAP_ID = import.meta.env.VITE_GOOGLE_MAPS_MAP_ID || 'DEMO_MAP_ID'
const FALLBACK_MESSAGES = {
  get denied() { return t('ไม่ได้รับอนุญาตให้ใช้ตำแหน่ง') },
  get error() { return t('ระบุตำแหน่งไม่สำเร็จ') },
  get unavailable() { return t('เบราว์เซอร์นี้ไม่รองรับตำแหน่ง') },
}

/** A building is closed when its own opening hours say so (shared/hours.js via the API). */
const isClosed = (b) => b.live?.state === 'closed'
const soon = (b) => (b.live?.state === 'closing_soon' ? t(' · ใกล้ปิด') : '')

const pinText = (b) => {
  if (isClosed(b)) return b.live?.label ?? t('ปิดอยู่')
  const { label, pct } = crowdLevel(b.density)
  return `${label} • ${pct}%${soon(b)}`
}
const pinLabel = (b) => `${placeName(b)}: ${pinText(b)}${isClosed(b) && b.live?.detail ? ` · ${b.live.detail}` : ''}`

function ClosedBadge({ live }) {
  if (live?.day?.status === 'maintenance') return <OpenStatusBadge live={live} compact className="h-7 shrink-0" />
  return (
    <span className="inline-flex h-7 shrink-0 items-center gap-1.5 rounded-pill bg-surface-2 px-2.5 text-xs font-semibold text-ink-muted">
      <Moon className="size-3.5" aria-hidden="true" /> {t('ปิดอยู่')}
    </span>
  )
}

/* ---------------- Google Maps ---------------- */

const DOT = { low: 'bg-crowd-low', moderate: 'bg-crowd-moderate', high: 'bg-crowd-high' }

/** Code badge: black with a white rim, orange when selected, dimmed when the building is closed. */
function pinClass(closed, selected) {
  const tone = selected
    ? 'scale-110 border-[#09090B] bg-[#F97316] text-[#09090B]'
    : closed
      ? 'border-[#52525B] bg-[#09090B] text-[#A1A1AA]'
      : 'border-[#FAFAFA] bg-[#09090B] text-[#FAFAFA] group-hover:border-[#FB923C]'
  return `relative grid h-11 min-w-11 place-items-center rounded-full border-2 px-2 text-[13px] leading-none font-bold tracking-wide shadow-pin transition-[transform,border-color] ${tone}`
}
const dotClass = (level) => `absolute -top-0.5 -right-0.5 size-3.5 rounded-full border-2 border-[#09090B] ${DOT[level]}`

function pinMarkup(b, selected) {
  const closed = isClosed(b)
  const dot = closed ? '' : `<span class="${dotClass(crowdLevel(b.density).level)}"></span>`
  return `<span class="${pinClass(closed, selected)}">${buildingCode(b.name, b.nameEn)}${dot}</span>`
}

function GoogleCampusMap({ maps, buildings, selected, onSelect, onPeek, onFail }) {
  const boxRef = useRef(null)
  const mapRef = useRef(null)
  const markersRef = useRef(new globalThis.Map())
  const [ready, setReady] = useState(false)
  const onSelectRef = useRef(onSelect)
  const onPeekRef = useRef(onPeek)
  useEffect(() => {
    onSelectRef.current = onSelect
    onPeekRef.current = onPeek
  })

  useEffect(() => {
    let alive = true
    let stopWatch = () => {}
    ;(async () => {
      try {
        const { Map: GMap } = await maps.importLibrary('maps')
        await maps.importLibrary('marker')
        if (!alive || !boxRef.current) return
        mapRef.current = new GMap(boxRef.current, {
          center: CAMPUS_CENTER, zoom: 17, mapId: MAP_ID, gestureHandling: 'cooperative',
          // Advanced markers need a mapId, and a mapId ignores a `styles` array: the dark look comes
          // from the built-in scheme, or from a cloud style attached to VITE_GOOGLE_MAPS_MAP_ID.
          colorScheme: document.documentElement.dataset.theme === 'light' ? 'LIGHT' : 'DARK',
          streetViewControl: false, mapTypeControl: false, fullscreenControl: false, clickableIcons: false,
        })
        stopWatch = watchMapRenders(maps, mapRef.current, () => alive && onFail())
        setReady(true)
      } catch (err) {
        console.warn('Google map failed; using the plan:', err)
        onFail()
      }
    })()
    return () => {
      alive = false
      stopWatch()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [maps])

  useEffect(() => {
    const map = mapRef.current
    if (!ready || !map || !maps.marker) return
    const markers = markersRef.current
    // Drop pins for buildings that were renamed, deleted or lost their coordinates.
    const names = new Set(buildings.map((b) => b.name))
    for (const [name, marker] of markers) {
      if (!names.has(name)) {
        marker.map = null
        markers.delete(name)
      }
    }
    for (const b of buildings) {
      let marker = markers.get(b.name)
      if (!marker) {
        const el = document.createElement('button')
        el.type = 'button'
        el.className = 'group grid place-items-center bg-transparent p-0 cursor-pointer'
        el.addEventListener('click', () => onSelectRef.current(b.name))
        el.addEventListener('mouseenter', () => onPeekRef.current(b.name))
        el.addEventListener('focus', () => onPeekRef.current(b.name))
        el.addEventListener('mouseleave', () => onPeekRef.current(null))
        el.addEventListener('blur', () => onPeekRef.current(null))
        marker = new maps.marker.AdvancedMarkerElement({ map, content: el, title: placeName(b) })
        markers.set(b.name, marker)
      }
      // Always follow the latest coordinates (an admin may have moved the building).
      const pos = marker.position
      if (!pos || pos.lat !== b.lat || pos.lng !== b.lng) marker.position = { lat: b.lat, lng: b.lng }
      const el = marker.content
      el.innerHTML = pinMarkup(b, selected === b.name)
      el.setAttribute('aria-label', pinLabel(b))
      el.setAttribute('aria-pressed', String(selected === b.name))
      marker.zIndex = selected === b.name ? 10 : 1
    }
    if (selected) {
      const b = buildings.find((x) => x.name === selected)
      if (b) map.panTo({ lat: b.lat, lng: b.lng })
    }
  })

  // Frame every pin once ready, and again only when a pin is added, removed or moved.
  const layoutKey = buildings.map((b) => `${b.name}@${b.lat},${b.lng}`).sort().join('|')
  useEffect(() => {
    const map = mapRef.current
    if (!ready || !map || !buildings.length) return
    if (buildings.length === 1) {
      map.setCenter({ lat: buildings[0].lat, lng: buildings[0].lng })
      return
    }
    const bounds = new maps.LatLngBounds()
    for (const b of buildings) bounds.extend({ lat: b.lat, lng: b.lng })
    map.fitBounds(bounds, 72)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, layoutKey])

  useEffect(
    () => () => {
      for (const m of markersRef.current.values()) m.map = null
    },
    [],
  )

  return <div ref={boxRef} className="size-full" aria-label={t("แผนที่วิทยาเขตบางมด")} role="region" />
}

/* ---------------- SVG schematic fallback ---------------- */

function SchematicCampusMap({ buildings, selected, onSelect, onPeek }) {
  return (
    <SchematicPlan points={buildings}>
      {(frame) =>
        buildings.map((b) => {
          const { x, y } = toPlan(b, frame)
          const closed = isClosed(b)
          const isSel = selected === b.name
          return (
            <button
              key={b.name}
              type="button"
              onClick={() => onSelect(b.name)}
              onMouseEnter={() => onPeek(b.name)}
              onMouseLeave={() => onPeek(null)}
              onFocus={() => onPeek(b.name)}
              onBlur={() => onPeek(null)}
              aria-pressed={isSel}
              aria-label={pinLabel(b)}
              data-lat={b.lat}
              data-lng={b.lng}
              style={{ left: x, top: y }}
              className={`group absolute grid -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full ${isSel ? 'z-10' : 'z-0'}`}
            >
              <span className={pinClass(closed, isSel)}>
                {buildingCode(b.name, b.nameEn)}
                {!closed && <span className={dotClass(crowdLevel(b.density).level)} />}
              </span>
            </button>
          )
        })
      }
    </SchematicPlan>
  )
}

/* ---------------- Pin status card ---------------- */

function PinCard({ building: b, pinned, onClose, onHold, className = '' }) {
  const shut = isClosed(b)
  return (
    <div
      onMouseEnter={() => onHold(true)}
      onMouseLeave={() => onHold(false)}
      className={`rounded-card border border-border-strong bg-surface p-4 motion-safe:animate-[fade-in_150ms_ease-out] ${className}`}
    >
      <div className="flex items-start gap-3">
        <span className="grid h-10 min-w-10 shrink-0 place-items-center rounded-full border-2 border-primary bg-canvas px-1.5 text-xs font-bold text-primary-ink">
          {buildingCode(b.name, b.nameEn)}
        </span>
        <div className="min-w-0 flex-1">
          <p className="break-words font-semibold text-ink">{placeName(b)}</p>
          <p className="text-sm text-ink-muted tabular">
            {t('{0} พื้นที่ ·', b.spaces.length)} {shut ? t`${b.capacity} ที่นั่ง` : t`${b.activeCount}/${b.capacity} คน`}
          </p>
        </div>
        {pinned && (
          <button type="button" onClick={onClose} aria-label={t("ปิดรายละเอียดอาคาร")} className="-m-2 grid size-10 shrink-0 place-items-center rounded-control text-ink-muted hover:bg-surface-2 hover:text-ink">
            <X className="size-4" aria-hidden="true" />
          </button>
        )}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
        {shut ? <ClosedBadge live={b.live} /> : <CrowdBadge density={b.density} />}
        {b.live?.detail && (
          <span className={`inline-flex items-center gap-1 ${b.live.state === 'closing_soon' ? 'font-medium text-warning' : 'text-ink-muted'}`}>
            <Clock className="size-3.5" aria-hidden="true" />
            {b.live.detail}
            {shut && b.live.reason ? ` · ${b.live.reason}` : ''}
          </span>
        )}
      </div>
      <Link
        to={`/book?q=${encodeURIComponent(placeName(b))}`}
        className="mt-3 inline-flex min-h-tap items-center gap-1.5 font-semibold text-primary-ink no-underline underline-offset-4 hover:underline"
      >
        {t('ดูพื้นที่ในอาคารนี้')} <ArrowRight className="size-4" aria-hidden="true" />
      </Link>
    </div>
  )
}

/* ---------------- Location strip ---------------- */

function NearestNote({ geo, nearest, buildingNames, manualBuilding, onManualBuilding, onSelect }) {
  if (geo.status === 'locating') {
    return (
      <p className="flex items-center gap-2 text-sm text-ink-muted">
        <LocateFixed className="size-4" aria-hidden="true" /> {t('กำลังหาตำแหน่งของคุณ…')}
      </p>
    )
  }
  return (
    <div className="space-y-3 text-sm">
      {geo.status !== 'ok' && <p className="text-ink-muted">{t('{0} · เลือกอาคารที่คุณอยู่เพื่อเรียงตามระยะทาง', FALLBACK_MESSAGES[geo.status])}</p>}
      {geo.status !== 'ok' && (
        <div className="flex flex-wrap items-center gap-2">
          <label className="sr-only" htmlFor="manual-building">{t('อาคารที่คุณอยู่')}</label>
          <select
            id="manual-building"
            value={manualBuilding}
            onChange={(e) => onManualBuilding(e.target.value)}
            className="min-h-tap w-full min-w-0 flex-1 basis-48 truncate rounded-control border border-border-input bg-surface px-3 text-ink"
          >
            <option value="">{t('เลือกอาคารที่คุณอยู่')}</option>
            {buildingNames.map((n) => (
              <option key={n.value} value={n.value}>{n.label}</option>
            ))}
          </select>
          {geo.status !== 'unavailable' && (
            <button
              type="button"
              onClick={geo.retry}
              className="inline-flex min-h-tap items-center gap-1.5 rounded-control px-3 font-semibold text-primary-ink hover:bg-primary-soft"
            >
              <Navigation className="size-4" aria-hidden="true" /> {t('ใช้ตำแหน่งปัจจุบัน')}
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
            <span className="block text-xs font-medium">{t('ใกล้คุณและยังมีที่ว่าง')}</span>
            <span className="block break-words font-semibold">
              {placeName(nearest)}
              {nearest.distance > 0 && <span className="font-normal"> · {formatDistance(nearest.distance)}</span>}
            </span>
          </span>
        </button>
      )}
    </div>
  )
}

/**
 * Home hero: live status + booking CTAs, then the campus map and building list, synced both ways.
 * Google Maps when VITE_GOOGLE_MAPS_API_KEY is set and loads; otherwise an SVG schematic with the same pins.
 */
export default function CampusMapHero({ buildings, loading, geo, nearest, manualBuilding, onManualBuilding, updatedAt, closed = false, nextOpen = '', nextFrom = '' }) {
  const [selected, setSelected] = useState(null)
  const [peek, setPeek] = useState(null)
  const [googleFailed, setGoogleFailed] = useState(false)
  const gmaps = useGoogleMaps()
  const rowRefs = useRef(new globalThis.Map())
  const listTitleRef = useRef(null)
  const peekTimer = useRef(0)
  const useGoogle = gmaps.status === 'ready' && !googleFailed

  const select = (name) => setSelected((cur) => (cur === name ? null : name))
  const selectOnly = (name) => setSelected(name)

  // Hover/focus preview. Leaving waits a beat so the pointer can move onto the card (WCAG 1.4.13).
  const onPeek = useCallback((name) => {
    clearTimeout(peekTimer.current)
    if (name) setPeek(name)
    else peekTimer.current = setTimeout(() => setPeek(null), 180)
  }, [])
  const holdPeek = useCallback((hold) => (hold ? clearTimeout(peekTimer.current) : onPeek(null)), [onPeek])
  useEffect(() => () => clearTimeout(peekTimer.current), [])

  const cardName = peek ?? selected
  const cardBuilding = cardName ? buildings.find((b) => b.name === cardName) : null

  useEffect(() => {
    if (!cardName) return
    const onKey = (e) => {
      if (e.key !== 'Escape') return
      setPeek(null)
      setSelected(null)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [cardName])

  // Bring the picked row into view inside the list only, so picking a pin never scrolls the page away from the map.
  useEffect(() => {
    const row = selected && rowRefs.current.get(selected)
    const list = row?.parentElement
    if (!list || list.scrollHeight <= list.clientHeight) return
    const top = row.offsetTop
    if (top < list.scrollTop || top + row.offsetHeight > list.scrollTop + list.clientHeight) {
      list.scrollTo({ top: top - 8, behavior: 'smooth' })
    }
  }, [selected])

  const toDirectory = () => {
    const el = listTitleRef.current
    if (!el) return
    el.scrollIntoView({ behavior: 'smooth', block: 'start' })
    el.focus({ preventScroll: true })
  }

  const time = updatedAt
    ? new Date(updatedAt).toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Bangkok' })
    : null
  const totals = buildings.filter((b) => !isClosed(b)).reduce((acc, b) => ({ free: acc.free + Math.max(0, b.capacity - b.activeCount), cap: acc.cap + b.capacity }), { free: 0, cap: 0 })
  const ctaLabel = closed ? (nextFrom ? t`จองรอบ ${nextFrom} น. ล่วงหน้า` : t('จองรอบถัดไปล่วงหน้า')) : t('จองที่นั่งตอนนี้')

  return (
    <section aria-labelledby="map-title" className="space-y-6 md:space-y-8">
      <div className="grid gap-6 md:grid-cols-12 md:items-end md:gap-8">
        <div className="min-w-0 md:col-span-7">
          <p className="mb-3 inline-flex items-center gap-2 text-sm font-medium text-ink-muted">
            <span className={`size-2.5 shrink-0 rounded-full ${closed ? 'bg-ink-subtle' : 'bg-crowd-low'}`} aria-hidden="true" />
            {closed ? t('ทุกอาคารปิดอยู่ตามเวลาเปิด–ปิดของแต่ละอาคาร') : t`สดจากระบบจอง · อัปเดตทุก 20 วินาที${time ? t` · ล่าสุด ${time} น.` : ''}`}
          </p>
          <h1 id="map-title" className="text-[30px] leading-10 font-bold tracking-[-0.015em] text-ink md:text-display">
            {closed ? t`ตอนนี้ปิดอยู่${nextOpen ? ` · ${nextOpen}` : ''}` : t('ตอนนี้ที่ไหนยังว่าง?')}
          </h1>
          {closed ? (
            <p className="mt-2 max-w-[60ch] text-ink-muted">{t('จองรอบถัดไปไว้ล่วงหน้าได้เลย ที่นั่งจะรอคุณตอนอาคารเปิด')}</p>
          ) : totals.cap > 0 && (
            <p className="mt-2 text-ink-muted">
              {t('ว่างอยู่')} <strong className="tabular font-semibold text-ink">{totals.free}</strong> {t('จาก{0}', ' ')}
              <span className="tabular">{totals.cap}</span> {t('ที่ ใน {0} อาคาร', buildings.length)}
            </p>
          )}
        </div>
        <div className="flex flex-col gap-3 sm:flex-row md:col-span-5 md:flex-col xl:flex-row xl:justify-end">
          <Link
            to="/book"
            className="group inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-primary px-6 whitespace-nowrap text-base font-bold text-on-primary no-underline shadow-xs transition-[background-color,transform] hover:bg-primary-hover active:scale-[0.98]"
          >
            {ctaLabel}
            <ArrowRight className="size-5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
          </Link>
          <button
            type="button"
            onClick={toDirectory}
            className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-border-strong bg-surface px-6 whitespace-nowrap text-base font-semibold text-ink transition-colors hover:bg-surface-2"
          >
            <Clock className="size-5 text-ink-muted" aria-hidden="true" />
            {t('ดูตารางเวลาอาคาร')}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 md:gap-6 xl:grid-cols-12">
        <div className="card relative aspect-[4/3] overflow-hidden md:aspect-[16/10] xl:col-span-8 xl:aspect-auto xl:min-h-[520px]">
          {buildings.length === 0 ? (
            <div className="grid size-full place-items-center bg-surface-2 text-sm text-ink-muted">
              {loading ? t('กำลังโหลดแผนที่…') : t('ยังไม่มีข้อมูลพื้นที่')}
            </div>
          ) : useGoogle ? (
            <GoogleCampusMap maps={gmaps.maps} buildings={buildings} selected={selected} onSelect={select} onPeek={onPeek} onFail={() => setGoogleFailed(true)} />
          ) : (
            <SchematicCampusMap buildings={buildings} selected={selected} onSelect={select} onPeek={onPeek} />
          )}
          {!closed && buildings.length > 0 && (
            <CrowdLegend className="absolute top-3 right-3 z-10 rounded-pill border border-border bg-canvas/90 px-3 py-1.5 backdrop-blur-md max-sm:hidden" />
          )}
          {cardBuilding && (
            <PinCard
              building={cardBuilding}
              pinned={selected === cardBuilding.name}
              onClose={() => setSelected(null)}
              onHold={holdPeek}
              className="absolute bottom-4 left-4 z-20 w-80 shadow-overlay max-sm:hidden"
            />
          )}
        </div>
        {/* Phones: the map is too short to cover, so the same card sits under it. */}
        {cardBuilding && (
          <PinCard
            building={cardBuilding}
            pinned={selected === cardBuilding.name}
            onClose={() => setSelected(null)}
            onHold={holdPeek}
            className="-mt-2 sm:hidden"
          />
        )}

        <div className="card flex min-h-0 flex-col xl:col-span-4">
          <div className="space-y-3 border-b border-border p-5">
            <div className="flex items-baseline justify-between gap-2">
              <h2 id="buildings" ref={listTitleRef} tabIndex={-1} className="scroll-mt-24 text-h3 font-semibold">{t('อาคารทั้งหมด')}</h2>
              <span className="text-sm text-ink-subtle">{origin(geo, manualBuilding) ? t('เรียงตามระยะทาง') : t('เรียงตามที่ว่าง')}</span>
            </div>
            {!closed && <NearestNote
              geo={geo}
              nearest={nearest}
              buildingNames={buildings.map((b) => ({ value: b.name, label: placeName(b) }))}
              manualBuilding={manualBuilding}
              onManualBuilding={onManualBuilding}
              onSelect={selectOnly}
            />}
          </div>
          <ul className="relative flex-1 space-y-1 overflow-y-auto p-2 xl:max-h-[440px]" aria-label={t("รายการอาคาร เวลาเปิด–ปิด และความหนาแน่น")}>
            {loading && buildings.length === 0 &&
              [0, 1, 2, 3].map((i) => (
                <li key={i} className="p-3"><Skeleton className="h-12" /></li>
              ))}
            {buildings.map((b) => {
              const isSel = selected === b.name
              const shut = isClosed(b)
              return (
                <li key={b.name} ref={(el) => (el ? rowRefs.current.set(b.name, el) : rowRefs.current.delete(b.name))}>
                  <button
                    type="button"
                    onClick={() => select(b.name)}
                    aria-pressed={isSel}
                    className={`flex min-h-tap w-full flex-col gap-2 rounded-control border px-3 py-3 text-left transition-colors ${
                      isSel ? 'border-primary bg-primary-soft' : 'border-transparent hover:bg-surface-2'
                    }`}
                  >
                    <span className="flex w-full items-center gap-3">
                      <span
                        aria-hidden="true"
                        className={`grid h-9 w-11 shrink-0 place-items-center rounded-full border text-[11px] font-bold tracking-wide ${
                          isSel ? 'border-primary bg-primary text-on-primary' : shut ? 'border-border-strong text-ink-subtle' : 'border-ink/60 text-ink'
                        }`}
                      >
                        {buildingCode(b.name, b.nameEn)}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block break-words font-semibold">{placeName(b)}</span>
                        <span className="block text-sm text-ink-muted tabular">
                          {t('{0} พื้นที่ ·', b.spaces.length)} {shut ? t`${b.capacity} ที่นั่ง` : t`${b.activeCount}/${b.capacity} คน`}
                          {b.distance != null && b.distance > 0 && ` · ${formatDistance(b.distance)}`}
                        </span>
                        {b.live && b.live.state !== 'open' && (
                          <span className={`block text-xs font-medium ${b.live.state === 'closing_soon' ? 'text-warning' : 'text-ink-muted'}`}>
                            {b.live.state === 'closing_soon' ? t`ใกล้ปิด · ${b.live.detail}` : b.live.detail}
                            {shut && b.live.reason ? ` · ${b.live.reason}` : ''}
                          </span>
                        )}
                      </span>
                      {shut ? <ClosedBadge live={b.live} /> : <CrowdBadge density={b.density} />}
                    </span>
                    {!shut && <CrowdMeter density={b.density} className="w-full" />}
                  </button>
                </li>
              )
            })}
          </ul>
        </div>
      </div>
      {!closed && buildings.length > 0 && <CrowdLegend className="-mt-2 sm:hidden" />}
      {gmaps.status === 'error' && <p className="text-sm text-ink-muted">{t('โหลด Google Maps ไม่สำเร็จ จึงแสดงแผนผังวิทยาเขตแทน')}</p>}
    </section>
  )
}

function origin(geo, manualBuilding) {
  return geo.status === 'ok' || Boolean(manualBuilding)
}
