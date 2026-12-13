import { Building2, CalendarClock, ChevronRight, DoorOpen, Grid3x3, ListChecks, Plus, Save, Shuffle, Trash2, Users, Wrench } from 'lucide-react'
import { liveStatus } from '../../i18n/shared.js'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import AdminSpaceConfig from '../../components/admin/AdminSpaceConfig.tsx'
import { applySpaceConfig } from '../../components/admin/spaceConfig.ts'
import CoordinatePicker from '../../components/admin/CoordinatePicker.jsx'
import ImageUploader from '../../components/admin/ImageUploader.jsx'
import OperatingHours from '../../components/admin/OperatingHours.jsx'
import OptionPicker from '../../components/admin/OptionPicker.jsx'
import { OpenStatusBadge } from '../../components/HoursBadge.jsx'
import { useNow } from '../../hooks/useNow.js'
import ConfirmDialog from '../../components/ConfirmDialog.jsx'
import { Badge, Button, Callout, EmptyState, ErrorState, PageHeader, Segmented, Skeleton } from '../../components/ui.jsx'
import * as adminApi from '../../services/admin.js'
import { CATEGORIES, categoryLabel } from '../../utils/format.js'
import { FACILITIES, RULES, facilityIcon, facilityLabel, ruleIcon, ruleLabel } from '../../utils/amenities.js'
import { devEvent } from '../../utils/devMonitor.js'
import { usePolicy } from '../../services/features.js'
import { isLatLng, parseLatLng } from '../../utils/geo.js'
import { SEATING_MODES, SEATING_MODE_TEXT, seatingModeOf, usesSeats, zoneModeOf } from '../../i18n/shared.js'
import { getLang, t } from '../../i18n/index.js'
import { placeName } from '../../i18n/names.js'

/* ---------------- small form helpers ---------------- */

const input =
  'min-h-tap w-full rounded-control border border-border-input bg-surface px-3 text-[15px] text-ink focus:border-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-ring/40'

function Field({ label, hint, children, className = '' }) {
  return (
    <label className={`block space-y-1.5 ${className}`}>
      <span className="text-sm font-medium">{label}</span>
      {children}
      {hint && <span className="block text-xs text-ink-subtle">{hint}</span>}
    </label>
  )
}

/** A short language tag beside a label: readable whichever UI language is showing. */
function LangTag({ children }) {
  return <span className="ml-1.5 rounded-[4px] border border-border-strong px-1 py-px align-[1px] text-[11px] font-bold tracking-wide text-ink-muted">{children}</span>
}

/**
 * Thai and English names as one stacked pair (the form column is ~300 px wide even at 1280 px,
 * too narrow for two inputs side by side). The Thai name is required; the English
 * one is optional and English mode falls back to the Thai name when it is empty.
 */
function NamePair({ label, enLabel, th, en, className = '' }) {
  return (
    <div className={`grid gap-3 ${className}`}>
      <Field label={<>{label}<LangTag>TH</LangTag></>}>
        <input name="name" required defaultValue={th} className={input} maxLength={120} lang="th" autoComplete="off" />
      </Field>
      <Field label={<>{enLabel}<LangTag>EN</LangTag></>} hint={t('ไม่บังคับ · เว้นว่างไว้ โหมดภาษาอังกฤษจะแสดงชื่อภาษาไทย')}>
        <input name="nameEn" defaultValue={en ?? ''} className={input} maxLength={120} lang="en" autoComplete="off" spellCheck />
      </Field>
    </div>
  )
}

/** A record's name in the UI language, with the other language's name under it when set. */
function NameLines({ x }) {
  const main = placeName(x)
  const other = getLang() === 'en' ? (x.nameEn ? x.name : '') : x.nameEn ?? ''
  return (
    <span className="min-w-0 flex-1 break-words">
      {main}
      {other && other !== main && <span lang={getLang() === 'en' ? 'th' : 'en'} className="block text-xs font-normal text-ink-subtle">{other}</span>}
    </span>
  )
}

/** Both coordinates blank (allowed) or both valid; anything else is a form error. */
function readCoords(f) {
  const lat = f.get('lat')
  const lng = f.get('lng')
  if (String(lat).trim() === '' && String(lng).trim() === '') return { lat: null, lng: null }
  return parseLatLng(lat, lng)
}

/** Other buildings as faint reference dots on the pin picker. */
const pinRefs = (buildings, exceptId) =>
  buildings.filter((b) => b.id !== exceptId && isLatLng(b)).map((b) => ({ name: placeName(b), lat: b.lat, lng: b.lng }))

/** Runs an admin call, shows its error, refreshes the catalog on success. */
function useAction(refresh, setFlash) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const run = useCallback(
    async (fn, message) => {
      setBusy(true)
      setError('')
      try {
        const result = await fn()
        await refresh()
        const text = typeof message === 'function' ? message(result) : message
        devEvent('action', `Admin save OK${text ? `: ${text}` : ''}`, result)
        if (text) setFlash(text)
        return result
      } catch (err) {
        devEvent('action', `Admin save failed: ${err.message}`, { status: err.status })
        setError(err.message)
        return undefined
      } finally {
        setBusy(false)
      }
    },
    [refresh, setFlash],
  )
  return { busy, error, run, setError }
}

/* ---------------- building editor ---------------- */

