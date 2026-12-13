// Admin form for a space's seating mode (FIXED_SEAT / FREE_SEATING / HYBRID) with a live monitor
// preview. Model, validation and the mapping onto /api/admin/* live in ./spaceConfig.ts.
import { Armchair, Grid3x3, Plus, Shuffle, Trash2, Users } from 'lucide-react'
import { useId, useMemo, useState } from 'react'
import type { ComponentType, FormEvent, ReactNode } from 'react'
import { applySpaceConfig, areasForMode, fixedArea, freeArea, seatLabelsOf, totalsOf, validateConfig } from './spaceConfig.ts'
import type { FixedArea, FreeArea, SaveResult, SeatingArea, SeatingMode, SpaceConfig, SpaceConfigTotals } from './spaceConfig.ts'
import { CapacityMeter, MonitorLegend } from '../SeatMonitorStatus.tsx'
import { STATUS_STYLE } from '../../utils/seatMonitor.ts'
import { aggregateCapacity } from '../../hooks/useSeatSessionLogic.ts'
import { t } from '../../i18n/index.js'

export type { FixedArea, FreeArea, SaveResult, SeatingArea, SeatingMode, SpaceConfig, SpaceConfigTotals }

/* ------------------------------------------------------------------ component */

export interface AdminSpaceConfigProps {
  buildingId: string
  initial?: Partial<Omit<SpaceConfig, 'buildingId'>>
  /** Override saving (tests, or a parent that batches requests). Default: applySpaceConfig. */
  onSubmit?: (config: SpaceConfig, totals: SpaceConfigTotals) => Promise<SaveResult>
  onSaved?: (result: SaveResult) => void
  onCancel?: () => void
}

const MODES: Array<{ id: SeatingMode; title: string; body: string; icon: ComponentType<{ className?: string }> }> = [
  { id: 'FIXED_SEAT', get title() { return t('จองระบุที่นั่ง (FIXED_SEAT)') }, get body() { return t('ผู้ใช้เลือกที่นั่ง เช่น A01 · มอนิเตอร์แสดงผังที่นั่ง') }, icon: Grid3x3 },
  { id: 'FREE_SEATING', get title() { return t('Walk-in / นั่งอิสระ (FREE_SEATING)') }, get body() { return t('ไม่มีหมายเลขที่นั่ง · มอนิเตอร์แสดงจำนวน เช่น 42/100') }, icon: Users },
  { id: 'HYBRID', get title() { return t('Hybrid / ผสม (HYBRID)') }, get body() { return t('โซนที่นั่งตามหมายเลข + โซน Walk-in ที่มีความจุของตัวเอง') }, icon: Shuffle },
]

const inputClass = (invalid: boolean) =>
  `h-11 w-full rounded-control border bg-surface px-3 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 ${
    invalid ? 'border-danger focus:border-danger' : 'border-border-input focus:border-primary'
  }`

interface FieldProps {
  id: string
  label: ReactNode
  error?: string
  hint?: string
  className?: string
  children: (props: { id: string; 'aria-invalid'?: boolean; 'aria-describedby'?: string; className: string }) => ReactNode
}

function Field({ id, label, error, hint, className = '', children }: FieldProps) {
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined
  return (
    <div className={`space-y-1.5 ${className}`}>
      <label htmlFor={id} className="block text-sm font-medium">{label}</label>
      {children({ id, 'aria-invalid': error ? true : undefined, 'aria-describedby': describedBy, className: inputClass(Boolean(error)) })}
      {error ? (
        <p id={`${id}-error`} className="text-sm text-danger">{error}</p>
      ) : hint ? (
        <p id={`${id}-hint`} className="text-xs text-ink-muted">{hint}</p>
      ) : null}
    </div>
  )
}

/** A short language tag beside a label, readable in either UI language. */
function LangTag({ children }: { children: ReactNode }) {
  return <span className="ml-1.5 rounded-[4px] border border-border-strong px-1 py-px align-[1px] text-[11px] font-bold tracking-wide text-ink-muted">{children}</span>
}

const int = (v: string) => (v.trim() === '' ? Number.NaN : Number(v))

