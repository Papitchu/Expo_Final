import { Crosshair, MapPin } from 'lucide-react'
import { Component, useEffect, useId, useMemo, useRef, useState } from 'react'
import { useGoogleMaps, watchMapRenders } from '../../hooks/useGoogleMaps.js'
import { CAMPUS_CENTER, fromPlan, parseLatLng, roundCoord, toPlan } from '../../utils/geo.js'
import { devEvent } from '../../utils/devMonitor.js'
import SchematicPlan from '../SchematicPlan.jsx'
import { t } from '../../i18n/index.js'

const MAP_ID = import.meta.env.VITE_GOOGLE_MAPS_MAP_ID || 'DEMO_MAP_ID'
const input =
  'min-h-tap w-full rounded-control border border-border-input bg-surface px-3 text-[15px] text-ink tabular focus:border-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 aria-[invalid=true]:border-danger'

/** Strings for the inputs, so typing "13." is never rewritten mid-edit. */
const asText = (p) => ({ lat: String(p.lat), lng: String(p.lng) })

/** Metres → degrees, for keyboard nudges. */
function nudge(p, dxMetres, dyMetres) {
  const mPerDegLng = 111_320 * Math.cos((p.lat * Math.PI) / 180)
  return { lat: roundCoord(p.lat + dyMetres / 111_320), lng: roundCoord(p.lng + dxMetres / mPerDegLng) }
}

function pinElement(ghost) {
  const el = document.createElement('div')
  el.className = 'flex flex-col items-center'
  el.innerHTML = `<span style="display:grid;place-items:center;width:36px;height:36px;border-radius:999px;background:${ghost ? '#fff' : '#F37021'};border:3px solid ${ghost ? '#A8A29E' : '#fff'};box-shadow:0 2px 8px rgba(0,0,0,.3);opacity:${ghost ? 0.8 : 1}"><span style="width:10px;height:10px;border-radius:999px;background:${ghost ? '#A8A29E' : '#fff'}"></span></span>`
  return el
}

function refElement(name) {
  const el = document.createElement('div')
  el.className = 'flex flex-col items-center pointer-events-none'
  el.innerHTML = `<span style="width:12px;height:12px;border-radius:999px;background:#57534E;border:2px solid #fff;box-shadow:0 1px 3px rgba(0,0,0,.3)"></span><span style="margin-top:2px;font-size:11px;font-weight:600;background:rgba(255,255,255,.9);padding:0 6px;border-radius:999px;color:#1C1917;white-space:nowrap">${name.replace(/[<>&"]/g, '')}</span>`
  return el
}

/* ---------------- Google Maps picker ---------------- */