function BuildingEditor({ building, buildings, refresh, setFlash, onCreated, onDeleted }) {
  const { busy, error, run, setError } = useAction(refresh, setFlash)
  const references = useMemo(() => pinRefs(buildings, building?.id), [buildings, building?.id])
  const [confirming, setConfirming] = useState(false)
  const isNew = !building

  async function submit(event) {
    event.preventDefault()
    const f = new FormData(event.currentTarget)
    const coords = readCoords(f)
    if (!coords) return setError(t('กรอกพิกัดให้ครบทั้งละติจูดและลองจิจูด หรือเว้นว่างทั้งคู่'))
    const body = { name: f.get('name'), nameEn: f.get('nameEn'), description: f.get('description'), ...coords }
    if (isNew) {
      const created = await run(() => adminApi.createBuilding(body), t('เพิ่มอาคารแล้ว · อัปโหลดรูปอาคารได้เลย'))
      if (created) onCreated(created.id)
    } else {
      await run(() => adminApi.updateBuilding(building.id, body), t('บันทึกอาคารแล้ว'))
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-h2 font-semibold text-balance break-words">{isNew ? t('เพิ่มอาคาร') : placeName(building)}</h2>
        {!isNew && <Badge>{t('{0} พื้นที่', building.spaceCount)}</Badge>}
      </div>
      <form key={building?.id ?? 'new'} onSubmit={submit} className="space-y-6">
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div className="space-y-4">
            <NamePair label={t('ชื่ออาคาร')} enLabel={t('ชื่ออาคารภาษาอังกฤษ')} th={building?.name} en={building?.nameEn} />
            <Field label={t("คำอธิบาย")} hint={t("เช่น ทางเข้า จุดสังเกต เวลาเปิดปิด แสดงให้ผู้ใช้เห็นก่อนยืนยันการจอง")}>
              <textarea name="description" rows={3} defaultValue={building?.description ?? ''} className={`${input} py-2`} maxLength={500} />
            </Field>
          </div>
          {!isNew && (
            <section aria-label={t("รูปอาคาร")} className="space-y-2">
              <h3 className="text-sm font-semibold">{t('รูปอาคาร')}</h3>
              <ImageUploader kind="buildings" id={building.id} imageUrl={building.imageUrl} label={t("อาคาร")} onChange={() => refresh()} />
            </section>
          )}
        </div>
        <CoordinatePicker
          initial={building}
          references={references}
          blankHint={t("ยังไม่ได้ปักหมุด · คลิกบนแผนที่ตรงตำแหน่งอาคาร (หมุดนี้คือหมุดที่นักศึกษาเห็นในหน้าแรก)")}
        />
        {error && <ErrorState message={error} />}
        <div className="flex flex-wrap gap-2">
          <Button type="submit" icon={isNew ? Plus : Save} busy={busy}>{isNew ? t('เพิ่มอาคาร') : t('บันทึก')}</Button>
          {!isNew && (
            <Button variant="danger-ghost" icon={Trash2} onClick={() => setConfirming(true)}>{t('ลบอาคาร')}</Button>
          )}
        </div>
      </form>
      {confirming && (
        <ConfirmDialog
          title={t`ลบ ${placeName(building)}?`}
          confirmLabel={t("ลบอาคาร")}
          busy={busy}
          onClose={() => setConfirming(false)}
          onConfirm={async () => {
            const ok = await run(
              () => adminApi.deleteBuilding(building.id),
              (r) => t`ลบ${placeName(building)}แล้ว${r?.archivedSpaces ? t` · เก็บ ${r.archivedSpaces} พื้นที่ที่มีประวัติการจองไว้ในระบบ` : ''}`,
            )
            setConfirming(false)
            if (ok) onDeleted()
          }}
        >
          {building.spaceCount > 0
            ? t`พื้นที่ ${building.spaceCount} แห่งในอาคารนี้จะถูกลบไปด้วย (พื้นที่ที่มีประวัติการจองจะถูกเก็บไว้แทน) รวมทั้งเวลาเปิด–ปิดและรูปอาคาร`
            : t('เวลาเปิด–ปิดและรูปอาคารจะถูกลบไปด้วย')}
          {t('{0}ลบไม่ได้ถ้ายังมีการจองตั้งแต่วันนี้เป็นต้นไป ย้อนกลับไม่ได้', ' ')}
        </ConfirmDialog>
      )}
      {isNew ? (
        <Callout tone="neutral" icon={CalendarClock}>
          {t('อาคารใหม่เปิด 08:00–20:00 ทุกวัน เพิ่มอาคารแล้วตั้งตารางประจำสัปดาห์และวันพิเศษได้ที่ส่วน “เวลาเปิด–ปิด”')}
        </Callout>
      ) : (
        <OperatingHours building={building} refresh={refresh} setFlash={setFlash} />
      )}
    </div>
  )
}

/* ---------------- reading-area editor ---------------- */

function SpaceForm({ space, buildings, defaultBuildingId, busy, error, onSubmit, aside }) {
  const policy = usePolicy()
  const isNew = !space
  const [category, setCategory] = useState(space?.category ?? 'library')
  const mode = space ? seatingModeOf(space) : null
  const walkInZones = (space?.zones ?? []).filter((z) => zoneModeOf(z, mode) === 'FREE_SEATING' && z.capacity > 0)
  // Typed capacity: meeting rooms, new co-working spaces, and walk-in spaces without walk-in zones.
  // Otherwise it is the seats plus walk-in zone places (the server keeps it in sync).
  const capacityTyped = isNew ? category !== 'library' : category === 'meeting' || (mode === 'FREE_SEATING' && !walkInZones.length)
  const [buildingId, setBuildingId] = useState(space?.buildingId ?? defaultBuildingId)
  const [coordError, setCoordError] = useState('')
  const building = buildings.find((b) => b.id === buildingId)
  const buildingPin = isLatLng(building) ? { lat: building.lat, lng: building.lng } : null
  const references = useMemo(() => pinRefs(buildings, null), [buildings])
  const [amenities, setAmenities] = useState(space?.amenities ?? [])
  const [rules, setRules] = useState(space?.rules ?? [])
  // Built on every render (a dozen items) so the labels follow the language switch.
  const facilityOptions = FACILITIES.map((o) => ({ ...o, label: facilityLabel(o.key), Icon: facilityIcon(o.key) }))
  const ruleOptions = RULES.map((o) => ({ ...o, label: ruleLabel(o.key, space), Icon: ruleIcon(o.key) }))

  function submit(event) {
    event.preventDefault()
    const f = new FormData(event.currentTarget)
    let coords = readCoords(f)
    if (!coords) return setCoordError(t('กรอกพิกัดให้ครบทั้งละติจูดและลองจิจูด'))
    // Blank → the area sits on its building's pin.
    if (coords.lat == null) coords = buildingPin ?? coords
    if (coords.lat == null) return setCoordError(t('ปักหมุดพื้นที่บนแผนที่ (อาคารนี้ยังไม่มีพิกัด)'))
    setCoordError('')
    const body = {
      name: f.get('name'),
      nameEn: f.get('nameEn'),
      buildingId: f.get('buildingId'),
      floor: f.get('floor'),
      description: f.get('description'),
      amenities,
      rules,
      ...coords,
    }
    if (isNew) body.category = category
    if (capacityTyped) body.capacity = Number(f.get('capacity'))
    // Empty = follow the default in Policies (stored as NULL); a number is this room's own minimum.
    if (category === 'meeting') body.minGroupSize = f.get('minGroupSize') === '' ? null : Number(f.get('minGroupSize'))
    if (isNew && category === 'library') {
      body.seats = { prefix: f.get('seatPrefix'), count: Number(f.get('seatCount')), start: 1 }
    }
    onSubmit(body)
  }

  return (
    <form key={space?.id ?? 'new'} onSubmit={submit} className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
      <div className="grid content-start gap-3 sm:grid-cols-2">
        <NamePair label={t('ชื่อพื้นที่')} enLabel={t('ชื่อพื้นที่ภาษาอังกฤษ')} th={space?.name} en={space?.nameEn} className="sm:col-span-2" />
        <Field label={t("ประเภท")} hint={isNew ? t('เปลี่ยนภายหลังไม่ได้') : undefined}>
          <select value={category} disabled={!isNew} onChange={(e) => setCategory(e.target.value)} className={input}>
            {CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
          </select>
        </Field>
        <Field label={t("อาคาร")}>
          <select name="buildingId" required value={buildingId} onChange={(e) => setBuildingId(e.target.value)} className={input}>
            {buildings.map((b) => <option key={b.id} value={b.id}>{placeName(b)}</option>)}
          </select>
        </Field>
        <Field label={t("ชั้น")}>
          <input name="floor" required defaultValue={space?.floor ?? ''} placeholder={t("ชั้น 2")} className={input} maxLength={40} />
        </Field>
        {category === 'library' && isNew && (
          <div className="grid grid-cols-2 gap-3">
            <Field label={t("รหัสนำหน้าที่นั่ง")}>
              <input name="seatPrefix" defaultValue="A" maxLength={4} className={input} />
            </Field>
            <Field label={t("จำนวนที่นั่ง")}>
              <input name="seatCount" type="number" min={1} max={200} required defaultValue={12} className={input} />
            </Field>
          </div>
        )}
        {!isNew && !capacityTyped && (
          <Field label={t("ความจุ")} hint={mode === 'FIXED_SEAT' ? t('เท่ากับจำนวนที่นั่งด้านล่าง') : t('รวมที่นั่งตามหมายเลขและความจุโซน Walk-in ด้านล่าง')}>
            <input value={t`${space.capacity} ที่`} readOnly className={`${input} bg-surface-2 text-ink-muted`} />
          </Field>
        )}
        {capacityTyped && (
          <Field label={category === 'meeting' ? t('ความจุสูงสุด (คน)') : t('ความจุ (คน)')}>
            <input name="capacity" type="number" min={1} max={500} required defaultValue={space?.capacity ?? (category === 'meeting' ? 8 : 20)} className={input} />
          </Field>
        )}
        {category === 'meeting' && (
          <Field label={t("สมาชิกขั้นต่ำ (คน)")} hint={t`0 หรือ 1 = ไม่กำหนดขั้นต่ำ จองแล้วยืนยันทันที · มากกว่านั้นต้องให้เพื่อนสแกน QR เข้าร่วม · เว้นว่าง = ใช้ค่าเริ่มต้นในหน้านโยบาย (ตอนนี้ ${policy.defaultGroupMin} คน)`}>
            <input name="minGroupSize" type="number" min={0} max={50} defaultValue={space?.minGroupSize ?? ''} placeholder={t`ค่าเริ่มต้น ${policy.defaultGroupMin}`} className={input} />
          </Field>
        )}
        <Field label={t("คำอธิบาย")} hint={t("แสดงให้ผู้ใช้เห็นก่อนยืนยันการจอง")} className="sm:col-span-2">
          <textarea name="description" rows={2} defaultValue={space?.description ?? ''} className={`${input} py-2`} maxLength={500} />
        </Field>
      </div>
      {aside}
      </div>
      <div className="grid gap-6 rounded-card border border-border p-4 md:p-5 xl:grid-cols-2">
        <OptionPicker
          legend={t("สิ่งอำนวยความสะดวก")}
          hint={t("แสดงบนการ์ดพื้นที่และในขั้นตอนจอง นักศึกษากรองด้วยรายการเหล่านี้ได้")}
          options={facilityOptions}
          value={amenities}
          onChange={setAmenities}
          labelFor={facilityLabel}
        />
        <OptionPicker
          legend={t("กฎการใช้งาน")}
          hint={t("นักศึกษาเห็นกฎเหล่านี้ก่อนกดยืนยันการจอง")}
          options={ruleOptions}
          value={rules}
          onChange={setRules}
          labelFor={(v) => ruleLabel(v, space)}
        />
      </div>
      <CoordinatePicker
        initial={space}
        ghost={buildingPin}
        ghostLabel={t("ใช้ตำแหน่งอาคาร")}
        references={references}
        blankHint={buildingPin ? t('เว้นว่างเพื่อใช้ตำแหน่งอาคาร (หมุดสีเทา) หรือคลิกบนแผนที่เพื่อปักหมุดของพื้นที่นี้') : t('คลิกบนแผนที่เพื่อปักหมุดพื้นที่นี้')}
      />
      {(coordError || error) && <ErrorState message={coordError || error} />}
      <Button type="submit" icon={isNew ? Plus : Save} busy={busy}>{isNew ? t('เพิ่มพื้นที่') : t('บันทึกพื้นที่')}</Button>
    </form>
  )
}

const MODE_ICON = { FIXED_SEAT: Grid3x3, FREE_SEATING: Users, HYBRID: Shuffle }
const MODE_SWITCH_NOTE = {
  get FIXED_SEAT() { return t('ผู้ใช้ต้องเลือกที่นั่งตามหมายเลข · ต้องมีที่นั่งอย่างน้อย 1 ที่ · โซน Walk-in จะไม่เปิดให้จอง (ข้อมูลโซนยังเก็บไว้)') },
  get FREE_SEATING() { return t('ผู้ใช้จองตามความจุโดยไม่เลือกที่นั่ง · ที่นั่งตามหมายเลขจะไม่เปิดให้จอง (ข้อมูลที่นั่งยังเก็บไว้ เปลี่ยนกลับได้)') },
  get HYBRID() { return t('กำหนดแต่ละโซนด้านล่างเป็นที่นั่งตามหมายเลขหรือ Walk-in พร้อมความจุของโซน') },
}

/** Seating mode of an existing space: FIXED_SEAT / FREE_SEATING / HYBRID (PATCH /api/admin/spaces/:id). */
function SeatingModeSection({ space, refresh, setFlash }) {
  const { busy, error, run } = useAction(refresh, setFlash)
  const current = seatingModeOf(space)
  const [picked, setPicked] = useState(current)
  // A walk-in space without walk-in zones books against one typed capacity.
  const needsCapacity = picked === 'FREE_SEATING' && !space.zones.some((z) => z.capacity > 0)

  async function apply(event) {
    event.preventDefault()
    const body = { seatingMode: picked }
    if (needsCapacity) body.capacity = Number(new FormData(event.currentTarget).get('capacity'))
    await run(() => adminApi.updateSpace(space.id, body), t`เปลี่ยนเป็น${SEATING_MODE_TEXT[picked].label}แล้ว`)
  }

  return (
    <section aria-labelledby="mode-title" className="space-y-4 border-t border-border pt-6">
      <div>
        <h3 id="mode-title" className="text-h3 font-semibold">{t('รูปแบบที่นั่ง · Seating mode')}</h3>
        <p className="text-sm text-ink-muted">{t('กำหนดว่าผู้ใช้เลือกที่นั่งตามหมายเลข เข้าแบบ Walk-in หรือเลือกได้ทั้งสองแบบ')}</p>
      </div>
      <div role="radiogroup" aria-label={t("รูปแบบที่นั่ง")} className="grid gap-3 md:grid-cols-3">
        {SEATING_MODES.map((m) => {
          const Icon = MODE_ICON[m]
          const active = picked === m
          return (
            <button
              key={m}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => setPicked(m)}
              className={`flex min-h-tap items-start gap-3 rounded-card border p-4 text-left transition-colors ${
                active ? 'border-primary bg-primary-soft ring-1 ring-primary' : 'border-border bg-surface hover:border-border-strong'
              }`}
            >
              <Icon className={`mt-0.5 size-5 shrink-0 ${active ? 'text-primary-ink' : 'text-ink-muted'}`} aria-hidden="true" />
              <span className="min-w-0">
                <span className="block font-semibold">{SEATING_MODE_TEXT[m].label}</span>
                <span className="block font-mono text-xs text-ink-subtle">{m}{m === current ? t(' · ใช้อยู่') : ''}</span>
                <span className="mt-1 block text-sm text-ink-muted">{SEATING_MODE_TEXT[m].detail}</span>
              </span>
            </button>
          )
        })}
      </div>
      {picked !== current && (
        <form onSubmit={apply} className="space-y-3 rounded-card border border-border bg-surface-2 p-4">
          <p className="text-sm">
            <span className="font-semibold">{t('เปลี่ยนจาก {0} เป็น {1}', SEATING_MODE_TEXT[current].label, SEATING_MODE_TEXT[picked].label)}</span>
            {t('{0}{1} · เปลี่ยนได้เมื่อไม่มีการจองค้างในพื้นที่นี้', ' · ', MODE_SWITCH_NOTE[picked])}
          </p>
          {needsCapacity && (
            <Field label={t("ความจุ Walk-in (คน)")} className="max-w-[220px]">
              <input name="capacity" type="number" min={1} max={500} required defaultValue={space.capacity} className={input} />
            </Field>
          )}
          <div className="flex flex-wrap gap-2">
            <Button type="submit" icon={Save} busy={busy}>{t('บันทึกรูปแบบที่นั่ง')}</Button>
            <Button variant="ghost" disabled={busy} onClick={() => setPicked(current)}>{t('ยกเลิก')}</Button>
          </div>
        </form>
      )}
      {error && <ErrorState message={error} />}
    </section>
  )
}

/** One zone: name, and (walk-in capable spaces) its kind and walk-in capacity. */
function ZoneCard({ zone, space, mode, busy, run, onDelete, refresh }) {
  const [zoneMode, setZoneMode] = useState(zoneModeOf(zone, mode))
  const seatCount = space.seats.filter((s) => s.zoneId === zone.id).length

  function save(event) {
    event.preventDefault()
    const f = new FormData(event.currentTarget)
    const body = { name: f.get('name') }
    if (mode !== 'FIXED_SEAT') {
      body.seatingMode = zoneMode
      if (zoneMode === 'FREE_SEATING') body.capacity = Number(f.get('capacity'))
    }
    run(() => adminApi.updateZone(zone.id, body), t`บันทึก ${body.name} แล้ว`)
  }

  return (
    <li className="space-y-3 rounded-card border border-border p-4">
      <form onSubmit={save} className="space-y-3">
        <div className="flex gap-2">
          <input name="name" defaultValue={zone.name} aria-label={t("ชื่อโซน")} required maxLength={80} className={input} />
          <Button type="submit" variant="secondary" icon={Save} disabled={busy} className="px-3" aria-label={t`บันทึก ${zone.name}`} />
          <Button variant="danger-ghost" icon={Trash2} disabled={busy} className="px-3" aria-label={t`ลบ ${zone.name}`} onClick={() => onDelete(zone)} />
        </div>
        {mode === 'HYBRID' && (
          <Segmented
            label={t`รูปแบบของ ${zone.name}`}
            value={zoneMode}
            onChange={setZoneMode}
            options={[{ id: 'FIXED_SEAT', label: t('ที่นั่งตามหมายเลข') }, { id: 'FREE_SEATING', label: 'Walk-in' }]}
            className="w-full"
          />
        )}
        {zoneMode === 'FREE_SEATING' && (
          <Field label={t("ความจุ Walk-in (คน)")} hint={zone.capacity ? undefined : t('ใส่ความจุแล้วบันทึก เพื่อเปิดให้จองโซนนี้')}>
            <input name="capacity" type="number" min={1} max={500} required defaultValue={zone.capacity ?? 20} className={input} />
          </Field>
        )}
      </form>
      <p className="text-xs text-ink-subtle">
        {zoneModeOf(zone, mode) === 'FREE_SEATING'
          ? zone.capacity ? t`Walk-in · รับได้ ${zone.capacity} คน · ไม่มีหมายเลขที่นั่ง` : t('Walk-in · ยังไม่กำหนดความจุ (ยังไม่เปิดให้จอง)')
          : t`${seatCount} ที่นั่งในโซนนี้`}
      </p>
      <ImageUploader kind="zones" id={zone.id} imageUrl={zone.imageUrl} label={t("โซน")} onChange={() => refresh()} />
    </li>
  )
}

const ZONE_TEXT = {
  FIXED_SEAT: { get title() { return t('โซนและรูปโซน') }, get body() { return t('ผู้ใช้เลือกโซนก่อนเลือกที่นั่ง และเห็นรูปโซนก่อนยืนยันการจอง') }, get empty() { return t('ยังไม่มีโซน ผู้ใช้จะเห็นทั้งพื้นที่เป็นโซนเดียว') } },
  FREE_SEATING: { get title() { return t('โซน Walk-in') }, get body() { return t('แต่ละโซนมีความจุของตัวเอง ไม่มีหมายเลขที่นั่ง ผู้ใช้เลือกโซนแล้วจองได้ทันที') }, get empty() { return t('ยังไม่มีโซน ผู้ใช้จองตามความจุรวมของพื้นที่') } },
  HYBRID: { get title() { return t('โซนที่นั่งและโซน Walk-in') }, get body() { return t('โซนที่นั่งตามหมายเลขใช้ที่นั่งในตารางด้านล่าง โซน Walk-in ใช้ความจุของโซน') }, get empty() { return t('ยังไม่มีโซน เพิ่มโซน Walk-in อย่างน้อย 1 โซนเพื่อให้ผู้ใช้เลือกเข้าแบบ Walk-in ได้') } },
}

function ZonesSection({ space, refresh, setFlash }) {
  const { busy, error, run } = useAction(refresh, setFlash)
  const [deleting, setDeleting] = useState(null)
  const mode = seatingModeOf(space)
  const [pickMode, setPickMode] = useState('FREE_SEATING')
  const newMode = mode === 'HYBRID' ? pickMode : mode
  const text = ZONE_TEXT[mode]

  async function add(event) {
    event.preventDefault()
    const form = event.currentTarget
    const f = new FormData(form)
    const body = { name: f.get('name'), seatingMode: newMode }
    if (newMode === 'FREE_SEATING') body.capacity = Number(f.get('capacity'))
    const ok = await run(() => adminApi.createZone(space.id, body), newMode === 'FREE_SEATING' ? t('เพิ่มโซน Walk-in แล้ว') : t('เพิ่มโซนแล้ว'))
    if (ok) form.reset()
  }

  return (
    <section aria-labelledby="zones-title" className="space-y-4">
      <div>
        <h3 id="zones-title" className="text-h3 font-semibold">{text.title}</h3>
        <p className="text-sm text-ink-muted">{text.body}</p>
      </div>
      {space.zones.length === 0 && <p className="text-sm text-ink-muted">{text.empty}</p>}
      <ul className="grid gap-4 md:grid-cols-2">
        {space.zones.map((zone) => (
          <ZoneCard
            key={`${zone.id}:${zone.seatingMode}:${zone.capacity}:${mode}`}
            zone={zone}
            space={space}
            mode={mode}
            busy={busy}
            run={run}
            onDelete={setDeleting}
            refresh={refresh}
          />
        ))}
      </ul>
      <form onSubmit={add} className="flex max-w-2xl flex-wrap items-end gap-2">
        {mode === 'HYBRID' && (
          <Segmented
            label={t("รูปแบบโซนใหม่")}
            value={pickMode}
            onChange={setPickMode}
            options={[{ id: 'FIXED_SEAT', label: t('ที่นั่งตามหมายเลข') }, { id: 'FREE_SEATING', label: 'Walk-in' }]}
            className="w-full sm:w-auto"
          />
        )}
        <input
          name="name"
          placeholder={newMode === 'FREE_SEATING' ? t('ชื่อโซน Walk-in เช่น ลานริมสวน') : t('ชื่อโซนใหม่ เช่น โซน C · ริมหน้าต่าง')}
          aria-label={t("ชื่อโซนใหม่")}
          required
          maxLength={80}
          className={`${input} min-w-0 flex-1 basis-56`}
        />
        {newMode === 'FREE_SEATING' && (
          <input name="capacity" type="number" min={1} max={500} required defaultValue={20} aria-label={t("ความจุ Walk-in (คน)")} className={`${input} w-28`} />
        )}
        <Button type="submit" variant="secondary" icon={Plus} busy={busy} className="shrink-0 px-4">
          {newMode === 'FREE_SEATING' ? t('เพิ่มโซน Walk-in') : t('เพิ่มโซน')}
        </Button>
      </form>
      {error && <ErrorState message={error} />}
      {deleting && (
        <ConfirmDialog
          title={t`ลบ ${deleting.name}?`}
          confirmLabel={t("ลบโซน")}
          busy={busy}
          onClose={() => setDeleting(null)}
          onConfirm={async () => {
            await run(() => adminApi.deleteZone(deleting.id), t('ลบโซนแล้ว'))
            setDeleting(null)
          }}
        >
          {zoneModeOf(deleting, mode) === 'FREE_SEATING'
            ? t('ความจุ Walk-in ของโซนนี้จะถูกนำออกจากความจุของพื้นที่ รูปโซนจะถูกลบด้วย')
            : t('ที่นั่งในโซนนี้จะยังอยู่ แต่จะไม่มีโซน รูปโซนจะถูกลบด้วย')}
        </ConfirmDialog>
      )}
    </section>
  )
}

function SeatsSection({ space, refresh, setFlash }) {
  const { busy, error, run } = useAction(refresh, setFlash)
  const mode = seatingModeOf(space)
  // Numbered seats belong to fixed-seat zones (or no zone); walk-in zones have none.
  const seatZones = space.zones.filter((z) => zoneModeOf(z, mode) === 'FIXED_SEAT')
  const zoneName = (id) => space.zones.find((z) => z.id === id)?.name ?? t('ไม่มีโซน')

  async function add(event) {
    event.preventDefault()
    const form = event.currentTarget
    const f = new FormData(form)
    const ok = await run(
      () => adminApi.addSeats(space.id, {
        prefix: f.get('prefix'),
        start: Number(f.get('start')),
        count: Number(f.get('count')),
        zoneId: f.get('zoneId') || null,
      }),
      t('เพิ่มที่นั่งแล้ว'),
    )
    if (ok) form.reset()
  }

  return (
    <section aria-labelledby="seats-title" className="space-y-4">
      <div>
        <h3 id="seats-title" className="text-h3 font-semibold">{t('ที่นั่งตามหมายเลข ({0})', space.seats.length)}</h3>
        <p className="text-sm text-ink-muted">{t('ที่นั่งที่มีประวัติการจองจะถูกเก็บถาวรแทนการลบ เพิ่มรหัสเดิมอีกครั้งเพื่อนำกลับมา')}</p>
      </div>
      <div className="overflow-x-auto rounded-card border border-border">
        <table className="w-full text-left text-sm">
          <thead className="bg-surface-2 text-ink-muted">
            <tr>
              <th scope="col" className="px-4 py-2 font-semibold">{t('ที่นั่ง')}</th>
              <th scope="col" className="px-4 py-2 font-semibold">{t('โซน')}</th>
              <th scope="col" className="px-4 py-2"><span className="sr-only">{t('ลบ')}</span></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {space.seats.map((seat) => (
              <tr key={seat.id}>
                <td className="px-4 py-1.5 font-mono font-semibold">{seat.label}</td>
                <td className="px-4 py-1.5">
                  <select
                    value={seat.zoneId ?? ''}
                    disabled={busy}
                    aria-label={t`โซนของที่นั่ง ${seat.label}`}
                    onChange={(e) => run(() => adminApi.updateSeat(seat.id, { zoneId: e.target.value || null }), t`ย้าย ${seat.label} ไป ${zoneName(Number(e.target.value) || null)}`)}
                    className="min-h-10 rounded-control border border-border-input bg-surface px-2"
                  >
                    <option value="">{t('ไม่มีโซน')}</option>
                    {seatZones.map((z) => <option key={z.id} value={z.id}>{z.name}</option>)}
                    {seat.zoneId && !seatZones.some((z) => z.id === seat.zoneId) && (
                      <option value={seat.zoneId} disabled>{zoneName(seat.zoneId)} (Walk-in)</option>
                    )}
                  </select>
                </td>
                <td className="px-2 py-1.5 text-right">
                  <Button
                    variant="danger-ghost"
                    icon={Trash2}
                    disabled={busy || (mode === 'FIXED_SEAT' && space.seats.length <= 1)}
                    aria-label={t`ลบที่นั่ง ${seat.label}`}
                    className="px-3"
                    onClick={() =>
                      run(() => adminApi.deleteSeat(seat.id), (r) => (r?.retired ? t`เก็บ ${seat.label} ถาวรแล้ว (มีประวัติการจอง)` : t`ลบ ${seat.label} แล้ว`))
                    }
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <form onSubmit={add} className="grid max-w-2xl grid-cols-2 items-end gap-3 sm:grid-cols-[1fr_1fr_1fr_1.5fr_auto]">
        <Field label={t("รหัสนำหน้า")}><input name="prefix" defaultValue={space.seats[0]?.label.replace(/\d+$/, '') ?? 'A'} maxLength={4} className={input} /></Field>
        <Field label={t("เริ่มที่เลข")}><input name="start" type="number" min={0} max={999} required defaultValue={space.seats.length + 1} className={input} /></Field>
        <Field label={t("จำนวน")}><input name="count" type="number" min={1} max={200} required defaultValue={1} className={input} /></Field>
        <Field label={t("โซน")}>
          <select name="zoneId" className={input}>
            <option value="">{t('ไม่มีโซน')}</option>
            {seatZones.map((z) => <option key={z.id} value={z.id}>{z.name}</option>)}
          </select>
        </Field>
        <Button type="submit" variant="secondary" icon={Plus} busy={busy} className="col-span-2 px-4 sm:col-span-1">{t('เพิ่ม')}</Button>
      </form>
      {error && <ErrorState message={error} />}
    </section>
  )
}

function SpaceEditor({ space, buildings, defaultBuildingId, refresh, setFlash, onCreated, onDeleted, onOpenBuilding }) {
  const { busy, error, run } = useAction(refresh, setFlash)
  const [confirming, setConfirming] = useState(false)
  const isNew = !space
  // New areas: the classic form, or the seating-layout builder (fixed seats / free seating / hybrid).
  const [createMode, setCreateMode] = useState('layout')
  const owner = buildings.find((b) => b.id === (space?.buildingId ?? defaultBuildingId))
  const live = owner?.hours ? liveStatus(owner.hours) : null

  async function save(body) {
    if (isNew) {
      const created = await run(() => adminApi.createSpace(body), t('เพิ่มพื้นที่แล้ว · อัปโหลดรูปพื้นที่ได้เลย'))
      if (created) onCreated(created.id)
    } else {
      await run(() => adminApi.updateSpace(space.id, body), t('บันทึกพื้นที่แล้ว'))
    }
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-h2 font-semibold text-balance break-words">{isNew ? t('เพิ่มพื้นที่อ่านหนังสือ') : placeName(space)}</h2>
        {!isNew && <Badge>{categoryLabel(space.category)}</Badge>}
      </div>
      {owner && (
        <p className="flex flex-wrap items-center gap-2 text-sm text-ink-muted">
          <CalendarClock className="size-4" aria-hidden="true" />
          {t('เวลาเปิด–ปิดตามอาคาร {0}', placeName(owner))}
          <OpenStatusBadge live={live} />
          <button type="button" onClick={() => onOpenBuilding(owner.id)} className="min-h-tap font-semibold text-primary-ink underline underline-offset-4">
            {t('แก้เวลาเปิด–ปิด')}
          </button>
        </p>
      )}
      {isNew && (
        <Segmented
          label={t("วิธีสร้างพื้นที่")}
          value={createMode}
          onChange={setCreateMode}
          options={[{ id: 'layout', label: t('ตั้งค่าที่นั่ง') }, { id: 'form', label: t('ฟอร์มพื้นฐาน') }]}
        />
      )}
      {isNew && createMode === 'layout' ? (
        <AdminSpaceConfig
          key={defaultBuildingId}
          buildingId={defaultBuildingId}
          onSubmit={async (config) => {
            // Partial saves (space made, a later zone failed) still show up in the tree.
            try {
              return await applySpaceConfig(config)
            } finally {
              refresh()
            }
          }}
          onSaved={(result) => {
            setFlash(t('เพิ่มพื้นที่แล้ว · อัปโหลดรูปพื้นที่ได้เลย'))
            onCreated(result.spaceId)
          }}
        />
      ) : (
      <SpaceForm
        space={space}
        buildings={buildings}
        defaultBuildingId={defaultBuildingId}
        busy={busy}
        error={error}
        onSubmit={save}
        aside={!isNew && (
          <section aria-label={t("รูปพื้นที่")} className="space-y-2">
            <h3 className="text-sm font-semibold">{t('รูปพื้นที่')}</h3>
            <ImageUploader kind="spaces" id={space.id} imageUrl={space.imageUrl} label={t("พื้นที่")} onChange={() => refresh()} />
          </section>
        )}
      />
      )}
      {!isNew && space.category !== 'meeting' && (
        <>
          <SeatingModeSection key={`${space.id}:${seatingModeOf(space)}`} space={space} refresh={refresh} setFlash={setFlash} />
          <ZonesSection space={space} refresh={refresh} setFlash={setFlash} />
          {usesSeats(seatingModeOf(space)) && <SeatsSection space={space} refresh={refresh} setFlash={setFlash} />}
        </>
      )}
      {!isNew && (
        <div className="border-t border-border pt-6">
          <Button variant="danger-ghost" icon={Trash2} onClick={() => setConfirming(true)}>{t('ลบพื้นที่นี้')}</Button>
        </div>
      )}
      {confirming && (
        <ConfirmDialog
          title={t`ลบ ${placeName(space)}?`}
          confirmLabel={t("ลบพื้นที่")}
          busy={busy}
          onClose={() => setConfirming(false)}
          onConfirm={async () => {
            const result = await run(() => adminApi.deleteSpace(space.id), (r) => (r?.archived ? t('เก็บพื้นที่ถาวรแล้ว (มีประวัติการจอง)') : t('ลบพื้นที่แล้ว')))
            setConfirming(false)
            if (result) onDeleted()
          }}
        >
          {t('ผู้ใช้จะจองพื้นที่นี้ไม่ได้อีก ถ้ามีประวัติการจอง ระบบจะเก็บถาวรแทนการลบ (ลบไม่ได้หากยังมีการจองที่ใช้งานอยู่)')}
        </ConfirmDialog>
      )}
    </div>
  )
}

/* ---------------- campus status: KPIs, filters, bulk maintenance ---------------- */

const STATUS_FILTERS = [
  { id: 'all', get label() { return t('ทั้งหมด') } },
  { id: 'open', get label() { return t('เปิดอยู่') }, icon: DoorOpen, tone: 'text-success' },
  { id: 'closed', get label() { return t('ปิดอยู่') }, icon: CalendarClock, tone: 'text-ink-muted' },
  { id: 'maintenance', get label() { return t('ปิดปรับปรุง') }, icon: Wrench, tone: 'text-danger' },
]

/** 'open' (incl. closing soon) | 'closed' | 'maintenance' for a building right now. */
function statusKey(live) {
  if (live.day?.status === 'maintenance') return 'maintenance'
  return live.state === 'closed' ? 'closed' : 'open'
}

function StatusStrip({ counts, filter, onFilter }) {
  return (
    <div role="group" aria-label={t("กรองอาคารตามสถานะ")} className="grid grid-cols-2 gap-2 sm:grid-cols-4">
      {STATUS_FILTERS.map((f) => {
        const active = filter === f.id
        const Icon = f.icon
        return (
          <button
            key={f.id}
            type="button"
            aria-pressed={active}
            aria-label={t`${f.label} ${counts[f.id]} อาคาร`}
            onClick={() => onFilter(f.id)}
            className={`flex min-h-tap items-center gap-3 rounded-control border px-3 py-2.5 text-left transition-colors ${
              active ? 'border-primary bg-primary-soft' : 'border-border bg-surface hover:border-border-strong'
            }`}
          >
            {Icon && <Icon className={`size-5 shrink-0 ${f.tone}`} aria-hidden="true" />}
            <span className="min-w-0 flex-1 text-sm font-medium">{f.label}</span>
            <span className="text-xl font-bold tabular">{counts[f.id]}</span>
          </button>
        )
      })}
    </div>
  )
}

function BulkBar({ ids, buildings, onDone, onClear, refresh, setFlash }) {
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [conflict, setConflict] = useState(null) // { on, message }
  // Cancelling students' bookings is opt-in: the admin ticks it knowingly in the conflict dialog.
  const [cancelAffected, setCancelAffected] = useState(false)
  const [confirmClose, setConfirmClose] = useState(false)
  const names = buildings.filter((b) => ids.includes(b.id)).map((b) => placeName(b))

  async function apply(on, opts = {}) {
    if (on && !note.trim()) return setError(t('ใส่เหตุผลที่ปิด นักศึกษาจะเห็นข้อความนี้'))
    setBusy(true)
    setError('')
    try {
      const r = await adminApi.setMaintenance(ids, on, note.trim(), opts)
      await refresh()
      setFlash(t`${on ? t('ปิดปรับปรุง') : t('เปิดให้บริการ')} ${ids.length} อาคารแล้ว${r.cancelled ? t` · ยกเลิกการจอง ${r.cancelled} รายการ` : ''}`)
      setConflict(null)
      setConfirmClose(false)
      onDone()
    } catch (err) {
      setConfirmClose(false)
      if (err.status === 409 && !opts.acknowledgeConflicts) setConflict({ on, message: err.message })
      else setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="card space-y-3 p-4" role="region" aria-label={t("จัดการหลายอาคาร")}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-semibold">{t('เลือก {0} อาคาร:', ids.length)} <span className="font-normal text-ink-muted">{names.join(', ')}</span></p>
        <Button variant="ghost" className="min-h-9 px-3 text-sm" onClick={onClear}>{t('ล้างที่เลือก')}</Button>
      </div>
      <div className="flex flex-wrap items-end gap-2">
        <label className="block min-w-[240px] flex-1 space-y-1.5">
          <span className="text-sm font-medium">{t('เหตุผลที่ปิด (นักศึกษาเห็นข้อความนี้)')}</span>
          <input value={note} onChange={(e) => { setNote(e.target.value); setError('') }} maxLength={120} placeholder={t("เช่น ไฟฟ้าขัดข้อง · ปิดซ่อมระบบปรับอากาศ")} className={input} />
        </label>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3">
        <Button variant="secondary" icon={DoorOpen} disabled={busy} onClick={() => apply(false)}>{t('เปิดให้บริการอีกครั้ง')}</Button>
        <Button
          variant="danger"
          icon={Wrench}
          disabled={busy}
          onClick={() => {
            setError(note.trim() ? '' : t('ใส่เหตุผลที่ปิด นักศึกษาจะเห็นข้อความนี้'))
            setConfirmClose(Boolean(note.trim()))
          }}
        >
          {t('ปิดปรับปรุง…')}
        </Button>
      </div>
      {confirmClose && !conflict && (
        <ConfirmDialog
          title={t`ปิดปรับปรุง ${ids.length} อาคาร?`}
          confirmLabel={t("ปิดปรับปรุง")}
          busy={busy}
          onClose={() => setConfirmClose(false)}
          onConfirm={() => apply(true)}
        >
          <p>{t('{0} จะไม่รับจองใหม่จนกว่าจะเปิดอีกครั้ง นักศึกษาจะเห็นเหตุผล: “{1}”', names.join(', '), note.trim())}</p>
        </ConfirmDialog>
      )}
      {error && <ErrorState message={error} />}
      {conflict && (
        <ConfirmDialog
          title={t("มีนักศึกษาจองไว้แล้ว")}
          confirmLabel={cancelAffected ? t('ปิดและยกเลิกการจอง') : t('ปิดโดยคงการจองไว้')}
          busy={busy}
          onClose={() => setConflict(null)}
          onConfirm={() => apply(conflict.on, { acknowledgeConflicts: true, cancelAffected })}
        >
          <p>{conflict.message}</p>
          <label className="flex min-h-tap items-center gap-2 font-medium text-ink">
            <input type="checkbox" checked={cancelAffected} onChange={(e) => setCancelAffected(e.target.checked)} className="size-5 accent-primary" />
            {t('ยกเลิกการจองที่ได้รับผลกระทบทันที (ไม่หักคะแนนผู้จอง)')}
          </label>
        </ConfirmDialog>
      )}
    </div>
  )
}

/* ---------------- page ---------------- */

export default function ManageSpacesPage() {
  const [catalog, setCatalog] = useState(null)
  const [loadError, setLoadError] = useState('')
  const [selected, setSelected] = useState(null) // { type: 'building' | 'space' | 'new-building' | 'new-space', id }
  const [flash, setFlash] = useState('')
  const [filter, setFilter] = useState('all')
  const [bulk, setBulk] = useState(false)
  const [picked, setPicked] = useState([])
  const now = useNow(60_000)
  const editorRef = useRef(null)

  // Phones stack the editor under the whole building tree: jump to it when an item is picked.
  useEffect(() => {
    if (!selected || !window.matchMedia('(max-width: 767px)').matches) return
    editorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [selected])

  const refresh = useCallback(
    () =>
      adminApi.getCatalog().then(
        (data) => {
          setCatalog(data)
          setLoadError('')
        },
        (err) => setLoadError(err.message),
      ),
    [],
  )
  useEffect(() => {
    refresh()
  }, [refresh])
  useEffect(() => {
    if (!flash) return undefined
    const timer = setTimeout(() => setFlash(''), 4000)
    return () => clearTimeout(timer)
  }, [flash])

  const allBuildings = useMemo(
    () => (catalog?.buildings ?? []).map((b) => {
      const live = liveStatus(b.hours, now)
      return { ...b, live, statusKey: statusKey(live) }
    }),
    [catalog, now],
  )
  const counts = useMemo(() => {
    const c = { all: allBuildings.length, open: 0, closed: 0, maintenance: 0 }
    for (const b of allBuildings) c[b.statusKey] += 1
    return c
  }, [allBuildings])
  const buildings = filter === 'all' ? allBuildings : allBuildings.filter((b) => b.statusKey === filter)
  const spaces = catalog?.spaces ?? []
  const togglePick = (id) => setPicked((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]))
  const current = selected ?? (buildings[0] ? { type: 'building', id: buildings[0].id } : { type: 'new-building' })
  const building = current.type === 'building' ? allBuildings.find((b) => b.id === current.id) : null
  const space = current.type === 'space' ? spaces.find((s) => s.id === current.id) : null

  const row = (active) =>
    `flex min-h-tap w-full items-center gap-2 rounded-control px-3 py-1.5 text-left text-[15px] transition-colors ${
      active ? 'bg-primary-soft font-semibold text-primary-soft-ink' : 'text-ink hover:bg-surface-2'
    }`

  return (
    <div className="mx-auto max-w-[1400px] space-y-6">
      <PageHeader
        title={t("จัดการพื้นที่")}
        description={t("อาคาร พื้นที่อ่านหนังสือ โซน ที่นั่ง และรูปอ้างอิงที่ผู้ใช้เห็นก่อนยืนยันการจอง")}
        actions={
          <>
            <Button icon={ListChecks} variant={bulk ? 'primary' : 'secondary'} aria-pressed={bulk} onClick={() => { setBulk(!bulk); setPicked([]) }}>
              {t('เลือกหลายอาคาร')}
            </Button>
            <Button icon={Plus} variant="secondary" onClick={() => setSelected({ type: 'new-building' })}>{t('เพิ่มอาคาร')}</Button>
          </>
        }
      />
      {catalog && <StatusStrip counts={counts} filter={filter} onFilter={setFilter} />}
      {bulk && picked.length > 0 && (
        <BulkBar ids={picked} buildings={allBuildings} refresh={refresh} setFlash={setFlash} onClear={() => setPicked([])} onDone={() => setPicked([])} />
      )}
      <p role="status" aria-live="polite" className={flash ? 'rounded-control bg-crowd-low-soft px-4 py-3 text-sm font-medium text-crowd-low-ink' : 'sr-only'}>
        {t(flash)}
      </p>
      {loadError && <ErrorState message={loadError} onRetry={refresh} />}

      {!catalog && !loadError ? (
        <div className="grid grid-cols-[minmax(0,1fr)] gap-6 md:grid-cols-[280px_1fr]"><Skeleton className="h-96" /><Skeleton className="h-96" /></div>
      ) : catalog && (
        <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 md:grid-cols-[280px_minmax(0,1fr)]">
          <nav aria-label={t("อาคารและพื้นที่")} className="card p-3 md:sticky md:top-[calc(var(--spacing-topbar)+16px)]">
            {allBuildings.length === 0 && (
              <EmptyState icon={Building2} title={t("ยังไม่มีอาคาร")}>{t('เริ่มจากเพิ่มอาคาร แล้วเพิ่มพื้นที่ในอาคารนั้น')}</EmptyState>
            )}
            {allBuildings.length > 0 && buildings.length === 0 && (
              <EmptyState icon={Building2} title={t("ไม่มีอาคารในสถานะนี้")} action={<Button variant="ghost" onClick={() => setFilter('all')}>{t('แสดงทั้งหมด')}</Button>} />
            )}
            <ul className="space-y-1">
              {buildings.map((b) => (
                <li key={b.id}>
                  <div className="flex items-center gap-1">
                    {bulk && (
                      <input
                        type="checkbox"
                        aria-label={t`เลือก ${placeName(b)}`}
                        checked={picked.includes(b.id)}
                        onChange={() => togglePick(b.id)}
                        className="ml-1 size-5 shrink-0 accent-primary"
                      />
                    )}
                    <button type="button" className={row(current.type === 'building' && current.id === b.id)} onClick={() => setSelected({ type: 'building', id: b.id })}>
                      <Building2 className="size-4 shrink-0" aria-hidden="true" />
                      <NameLines x={b} />
                      <OpenStatusBadge live={b.live} compact className="h-5 px-2 text-xs" />
                    </button>
                  </div>
                  <ul className="ml-4 space-y-0.5 border-l border-border pl-2">
                    {spaces.filter((s) => s.buildingId === b.id).map((s) => (
                      <li key={s.id}>
                        <button type="button" className={`${row(current.type === 'space' && current.id === s.id)} text-sm`} onClick={() => setSelected({ type: 'space', id: s.id })}>
                          <ChevronRight className="size-3.5 shrink-0" aria-hidden="true" />
                          <NameLines x={s} />
                        </button>
                      </li>
                    ))}
                    <li>
                      <button type="button" className={`${row(current.type === 'new-space' && current.id === b.id)} text-sm text-primary-ink`} onClick={() => setSelected({ type: 'new-space', id: b.id })}>
                        <Plus className="size-3.5 shrink-0" aria-hidden="true" /> {t('เพิ่มพื้นที่')}
                      </button>
                    </li>
                  </ul>
                </li>
              ))}
            </ul>
          </nav>

          <div ref={editorRef} className="card min-w-0 scroll-mt-24 p-5 md:p-6">
            {(current.type === 'building' && building) || current.type === 'new-building' ? (
              <BuildingEditor
                key={building?.id ?? 'new'}
                building={building}
                buildings={buildings}
                refresh={refresh}
                setFlash={setFlash}
                onCreated={(id) => setSelected({ type: 'building', id })}
                onDeleted={() => setSelected(null)}
              />
            ) : (current.type === 'space' && space) || current.type === 'new-space' ? (
              <SpaceEditor
                key={space?.id ?? `new-${current.id}`}
                space={space}
                buildings={buildings}
                defaultBuildingId={space?.buildingId ?? current.id}
                refresh={refresh}
                setFlash={setFlash}
                onCreated={(id) => setSelected({ type: 'space', id })}
                onDeleted={() => setSelected(null)}
                onOpenBuilding={(id) => setSelected({ type: 'building', id })}
              />
            ) : (
              <Callout tone="neutral">{t('เลือกอาคารหรือพื้นที่จากรายการด้านซ้าย')}</Callout>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
