// Dependency-free charts for the admin analytics page (plain HTML/CSS bars, no chart library).
// Every chart keeps its values reachable without colour or hover: direct labels, a legend with
// numbers, and a data table behind a <details> toggle.
import { useState } from 'react'
import { CrowdGlyph } from './CrowdBadge.jsx'
import { crowdLevel } from '../utils/density.js'
import { categoryLabel } from '../utils/format.js'
import { locale, t } from '../i18n/index.js'
import { buildingName, placeName } from '../i18n/names.js'

const LEVEL_FILL = { low: 'bg-chart-good', moderate: 'bg-chart-warn', high: 'bg-chart-bad' }
const hh = (h) => `${String(h).padStart(2, '0')}:00`
const hourRange = (h) => `${hh(h)}–${hh(h + 1)}`
const pctText = (v) => (v == null ? '–' : `${v}%`)

function DataTable({ caption, head, rows }) {
  return (
    <details className="mt-4 text-sm">
      <summary className="inline-flex min-h-tap cursor-pointer items-center font-semibold text-primary-ink">{t('ดูข้อมูลเป็นตาราง')}</summary>
      <div className="mt-2 overflow-x-auto">
        <table className="w-full text-left tabular">
          <caption className="sr-only">{caption}</caption>
          <thead>
            <tr className="border-b border-border text-ink-muted">
              {head.map((h, i) => <th key={i} scope="col" className={`py-1.5 pr-4 font-medium ${i ? 'text-right' : ''}`}>{h}</th>)}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i} className="border-b border-border last:border-0">
                {r.map((c, j) => j === 0
                  ? <th key={j} scope="row" className="py-1.5 pr-4 font-normal">{c}</th>
                  : <td key={j} className="py-1.5 pr-4 text-right">{c}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  )
}

/* ---------------- hourly occupancy (columns, 08:00–20:00) ---------------- */

const TICKS = [0, 50, 80, 100]

export function HourlyOccupancyChart({ hourly }) {
  const [active, setActive] = useState(null)
  const known = hourly.filter((h) => h.value != null)
  const peak = known.reduce((best, h) => (best == null || h.value > best.value ? h : best), null)
  const caption = t('ความหนาแน่นเฉลี่ยรายชั่วโมง 08:00–20:00')

  return (
    <figure className="m-0">
      <p className="mb-4 text-sm text-ink-muted">
        {peak && peak.value > 0
          ? t`ช่วงที่หนาแน่นที่สุด ${hourRange(peak.hour)} · เฉลี่ย ${peak.value}%`
          : t('ยังไม่มีการเช็กอินในช่วงนี้')}
      </p>
      <div className="grid grid-cols-[2.25rem_minmax(0,1fr)] gap-x-2" onKeyDown={(e) => e.key === 'Escape' && setActive(null)}>
        {/* y axis */}
        <div className="relative h-56 text-right text-xs text-ink-subtle tabular" aria-hidden="true">
          {TICKS.map((v) => (
            <span key={v} className="absolute right-0 translate-y-1/2 leading-none" style={{ bottom: `${v}%` }}>{v}%</span>
          ))}
        </div>
        {/* plot */}
        <div className="relative h-56">
          {TICKS.map((v) => (
            <span
              key={v}
              aria-hidden="true"
              className={`pointer-events-none absolute inset-x-0 ${v === 50 || v === 80 ? 'border-t-[1.5px] border-dashed border-ink-subtle/70' : 'border-t border-border'}`}
              style={{ bottom: `${v}%` }}
            />
          ))}
          <ul className="absolute inset-0 flex" aria-label={caption}>
            {hourly.map((h, i) => {
              const level = h.value == null ? null : crowdLevel(h.value / 100)
              const open = active === i
              const align = i < 2 ? 'left-0' : i > hourly.length - 3 ? 'right-0' : 'left-1/2 -translate-x-1/2'
              return (
                <li key={h.hour} className="relative flex flex-1 justify-center">
                  <button
                    type="button"
                    className="group relative flex h-full w-full items-end justify-center rounded-[4px] outline-offset-0 hover:bg-surface-2/60"
                    aria-label={h.value == null
                      ? t`${hourRange(h.hour)} ไม่เปิด`
                      : t`${hourRange(h.hour)} ความหนาแน่น ${h.value}% (${level.label}) · เช็กอิน ${h.used} จาก ${h.places} ที่`}
                    aria-expanded={open}
                    onPointerEnter={() => setActive(i)}
                    onPointerLeave={() => setActive((a) => (a === i ? null : a))}
                    onFocus={() => setActive(i)}
                    onBlur={() => setActive((a) => (a === i ? null : a))}
                    onClick={() => setActive(i)}
                  >
                    {h.value == null ? (
                      <span className="mb-1 text-xs text-ink-subtle" aria-hidden="true">–</span>
                    ) : (
                      <span
                        aria-hidden="true"
                        className={`block w-[70%] max-w-6 rounded-t-[4px] ${LEVEL_FILL[level.level]}`}
                        style={{ height: h.value ? `max(${h.value}%, 2px)` : 0 }}
                      />
                    )}
                    {peak === h && h.value > 0 && !open && (
                      <span aria-hidden="true" className="absolute left-1/2 -translate-x-1/2 text-xs font-semibold tabular" style={{ bottom: `calc(${h.value}% + 4px)` }}>
                        {h.value}%
                      </span>
                    )}
                  </button>
                  {open && (
                    <div
                      role="tooltip"
                      className={`pointer-events-none absolute z-10 w-max max-w-[13rem] rounded-control border border-border bg-surface px-3 py-2 text-left text-xs shadow-raised ${align}`}
                      style={{ bottom: `calc(${Math.min(h.value ?? 0, 70)}% + 12px)` }}
                    >
                      <p className="font-semibold tabular text-ink">{hourRange(h.hour)}</p>
                      {h.value == null ? (
                        <p className="text-ink-muted">{t('ไม่เปิดในช่วงนี้')}</p>
                      ) : (
                        <>
                          <p className="mt-0.5 flex items-center gap-1.5 text-sm font-bold tabular text-ink">
                            <CrowdGlyph level={level.level} size={12} /> {h.value}% <span className="font-medium text-ink-muted">{level.label}</span>
                          </p>
                          <p className="text-ink-muted tabular">{t`เช็กอิน ${h.used} จาก ${h.places} ที่`}</p>
                        </>
                      )}
                    </div>
                  )}
                </li>
              )
            })}
          </ul>
        </div>
        {/* x axis */}
        <span aria-hidden="true" />
        <div className="mt-1.5 flex text-xs text-ink-subtle tabular" aria-hidden="true">
          {hourly.map((h) => <span key={h.hour} className="flex-1 text-center">{String(h.hour).padStart(2, '0')}</span>)}
        </div>
      </div>
      <figcaption className="sr-only">{caption}</figcaption>
      <DataTable
        caption={caption}
        head={[t('ช่วงเวลา'), t('ความหนาแน่น'), t('เช็กอิน'), t('ที่นั่งที่เปิด')]}
        rows={hourly.map((h) => [hourRange(h.hour), pctText(h.value), h.used, h.places])}
      />
    </figure>
  )
}

/* ---------------- utilization by space (horizontal bars, grouped by type) ---------------- */

function UtilBar({ label, sub, value, strong = false }) {
  // Every bar starts on the same baseline; only the label is indented for spaces under a type.
  return (
    <div className="grid grid-cols-1 items-center gap-x-4 gap-y-1 sm:grid-cols-[minmax(0,15rem)_minmax(0,1fr)]">
      <div className={`min-w-0 ${strong ? '' : 'border-l-2 border-border pl-3'}`}>
        <p className={`break-words ${strong ? 'font-semibold' : 'text-sm'}`}>{label}</p>
        {sub && <p className="break-words text-xs text-ink-subtle">{sub}</p>}
      </div>
      <div className="flex items-center gap-2">
        <span className={`relative block flex-1 overflow-hidden rounded-r-[4px] bg-surface-2 ${strong ? 'h-4' : 'h-3'}`} aria-hidden="true">
          {value != null && <span className="absolute inset-y-0 left-0 rounded-r-[4px] bg-primary" style={{ width: value ? `max(${value}%, 2px)` : 0 }} />}
        </span>
        <span className={`w-12 shrink-0 text-right tabular ${strong ? 'font-bold' : 'text-sm font-semibold'}`}>{pctText(value)}</span>
      </div>
    </div>
  )
}

export function UtilizationChart({ utilization }) {
  const groups = utilization.categories.map((c) => ({
    ...c,
    spaces: utilization.spaces.filter((s) => s.category === c.category).sort((a, b) => (b.value ?? -1) - (a.value ?? -1)),
  }))
  const caption = t('อัตราการใช้งานตามพื้นที่')
  return (
    <figure className="m-0">
      <div className="space-y-6">
        {groups.map((g) => (
          <section key={g.category} aria-label={categoryLabel(g.category)} className="space-y-2.5">
            <UtilBar strong label={categoryLabel(g.category)} sub={t`เฉลี่ยทั้งประเภท · ${g.spaces.length} พื้นที่`} value={g.value} />
            <ul className="space-y-2.5">
              {g.spaces.map((s) => <li key={s.id}><UtilBar label={placeName(s)} sub={buildingName(s)} value={s.value} /></li>)}
            </ul>
          </section>
        ))}
      </div>
      <figcaption className="sr-only">{caption}</figcaption>
      <DataTable
        caption={caption}
        head={[t('พื้นที่'), t('ประเภท'), t('อัตราการใช้งาน')]}
        rows={groups.flatMap((g) => [
          [t`${categoryLabel(g.category)} (เฉลี่ย)`, categoryLabel(g.category), pctText(g.value)],
          ...g.spaces.map((s) => [`${placeName(s)} · ${buildingName(s)}`, categoryLabel(s.category), pctText(s.value)]),
        ])}
      />
    </figure>
  )
}

/* ---------------- outcome breakdown (100% stacked bar + legend with numbers) ---------------- */

export function OutcomeChart({ outcomes }) {
  const items = [
    { key: 'completed', label: t('ใช้งานครบเวลา'), fill: 'bg-chart-good', n: outcomes.completed },
    { key: 'overtimeBreak', label: t('พักเกินเวลา'), fill: 'bg-chart-warn', n: outcomes.overtimeBreak },
    { key: 'noShow', label: t('ไม่มาเช็กอิน'), fill: 'bg-chart-bad', n: outcomes.noShow },
  ]
  const total = items.reduce((a, i) => a + i.n, 0)
  const share = (n) => (total ? Math.round((n / total) * 1000) / 10 : 0)
  return (
    <figure className="m-0">
      <p className="text-3xl font-bold tabular">{total.toLocaleString(locale())}</p>
      <p className="text-sm text-ink-muted">{t('รอบที่จบแล้วในช่วงนี้')}</p>
      {total > 0 ? (
        <div className="mt-4 flex h-6 gap-[2px] overflow-hidden rounded-[4px]" aria-hidden="true">
          {items.filter((i) => i.n > 0).map((i) => (
            <span key={i.key} className={`block h-full min-w-1 ${i.fill}`} style={{ flexGrow: i.n, flexBasis: 0 }} />
          ))}
        </div>
      ) : (
        <div className="mt-4 h-6 rounded-[4px] bg-surface-2" aria-hidden="true" />
      )}
      <ul className="mt-4 space-y-2.5" aria-label={t('ผลลัพธ์ของรอบที่จบแล้ว')}>
        {items.map((i) => (
          <li key={i.key} className="flex items-center gap-2.5 text-sm">
            <span aria-hidden="true" className={`size-3 shrink-0 rounded-[3px] ${i.fill}`} />
            <span className="min-w-0 flex-1 break-words">{i.label}</span>
            <span className="font-semibold tabular">{i.n.toLocaleString(locale())}</span>
            <span className="w-14 text-right text-ink-muted tabular">{total ? `${share(i.n)}%` : '–'}</span>
          </li>
        ))}
      </ul>
      <figcaption className="sr-only">{t('สัดส่วนผลลัพธ์: ใช้งานครบเวลา พักเกินเวลา และไม่เช็กอิน')}</figcaption>
    </figure>
  )
}
