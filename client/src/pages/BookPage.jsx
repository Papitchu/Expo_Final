import { Gauge, Map, Search, SearchX, User, Users, X } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import BookingDrawer from '../components/BookingDrawer.jsx'
import { CrossLinkBanner } from '../components/CrossLinkCard.jsx'
import { Chip, EmptyState, ErrorState, PageHeader, Segmented, Skeleton } from '../components/ui.jsx'
import VenuePhotoCard from '../components/VenuePhotoCard.jsx'
import { useCredit } from '../context/bookings.js'
import { useGeolocation } from '../hooks/useGeolocation.js'
import { useNow } from '../hooks/useNow.js'
import { usePolling } from '../hooks/usePolling.js'
import { TIER_TEXT } from '../services/policy.js'
import { listSpaces } from '../services/spaces.js'
import { AMENITY_FILTERS, facilitySearchText, matchesAmenity } from '../utils/amenities.js'
import { haversine } from '../utils/distance.js'
import { liveStatus } from '../i18n/shared.js'
import { t } from '../i18n/index.js'
import { nameSearchText } from '../i18n/names.js'

const LIVE_REFRESH_MS = 20_000
const TYPES = [
  { id: '', get label() { return t('ทั้งหมด') } },
  { id: 'library', get label() { return t('ห้องสมุด') } },
  { id: 'coworking', label: 'Co-working' },
  { id: 'meeting', get label() { return t('ห้องประชุมกลุ่ม') } },
]

// Who's going decides the space type more clearly than the category names do.
const PARTIES = [
  { id: 'solo', icon: User, get title() { return t('ไปคนเดียว') }, get hint() { return t('ห้องสมุด · Co-working') } },
  { id: 'group', icon: Users, get title() { return t('ไปเป็นกลุ่ม') }, get hint() { return t('ห้องประชุมกลุ่ม · ชวนเพื่อนด้วย QR') } },
]

function matchesQuery(space, query) {
  if (!query) return true
  // Thai and English names both match, whichever language is showing.
  const text = [nameSearchText(space), space.floor, t(space.floor), facilitySearchText(space)].join(' ').toLocaleLowerCase()
  return text.includes(query.toLocaleLowerCase())
}