export default function AdminSpaceConfig({ buildingId, initial, onSubmit, onSaved, onCancel }: AdminSpaceConfigProps) {
  const uid = useId()
  const [config, setConfig] = useState<SpaceConfig>(() => {
    const mode = initial?.mode ?? 'FIXED_SEAT'
    return {
      buildingId,
      name: initial?.name ?? '',
      nameEn: initial?.nameEn ?? '',
      floor: initial?.floor ?? '',
      description: initial?.description ?? '',
      mode,
      areas: areasForMode(mode, initial?.areas ?? []),
    }
  })
  const [touched, setTouched] = useState(false)
  const [busy, setBusy] = useState(false)
  const [saveError, setSaveError] = useState('')
  const [saved, setSaved] = useState<SaveResult | null>(null)

  const errors = useMemo(() => validateConfig(config), [config])
  const totals = useMemo(() => totalsOf(config), [config])
  const shown = (key: string) => (touched ? errors[key] : undefined)

  const patch = (next: Partial<SpaceConfig>) => {
    setSaved(null)
    setConfig((c) => ({ ...c, ...next }))
  }
  const patchArea = (key: string, next: Partial<FixedArea> | Partial<FreeArea>) =>
    patch({ areas: config.areas.map((a) => (a.key === key ? ({ ...a, ...next } as SeatingArea) : a)) })
  const removeArea = (key: string) => patch({ areas: config.areas.filter((a) => a.key !== key) })
  const nextPrefix = () => String.fromCharCode(65 + config.areas.filter((a) => a.kind === 'FIXED').length)

  const fixedCount = config.areas.filter((a) => a.kind === 'FIXED').length
  const freeCount = config.areas.length - fixedCount

  async function submit(e: FormEvent) {
    e.preventDefault()
    setTouched(true)
    if (Object.keys(errors).length) return
    setBusy(true)
    setSaveError('')
    try {
      const result = await (onSubmit ? onSubmit(config, totals) : applySpaceConfig(config))
      setSaved(result)
      onSaved?.(result)
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : t('บันทึกไม่สำเร็จ'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id={`${uid}-name`} label={<>{t('ชื่อพื้นที่')}<LangTag>TH</LangTag></>} error={shown('name')}>
          {(p) => <input {...p} value={config.name} maxLength={120} lang="th" autoComplete="off" onChange={(e) => patch({ name: e.target.value })} />}
        </Field>
        <Field id={`${uid}-name-en`} label={<>{t('ชื่อพื้นที่ภาษาอังกฤษ')}<LangTag>EN</LangTag></>} hint={t('ไม่บังคับ · เว้นว่างไว้ โหมดภาษาอังกฤษจะแสดงชื่อภาษาไทย')}>
          {(p) => <input {...p} value={config.nameEn ?? ''} maxLength={120} lang="en" autoComplete="off" onChange={(e) => patch({ nameEn: e.target.value })} />}
        </Field>
        <Field id={`${uid}-floor`} label={t("ชั้น")} error={shown('floor')}>
          {(p) => <input {...p} value={config.floor} maxLength={40} onChange={(e) => patch({ floor: e.target.value })} />}
        </Field>
        <Field id={`${uid}-desc`} label={t("คำอธิบาย")} hint={t("แสดงให้ผู้ใช้เห็นก่อนยืนยันการจอง")} className="sm:col-span-2">
          {(p) => <textarea {...p} rows={2} maxLength={500} value={config.description} className={`${p.className} h-auto py-2`} onChange={(e) => patch({ description: e.target.value })} />}
        </Field>
      </div>

      <fieldset className="space-y-3">
        <legend className="mb-2 font-semibold">{t('รูปแบบที่นั่ง')}</legend>
        <div role="radiogroup" className="grid gap-3 md:grid-cols-3">
          {MODES.map((m) => {
            const active = config.mode === m.id
            const Icon = m.icon
            return (
              <button
                key={m.id}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => patch({ mode: m.id, areas: areasForMode(m.id, config.areas) })}
                className={`flex min-h-tap items-start gap-3 rounded-control border p-4 text-left transition-colors ${
                  active ? 'border-primary bg-primary-soft ring-1 ring-primary' : 'border-border bg-surface hover:bg-surface-2'
                }`}
              >
                <Icon className={`mt-0.5 size-5 shrink-0 ${active ? 'text-primary-ink' : 'text-ink-muted'}`} />
                <span>
                  <span className={`block font-semibold ${active ? 'text-primary-soft-ink' : ''}`}>{m.title}</span>
                  <span className="mt-0.5 block text-sm text-ink-muted">{m.body}</span>
                </span>
              </button>
            )
          })}
        </div>
      </fieldset>

      <section aria-labelledby={`${uid}-areas`} className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 id={`${uid}-areas`} className="font-semibold">{t('โซนและความจุ')}</h3>
          <p className="text-sm text-ink-muted tabular">
            {t('รวม {0} ที่ · ตามหมายเลข {1} · นั่งอิสระ {2}', totals.capacity, totals.fixedSeats, totals.freeCapacity)}
          </p>
        </div>

        <ul className="space-y-3">
          {config.areas.map((a) => {
            const removable = a.kind === 'FIXED' ? fixedCount > 1 : freeCount > 1
            const labels = a.kind === 'FIXED' ? seatLabelsOf(a) : []
            return (
              <li key={a.key} className="card space-y-4 p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className={`inline-flex items-center gap-1.5 rounded-pill px-2.5 py-1 text-xs font-semibold ${a.kind === 'FIXED' ? 'bg-surface-2 text-ink-muted' : 'bg-status-available-soft text-status-available-ink'}`}>
                    {a.kind === 'FIXED' ? <Armchair className="size-3.5" aria-hidden="true" /> : <Users className="size-3.5" aria-hidden="true" />}
                    {a.kind === 'FIXED' ? t('ที่นั่งตามหมายเลข') : t('นั่งอิสระ')}
                  </span>
                  {removable && (
                    <button type="button" onClick={() => removeArea(a.key)} className="inline-flex min-h-tap items-center gap-1.5 rounded-control px-3 text-sm font-semibold text-danger hover:bg-danger-soft">
                      <Trash2 className="size-4" aria-hidden="true" /> {t('ลบโซน')}
                    </button>
                  )}
                </div>

                <div className={`grid gap-3 ${a.kind === 'FIXED' ? 'sm:grid-cols-4' : 'sm:grid-cols-2'}`}>
                  <Field id={`${uid}-${a.key}-name`} label={t("ชื่อโซน")} error={shown(`${a.key}.name`)} className={a.kind === 'FIXED' ? 'sm:col-span-4 lg:col-span-1' : ''}>
                    {(p) => <input {...p} value={a.name} maxLength={80} onChange={(e) => patchArea(a.key, { name: e.target.value })} />}
                  </Field>
                  {a.kind === 'FIXED' ? (
                    <>
                      <Field id={`${uid}-${a.key}-prefix`} label={t("อักษรนำ")} error={shown(`${a.key}.prefix`)}>
                        {(p) => <input {...p} value={a.prefix} maxLength={9} autoCapitalize="characters" onChange={(e) => patchArea(a.key, { prefix: e.target.value.toUpperCase() })} />}
                      </Field>
                      <Field id={`${uid}-${a.key}-start`} label={t("เลขเริ่ม")} error={shown(`${a.key}.start`)}>
                        {(p) => <input {...p} type="number" inputMode="numeric" min={0} max={999} value={Number.isNaN(a.start) ? '' : a.start} onChange={(e) => patchArea(a.key, { start: int(e.target.value) })} />}
                      </Field>
                      <Field id={`${uid}-${a.key}-count`} label={t("จำนวนที่นั่ง")} error={shown(`${a.key}.count`)}>
                        {(p) => <input {...p} type="number" inputMode="numeric" min={1} max={200} value={Number.isNaN(a.count) ? '' : a.count} onChange={(e) => patchArea(a.key, { count: int(e.target.value) })} />}
                      </Field>
                    </>
                  ) : (
                    <Field id={`${uid}-${a.key}-capacity`} label={t("ความจุ (คน)")} error={shown(`${a.key}.capacity`)} hint={t("มอนิเตอร์จะแสดงจำนวนที่ใช้ เช่น 42/100")}>
                      {(p) => <input {...p} type="number" inputMode="numeric" min={1} max={500} value={Number.isNaN(a.capacity) ? '' : a.capacity} onChange={(e) => patchArea(a.key, { capacity: int(e.target.value) })} />}
                    </Field>
                  )}
                </div>

                {/* Monitor preview: what this area looks like on the live floor monitor. */}
                <div className="rounded-control bg-surface-2 p-3">
                  <p className="mb-2 text-xs font-medium text-ink-muted">{t('ตัวอย่างบนมอนิเตอร์')}</p>
                  {a.kind === 'FIXED' ? (
                    <div className="flex flex-wrap gap-1.5" aria-label={t`ที่นั่ง ${labels[0] ?? ''}–${labels[labels.length - 1] ?? ''}`}>
                      {labels.slice(0, 24).map((l) => (
                        <span key={l} className={`grid h-8 min-w-11 place-items-center rounded-[6px] px-1 text-xs font-semibold tabular ${STATUS_STYLE.AVAILABLE.pill}`}>{l}</span>
                      ))}
                      {labels.length > 24 && <span className="grid h-8 place-items-center px-2 text-xs text-ink-muted">+{labels.length - 24}</span>}
                    </div>
                  ) : (
                    <CapacityMeter summary={aggregateCapacity([], Math.max(0, a.capacity || 0), 0)} />
                  )}
                </div>
              </li>
            )
          })}
        </ul>

        <div className="flex flex-wrap gap-2">
          {config.mode !== 'FREE_SEATING' && (
            <button type="button" onClick={() => patch({ areas: [...config.areas.filter((x) => x.kind === 'FIXED'), fixedArea(nextPrefix(), t`โซน ${nextPrefix()}`), ...config.areas.filter((x) => x.kind === 'FREE')] })} className="inline-flex min-h-tap items-center gap-2 rounded-control border border-border-strong bg-surface px-4 text-sm font-semibold hover:bg-surface-2">
              <Plus className="size-4" aria-hidden="true" /> {t('เพิ่มโซนที่นั่ง')}
            </button>
          )}
          {config.mode !== 'FIXED_SEAT' && (
            <button type="button" onClick={() => patch({ areas: [...config.areas, freeArea(t`โซน Walk-in ${freeCount + 1}`)] })} className="inline-flex min-h-tap items-center gap-2 rounded-control border border-border-strong bg-surface px-4 text-sm font-semibold hover:bg-surface-2">
              <Plus className="size-4" aria-hidden="true" /> {t('เพิ่มโซน Walk-in')}
            </button>
          )}
        </div>
        <MonitorLegend />
      </section>

      {saveError && <p role="alert" className="rounded-control bg-danger-soft p-3 text-sm font-medium text-danger">{saveError}</p>}
      {touched && Object.keys(errors).length > 0 && (
        <p role="alert" className="text-sm font-medium text-danger">{t('แก้ช่องที่มีข้อความสีแดง {0} ช่องก่อนบันทึก', Object.keys(errors).length)}</p>
      )}

      <div className="flex flex-wrap items-center justify-end gap-2 border-t border-border pt-4">
        <p role="status" aria-live="polite" className="mr-auto text-sm text-success">
          {saved ? t`บันทึกแล้ว · ${totals.capacity} ที่` : ''}
        </p>
        {onCancel && (
          <button type="button" onClick={onCancel} className="inline-flex min-h-tap items-center rounded-control px-5 font-semibold text-ink-muted hover:bg-surface-2 hover:text-ink">{t('ยกเลิก')}</button>
        )}
        <button type="submit" disabled={busy} aria-busy={busy} className="inline-flex min-h-tap items-center rounded-control bg-primary px-5 font-semibold text-on-primary shadow-xs hover:bg-primary-hover disabled:opacity-45">
          {busy ? t('กำลังบันทึก…') : t('บันทึกพื้นที่')}
        </button>
      </div>
    </form>
  )
}