function GooglePicker({ maps, point, ghost, references, onPick, onFail }) {
  const boxRef = useRef(null)
  const mapRef = useRef(null)
  const markerRef = useRef(null)
  const [ready, setReady] = useState(false)
  const onPickRef = useRef(onPick)
  useEffect(() => {
    onPickRef.current = onPick
  })
  const shown = point ?? ghost

  useEffect(() => {
    let alive = true
    let stopWatch = () => {}
    ;(async () => {
      try {
        const { Map: GMap } = await maps.importLibrary('maps')
        const { AdvancedMarkerElement } = await maps.importLibrary('marker')
        if (!alive || !boxRef.current) return
        const map = new GMap(boxRef.current, {
          center: shown ?? CAMPUS_CENTER, zoom: 18, mapId: MAP_ID, gestureHandling: 'greedy',
          streetViewControl: false, mapTypeControl: false, fullscreenControl: false, clickableIcons: false,
        })
        const marker = new AdvancedMarkerElement({ map: null, gmpDraggable: true, title: t('ลากเพื่อย้ายหมุด') })
        const read = (ll) => ({ lat: roundCoord(ll.lat()), lng: roundCoord(ll.lng()) })
        map.addListener('click', (e) => e.latLng && onPickRef.current(read(e.latLng), 'map click'))
        // Advanced markers are DOM elements: Google deprecated addListener('dragend') on them
        // in favour of the 'gmp-dragend' DOM event. The marker's position is already updated.
        marker.addEventListener('gmp-dragend', () => {
          const ll = marker.position
          if (!ll) return
          onPickRef.current(typeof ll.lat === 'function' ? read(ll) : { lat: roundCoord(ll.lat), lng: roundCoord(ll.lng) }, 'pin drag')
        })
        mapRef.current = map
        markerRef.current = marker
        stopWatch = watchMapRenders(maps, map, () => alive && onFail())
        setReady(true)
      } catch (err) {
        console.warn('Google map failed (init); using the plan:', err)
        onFail()
      }
    })()
    return () => {
      alive = false
      stopWatch()
      try {
        if (markerRef.current) markerRef.current.map = null
      } catch {
        // The map is going away anyway.
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [maps])

  // Inputs → pin: move the marker whenever the coordinates change, and keep it in view.
  // Google calls run inside effects: a throw there would unmount the whole app, so any failure
  // (quota reached, demo key, a Maps bug) switches to the schematic plan instead.
  useEffect(() => {
    const map = mapRef.current
    const marker = markerRef.current
    if (!ready || !map || !marker) return
    try {
      if (!shown) {
        marker.map = null
        return
      }
      marker.content = pinElement(!point)
      marker.position = shown
      marker.map = map
      if (!map.getBounds()?.contains(shown)) map.panTo(shown)
    } catch (err) {
      console.warn('Google map failed (pin); using the plan:', err)
      onFail()
    }
  }, [ready, shown?.lat, shown?.lng, Boolean(point)]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const map = mapRef.current
    if (!ready || !map) return undefined
    let markers = []
    try {
      markers = references.map(
        (r) => new maps.marker.AdvancedMarkerElement({ map, position: { lat: r.lat, lng: r.lng }, content: refElement(r.name), zIndex: 0 }),
      )
    } catch (err) {
      console.warn('Google map failed (references); using the plan:', err)
      onFail()
    }
    return () => {
      for (const m of markers) {
        try {
          m.map = null
        } catch {
          // The map is going away anyway.
        }
      }
    }
  }, [ready, maps, references]) // eslint-disable-line react-hooks/exhaustive-deps

  return <div ref={boxRef} className="size-full" role="application" aria-label={t("แผนที่สำหรับปักหมุด คลิกหรือลากหมุดเพื่อเปลี่ยนพิกัด")} />
}

/**
 * Last line of defence around the Google map: anything it throws while rendering or in an
 * effect (including code we don't control) shows the fallback instead of blanking the page.
 */
class MapErrorBoundary extends Component {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch(error) {
    console.warn('Google map crashed; using the plan:', error)
    devEvent('map', `Google map crashed, using the plan: ${error?.message ?? error}`, { error: String(error) })
    this.props.onError?.()
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children
  }
}

/* ---------------- Schematic picker ---------------- */

function PlanPicker({ point, ghost, references, onPick }) {
  const shown = point ?? ghost
  const [dragFrame, setDragFrame] = useState(null)
  // The plan covers the campus, the other buildings and the pin. A pin inside that area never
  // changes the scale; a typed point far away widens it. While dragging, the scale is frozen.
  const points = useMemo(() => (shown ? [...references, shown] : references), [references, shown])

  function pick(event, frame) {
    const rect = event.currentTarget.getBoundingClientRect()
    const x = Math.min(Math.max(event.clientX - rect.left, 0), frame.width)
    const y = Math.min(Math.max(event.clientY - rect.top, 0), frame.height)
    onPick(fromPlan(x, y, frame), 'plan')
  }

  return (
    <SchematicPlan
      points={points}
      frameOverride={dragFrame}
      label={t("แผนผังตามพิกัดจริง · คลิกหรือลากหมุด")}
    >
      {(frame) => {
        const pos = shown ? toPlan(shown, frame) : null
        return (
          <div
            className="absolute inset-0 cursor-crosshair touch-none"
            onPointerDown={(e) => {
              if (e.button !== 0) return
              e.currentTarget.setPointerCapture(e.pointerId)
              setDragFrame(frame) // freeze the scale for the whole gesture
              pick(e, frame)
            }}
            onPointerMove={(e) => dragFrame && e.currentTarget.hasPointerCapture(e.pointerId) && pick(e, dragFrame)}
            onPointerUp={() => setDragFrame(null)}
            onPointerCancel={() => setDragFrame(null)}
          >
            {references.map((r) => {
              const p = toPlan(r, frame)
              return (
                <span key={r.name} className="pointer-events-none absolute flex -translate-x-1/2 -translate-y-1.5 flex-col items-center" style={{ left: p.x, top: p.y }}>
                  <span className="size-3 rounded-full border-2 border-white bg-ink-muted shadow-xs" />
                  <span className="mt-0.5 whitespace-nowrap rounded-pill bg-surface/90 px-1.5 text-[11px] font-semibold text-ink">{r.name}</span>
                </span>
              )
            })}
            {pos && (
              <span
                className={`pointer-events-none absolute grid size-9 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border-[3px] shadow-pin ${
                  point ? 'border-white bg-primary' : 'border-ink-subtle bg-white opacity-80'
                }`}
                style={{ left: pos.x, top: pos.y }}
                data-testid="coordinate-pin"
                data-lat={shown.lat}
                data-lng={shown.lng}
              >
                <span className={`size-2.5 rounded-full ${point ? 'bg-white' : 'bg-ink-subtle'}`} />
              </span>
            )}
          </div>
        )
      }}
    </SchematicPlan>
  )
}

/**
 * Latitude/longitude inputs and a map pin kept in sync both ways.
 * - Click the map or drag the pin → the inputs update.
 * - Type in the inputs → the pin moves.
 * Inputs keep `name="lat"` / `name="lng"` so the surrounding form submits them as before.
 * `ghost` is shown (grey) while the inputs are blank, e.g. the building's spot for a new area.
 */
export default function CoordinatePicker({ initial, ghost = null, ghostLabel, references = [], blankHint }) {
  const id = useId()
  const [text, setText] = useState(() => ({
    lat: initial?.lat == null ? '' : String(initial.lat),
    lng: initial?.lng == null ? '' : String(initial.lng),
  }))
  const gmaps = useGoogleMaps()
  const [googleFailed, setGoogleFailed] = useState(false)
  const useGoogle = gmaps.status === 'ready' && !googleFailed

  const blank = text.lat.trim() === '' && text.lng.trim() === ''
  const point = parseLatLng(text.lat, text.lng)
  const invalid = !blank && !point
  const latBad = invalid && (text.lat.trim() === '' || !Number.isFinite(Number(text.lat)) || Math.abs(Number(text.lat)) > 90)
  const lngBad = invalid && (text.lng.trim() === '' || !Number.isFinite(Number(text.lng)) || Math.abs(Number(text.lng)) > 180)
  const shown = point ?? (blank ? ghost : null)

  // Typing "13.65" passes through "1" and "13", which are valid coordinates far away.
  // So the map follows typed values once typing pauses; clicks and drags apply at once.
  const typed = useRef(false)
  const [mapPoint, setMapPoint] = useState(point)
  useEffect(() => {
    const timer = setTimeout(() => {
      if (typed.current && point) devEvent('map', `Fields → pin (typed) ${point.lat}, ${point.lng}`, point)
      setMapPoint(point)
    }, typed.current ? 400 : 0)
    return () => clearTimeout(timer)
  }, [point?.lat, point?.lng]) // eslint-disable-line react-hooks/exhaustive-deps
  const pick = (p, source = 'button') => {
    typed.current = false
    devEvent('map', `Pin → fields (${source}) ${p.lat}, ${p.lng}`, { source, ...p })
    setText(asText(p))
  }
  const type = (key) => (e) => {
    typed.current = true
    const value = e.target.value
    setText((prev) => ({ ...prev, [key]: value }))
  }

  const plan = <PlanPicker point={mapPoint} ghost={blank ? ghost : null} references={references} onPick={pick} />

  return (
    <fieldset className="space-y-2">
      <legend className="flex items-center gap-1.5 text-sm font-medium">
        <MapPin className="size-4" aria-hidden="true" /> {t('ตำแหน่งบนแผนที่')}
      </legend>
      <div className="grid grid-cols-2 gap-3">
        <label className="block space-y-1.5">
          <span className="text-xs text-ink-muted">{t('ละติจูด')}</span>
          <input
            name="lat" inputMode="decimal" autoComplete="off" value={text.lat} aria-invalid={latBad}
            aria-describedby={`${id}-hint`} placeholder={ghost ? String(ghost.lat) : '13.6515'}
            onChange={type('lat')} className={input}
          />
        </label>
        <label className="block space-y-1.5">
          <span className="text-xs text-ink-muted">{t('ลองจิจูด')}</span>
          <input
            name="lng" inputMode="decimal" autoComplete="off" value={text.lng} aria-invalid={lngBad}
            aria-describedby={`${id}-hint`} placeholder={ghost ? String(ghost.lng) : '100.4940'}
            onChange={type('lng')} className={input}
          />
        </label>
      </div>

      <div className="relative aspect-[4/3] overflow-hidden rounded-control border border-border sm:aspect-[16/10]">
        {useGoogle ? (
          <MapErrorBoundary onError={() => setGoogleFailed(true)} fallback={plan}>
            <GooglePicker maps={gmaps.maps} point={mapPoint} ghost={blank ? ghost : null} references={references} onPick={pick} onFail={() => setGoogleFailed(true)} />
          </MapErrorBoundary>
        ) : (
          plan
        )}
      </div>

      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <p id={`${id}-hint`} className={`min-w-0 flex-1 text-xs ${invalid ? 'text-danger' : 'text-ink-subtle'}`} role={invalid ? 'alert' : undefined}>
          {invalid
            ? t('พิกัดไม่ถูกต้อง: ละติจูด −90 ถึง 90 และลองจิจูด −180 ถึง 180 (ตัวเลขทศนิยม)')
            : blank
              ? blankHint ?? t('คลิกบนแผนที่เพื่อปักหมุด')
              : t('คลิกบนแผนที่หรือลากหมุดเพื่อย้าย · พิมพ์ตัวเลขแล้วหมุดจะย้ายตาม')}
        </p>
        {shown && (
          <span className="flex gap-1" aria-label={t("ขยับหมุดทีละ 2 เมตร")}>
            {[[t('ซ้าย'), -2, 0, '←'], [t('ขึ้น'), 0, 2, '↑'], [t('ลง'), 0, -2, '↓'], [t('ขวา'), 2, 0, '→']].map(([name, dx, dy, glyph]) => (
              <button
                key={name} type="button" aria-label={t`ขยับหมุดไปทาง${name} 2 เมตร`}
                onClick={() => pick(nudge(shown, dx, dy))}
                className="grid size-11 place-items-center rounded-control border border-border text-sm hover:bg-surface-2 sm:size-8"
              >
                {glyph}
              </button>
            ))}
          </span>
        )}
        {ghost && ghostLabel && (point || invalid) && (
          <button type="button" onClick={() => pick(ghost)} className="inline-flex items-center gap-1 text-xs font-semibold text-primary-ink hover:underline">
            <Crosshair className="size-3.5" aria-hidden="true" /> {ghostLabel}
          </button>
        )}
      </div>
    </fieldset>
  )
}