export default function BookPage() {
  const [params, setParams] = useSearchParams()
  const { data: spaces, error, loading, refresh } = usePolling(listSpaces, LIVE_REFRESH_MS)
  const geo = useGeolocation()
  const { credit } = useCredit()
  const now = useNow(60_000)

  const type = params.get('type') ?? ''
  const party = type === 'meeting' ? 'group' : params.get('party') === 'solo' || type ? 'solo' : ''
  const query = params.get('q') ?? ''
  const openId = params.get('space')
  const [amenities, setAmenities] = useState([])
  const [sort, setSort] = useState('room')

  function setParam(key, value) {
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        if (value) next.set(key, value)
        else next.delete(key)
        return next
      },
      { replace: key === 'q' || (key === 'space' && !value) },
    )
  }

  const visible = useMemo(() => {
    const origin = geo.status === 'ok' ? geo.coords : null
    const rows = (spaces ?? [])
      .map((s) => ({ ...s, distance: origin ? haversine(origin, s) : null }))
      .filter((s) => !type || s.category === type)
      .filter((s) => party !== 'solo' || s.category !== 'meeting')
      .filter((s) => matchesQuery(s, query.trim()))
      .filter((s) => amenities.every((a) => matchesAmenity(s, a)))
    return rows.sort((a, b) =>
      sort === 'near' && origin ? a.distance - b.distance : a.density - b.density || b.capacity - a.capacity,
    )
  }, [spaces, geo.status, geo.coords, type, party, query, amenities, sort])

  const openSpace = openId ? spaces?.find((s) => s.id === openId) : null
  const filtersOn = Boolean(type || party || query || amenities.length)

  function choosePartySize(id) {
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        next.delete('type')
        next.delete('party')
        if (id === 'group') next.set('type', 'meeting')
        if (id === 'solo') next.set('party', 'solo')
        return next
      },
      { replace: true },
    )
  }

  function toggleAmenity(id) {
    setAmenities((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]))
  }
  function clearAll() {
    setAmenities([])
    setParams({}, { replace: true })
  }

  return (
    <div className="mx-auto max-w-content space-y-8 px-4 py-6 md:px-6 md:py-10 xl:px-8">
      <PageHeader title={t("จองที่นั่ง")} description={t("เลือกพื้นที่จากความว่างและสิ่งอำนวยความสะดวก แล้วจองที่นั่งได้ใน 3 ขั้น")} />

      <section aria-label={t("ค้นหาและตัวกรอง")} className="space-y-4">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-ink-subtle" aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(e) => setParam('q', e.target.value)}
            placeholder={t("ค้นหาชื่อพื้นที่ อาคาร หรือสิ่งอำนวยความสะดวก")}
            aria-label={t("ค้นหาพื้นที่")}
            className="h-12 w-full rounded-control border border-border-input bg-surface pr-12 pl-12 text-base shadow-xs placeholder:text-ink-subtle focus:border-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
          />
          {query && (
            <button
              type="button"
              onClick={() => setParam('q', '')}
              aria-label={t("ล้างคำค้นหา")}
              className="absolute top-1/2 right-1 grid size-11 -translate-y-1/2 place-items-center rounded-control text-ink-subtle hover:text-ink"
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          )}
        </div>

        <div role="radiogroup" aria-label={t("ไปกี่คน")} className="grid gap-2 sm:grid-cols-2">
          {PARTIES.map((p) => {
            const active = party === p.id
            const Icon = p.icon
            return (
              <button
                key={p.id}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => choosePartySize(active ? '' : p.id)}
                className={`flex min-h-16 items-center gap-3 rounded-card border px-4 py-3 text-left transition-colors ${
                  active ? 'border-primary bg-primary-soft ring-1 ring-primary' : 'border-border bg-surface hover:border-border-strong'
                }`}
              >
                <span className={`grid size-10 shrink-0 place-items-center rounded-full ${active ? 'bg-primary text-on-primary' : 'bg-surface-2 text-ink-muted'}`}>
                  <Icon className="size-5" aria-hidden="true" />
                </span>
                <span className="min-w-0">
                  <span className="block font-semibold text-ink">{p.title}</span>
                  <span className="block text-sm text-ink-muted">{p.hint}</span>
                </span>
              </button>
            )
          })}
        </div>

        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          {party === 'solo' && (
            <div className="no-scrollbar -mx-4 overflow-x-auto px-4 md:mx-0 md:px-0">
              <Segmented
                label={t("ประเภทพื้นที่")}
                options={TYPES.filter((ty) => ty.id !== 'meeting')}
                value={type}
                onChange={(v) => (v ? setParam('type', v) : choosePartySize('solo'))}
              />
            </div>
          )}
          <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 md:mx-0 md:flex-wrap md:px-0 md:pb-0" role="group" aria-label={t("สิ่งอำนวยความสะดวก")}>
            {AMENITY_FILTERS.map((f) => (
              <Chip key={f.id} icon={f.icon} selected={amenities.includes(f.id)} onClick={() => toggleAmenity(f.id)}>
                {f.label}
              </Chip>
            ))}
          </div>
        </div>
      </section>

      <section aria-labelledby="results-title" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="results-title" className="text-sm text-ink-muted" aria-live="polite">
            {spaces ? (
              <>
                {t('พบ')} <strong className="font-semibold text-ink tabular">{visible.length}</strong> {t('พื้นที่')}
                {filtersOn && (
                  <button type="button" onClick={clearAll} className="ml-3 font-semibold text-primary-ink underline-offset-4 hover:underline">
                    {t('ล้างตัวกรอง')}
                  </button>
                )}
              </>
            ) : (
              t('กำลังโหลดพื้นที่…')
            )}
          </h2>
          <label className="flex items-center gap-2 text-sm text-ink-muted">
            {t('เรียงตาม')}
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value)}
              className="min-h-10 rounded-control border border-border-input bg-surface px-3 text-ink"
            >
              <option value="room">{open ? t('ว่างมากที่สุด') : t('จุคนได้มากที่สุด')}</option>
              <option value="near" disabled={geo.status !== 'ok'}>
                {t('ใกล้ที่สุด')}{geo.status !== 'ok' ? t(' (ต้องเปิดตำแหน่ง)') : ''}
              </option>
            </select>
          </label>
        </div>

        {error && <ErrorState message={error.message} onRetry={refresh} />}

        <ul className="grid gap-4 md:grid-cols-2 md:gap-6 xl:grid-cols-3">
          {loading && !spaces &&
            [0, 1, 2].map((i) => (
              <li key={i} className="card overflow-hidden">
                <Skeleton className="aspect-[16/10] rounded-none" />
                <div className="space-y-3 p-5">
                  <Skeleton className="h-6 w-2/3" />
                  <Skeleton className="h-4 w-1/2" />
                  <Skeleton className="h-11" />
                </div>
              </li>
            ))}
          {visible.map((s) => (
            <li key={s.id}>
              <VenuePhotoCard space={s} live={liveStatus(s.hours, now)} onChoose={(sp) => setParam('space', sp.id)} />
            </li>
          ))}
        </ul>

        {spaces && !visible.length && (
          <div className="card">
            <EmptyState icon={SearchX} title={t("ไม่พบพื้นที่ตามเงื่อนไข")} action={<button type="button" onClick={clearAll} className="font-semibold text-primary-ink">{t('ล้างตัวกรองทั้งหมด')}</button>}>
              {t('ลองลดตัวกรองหรือค้นหาด้วยชื่ออาคาร')}
            </EmptyState>
          </div>
        )}
      </section>

      <CrossLinkBanner
        items={[
          credit && {
            to: '/my-bookings#credit',
            icon: Gauge,
            title: t('คะแนนเครดิตของคุณ'),
            value: `${credit.score}/100 · ${TIER_TEXT[credit.tier].label}`,
            description: TIER_TEXT[credit.tier].detail,
          },
          { to: '/', icon: Map, title: t('ยังไม่แน่ใจว่าไปที่ไหนดี?'), value: t('ดูแผนที่ความหนาแน่นสด') },
        ].filter(Boolean)}
      />

      {openSpace && <BookingDrawer key={openSpace.id} space={openSpace} onClose={() => setParam('space', '')} />}
    </div>
  )
}
