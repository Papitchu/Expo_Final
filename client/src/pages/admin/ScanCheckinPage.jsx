import { Scanner, setZXingModuleOverrides } from '@yudiel/react-qr-scanner'
import { CameraOff, CheckCircle2, Clock, Minus, Plus, RotateCcw, ScanLine, Users } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import zxingWasmUrl from 'zxing-wasm/reader/zxing_reader.wasm?url'
import StatusBadge from '../../components/StatusBadge.jsx'
import { Badge, Button, Callout, Card, DetailList, ErrorState, PageHeader } from '../../components/ui.jsx'
import { lookupCheckin, verifyCheckin } from '../../services/admin.js'
import { devEvent } from '../../utils/devMonitor.js'
import { codeFromScan } from '../../utils/checkin.js'
import { categoryLabel, formatDate, formatTimestamp, slotLabel } from '../../utils/format.js'
import { t, locale } from '../../i18n/index.js'
import { buildingName, placeName } from '../../i18n/names.js'

// Browsers without a built-in BarcodeDetector (Firefox, some desktop Safari) decode with
// ZXing compiled to WebAssembly. Serve that file from our own build instead of a CDN.
setZXingModuleOverrides({
  locateFile: (path, prefix) => (path.endsWith('.wasm') ? zxingWasmUrl : prefix + path),
})

const timeOf = (iso) =>
  new Date(iso).toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Bangkok' })

/** Camera errors in Thai, by the browser's error name, always ending with the typed-code fallback. */
function cameraMessage(err) {
  if (!window.isSecureContext) return t('กล้องใช้ได้เฉพาะบน https หรือ localhost')
  const byName = {
    NotAllowedError: t('ยังไม่ได้อนุญาตให้ใช้กล้อง · เปิดสิทธิ์กล้องในการตั้งค่าเบราว์เซอร์แล้วลองใหม่'),
    NotFoundError: t('ไม่พบกล้องบนอุปกรณ์นี้'),
    NotReadableError: t('กล้องถูกใช้งานโดยแอปอื่นอยู่'),
    OverconstrainedError: t('ไม่พบกล้องหลังบนอุปกรณ์นี้'),
  }
  return byName[err?.name] ?? t('เปิดกล้องไม่ได้')
}

/** Why a confirmed booking can't be checked in right now, with the actual time. */
function windowMessage(win, now = Date.now()) {
  if (now < new Date(win.opensAt).getTime()) return t`ยังไม่ถึงเวลาเช็กอิน · เปิดให้เช็กอิน ${timeOf(win.opensAt)}\u00a0น.`
  return t`หมดเวลาเช็กอินแล้ว · ปิดไปเมื่อ ${timeOf(win.endsAt)}\u00a0น.`
}

function Headcount({ value, onChange, min, max }) {
  const btn = 'grid size-12 place-items-center rounded-control border border-border-strong bg-surface text-ink hover:bg-surface-2 disabled:opacity-40'
  return (
    <div className="flex items-center gap-3">
      <button type="button" className={btn} aria-label={t("ลดจำนวน")} disabled={value <= 1} onClick={() => onChange(value - 1)}>
        <Minus className="size-5" aria-hidden="true" />
      </button>
      <label className="sr-only" htmlFor="headcount">{t('จำนวนคนที่มาจริง')}</label>
      <input
        id="headcount"
        type="number"
        inputMode="numeric"
        min={1}
        max={Math.max(max, 1) + 20}
        value={value}
        onChange={(e) => onChange(Math.max(1, Math.floor(Number(e.target.value) || 1)))}
        className="h-12 w-20 rounded-control border border-border-input bg-surface text-center text-2xl font-bold tabular"
      />
      <button type="button" className={btn} aria-label={t("เพิ่มจำนวน")} onClick={() => onChange(value + 1)}>
        <Plus className="size-5" aria-hidden="true" />
      </button>
      <span className="text-sm text-ink-muted">{t('ต้อง {0} คน', min === max ? `${min}` : `${min}–${max}`)}</span>
    </div>
  )
}

/**
 * Staff scan view: scan a booking's check-in QR (or open its link / type the code), count the
 * people present, and confirm. The server checks the time window and the member count, then
 * records the check-in with the headcount and the staff member who verified it.
 */
export default function ScanCheckinPage() {
  // ?code= is the single source of the booking being checked: set by a scan, by typing the
  // code, or by opening the QR link with a phone camera.
  const [params, setParams] = useSearchParams()
  const code = params.get('code') ?? ''
  const [lookedUp, setLookedUp] = useState('') // code whose lookup has finished
  const [result, setResult] = useState(null) // { booking, limits, window }
  const [headcount, setHeadcount] = useState(1)
  const [error, setError] = useState('')
  const [cameraError, setCameraError] = useState('')
  const [cameraKey, setCameraKey] = useState(0)
  const [saving, setSaving] = useState(false)
  const [done, setDone] = useState(false)
  const resultRef = useRef(null)
  const loading = Boolean(code) && lookedUp !== code
  const busy = loading || saving

  useEffect(() => {
    if (!code) return undefined
    let live = true
    lookupCheckin(code).then(
      (data) => {
        if (!live) return
        devEvent('qr', `Booking found ${data.booking.id} · ${data.booking.status}`, { code, window: data.window, limits: data.limits })
        setResult(data)
        setHeadcount(Math.max(data.limits.min, data.booking.expectedMembers ?? 1))
        setError('')
        setDone(false)
        setLookedUp(code)
      },
      (err) => {
        if (!live) return
        devEvent('qr', `Lookup failed: ${err.message}`, { code, status: err.status })
        setResult(null)
        setError(err.message)
        setLookedUp(code)
      },
    )
    return () => {
      live = false
    }
  }, [code])

  // Phones stack the result under the scanner: bring it into view as soon as a lookup finishes.
  useEffect(() => {
    if (!lookedUp || !window.matchMedia('(max-width: 1023px)').matches) return
    resultRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [lookedUp])

  function open(value) {
    if (!value) return
    setLookedUp('')
    setParams({ code: value }, { replace: true })
  }

  function onScan(codes) {
    const value = codeFromScan(codes?.[0]?.rawValue)
    devEvent('qr', value ? 'QR scanned' : 'QR scanned · not a seat.kmutt check-in code', { raw: codes?.[0]?.rawValue?.slice(0, 120) })
    if (value) open(value)
    else setError(t('QR นี้ไม่ใช่ QR เช็กอินของ seat.kmutt'))
  }

  async function confirm() {
    setSaving(true)
    setError('')
    try {
      const data = await verifyCheckin(code, headcount)
      devEvent('qr', `Check-in verified · ${headcount} people`, { booking: data.booking.id, headcount })
      setResult(data)
      setDone(true)
    } catch (err) {
      devEvent('qr', `Check-in rejected: ${err.message}`, { headcount, status: err.status })
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  function reset() {
    setResult(null)
    setLookedUp('')
    setError('')
    setDone(false)
    setParams({}, { replace: true })
  }

  const booking = result?.booking
  const limits = result?.limits
  const short = limits && headcount < limits.min
  const over = limits && headcount > limits.max
  const canConfirm = booking?.status === 'confirmed' && result.window.open && !short && !over
  const scanning = !result && !busy

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <PageHeader title={t("สแกนเช็กอิน")} description={t("สแกน QR จากบัตรผ่านของผู้จอง นับจำนวนคนที่มาจริง แล้วยืนยันการเช็กอิน")} />

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-[minmax(0,420px)_minmax(0,1fr)]">
        <Card className="space-y-4 p-4">
          {/* On phones the camera steps aside while a result is shown, so the result needs no scrolling. */}
          <div className={`relative overflow-hidden rounded-control bg-[#09090B] ${result ? 'max-lg:hidden' : ''}`}>
            {cameraError ? (
              <div className="grid aspect-[4/3] place-items-center p-6 text-center text-sm text-[#FAFAFA]">
                <span className="flex flex-col items-center gap-3">
                  <CameraOff className="size-8" aria-hidden="true" />
                  <span>{cameraError}</span>
                  <span className="text-[#A1A1AA]">{t('พิมพ์รหัส BK- ใต้ QR ในบัตรผ่านด้านล่างแทนได้')}</span>
                  {window.isSecureContext && (
                    <button
                      type="button"
                      onClick={() => {
                        setCameraError('')
                        setCameraKey((k) => k + 1)
                      }}
                      className="inline-flex min-h-tap items-center gap-2 rounded-control border border-[#3F3F46] px-4 font-semibold text-[#FAFAFA] hover:bg-[#1C1C21]"
                    >
                      <RotateCcw className="size-4" aria-hidden="true" /> {t('ลองเปิดกล้องอีกครั้ง')}
                    </button>
                  )}
                </span>
              </div>
            ) : (
              <Scanner
                key={cameraKey}
                onScan={onScan}
                onError={(err) => setCameraError(cameraMessage(err))}
                formats={['qr_code']}
                paused={!scanning}
                sound={false}
                constraints={{ facingMode: 'environment' }}
                components={{ finder: true, torch: true }}
                styles={{ container: { aspectRatio: '1 / 1' } }}
              />
            )}
          </div>
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault()
              const value = codeFromScan(new FormData(e.currentTarget).get('code'))
              if (value) open(value)
              else setError(t('รหัสไม่ถูกต้อง · พิมพ์รหัส BK- ที่อยู่ใต้ QR ในบัตรผ่าน'))
            }}
          >
            <input
              name="code"
              key={code}
              defaultValue={code}
              placeholder={t("หรือพิมพ์รหัสใต้ QR เช่น BK-2D553DE4")}
              aria-label={t("รหัสการจองหรือรหัสเช็กอิน")}
              autoComplete="off"
              className="min-h-tap min-w-0 flex-1 rounded-control border border-border-input bg-surface px-3 font-mono text-sm"
            />
            <Button type="submit" variant="secondary" icon={ScanLine} busy={busy} className="shrink-0 px-4">{t('ค้นหา')}</Button>
          </form>
        </Card>

        <div ref={resultRef} className="scroll-mt-24 space-y-4" aria-live="polite">
          {error && <ErrorState message={error} />}
          {!booking && !error && (
            <Callout tone="neutral" icon={ScanLine} title={t("พร้อมสแกน")}>
              {t('หันกล้องไปที่ QR ในบัตรผ่านของผู้จอง ห้องประชุมต้องมีสมาชิกมาครบตามจำนวนขั้นต่ำจึงเช็กอินได้')}
            </Callout>
          )}

          {booking && (
            <Card className="space-y-5 p-5 md:p-6">
              {done && (
                <Callout tone="success" icon={CheckCircle2} title={t("เช็กอินสำเร็จ")}>
                  {t('บันทึก {0} คน เมื่อ {1}', booking.checkedInCount, formatTimestamp(booking.checkedInAt))}
                </Callout>
              )}
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge status={booking.status} />
                  <Badge>{categoryLabel(booking.category)}</Badge>
                </div>
                <h2 className="text-h2 font-semibold">{placeName(booking.space)}</h2>
                <p className="text-ink-muted tabular">
                  {buildingName(booking.space)} · {t(booking.space?.floor)} · {formatDate(booking.date)} {slotLabel(booking.slot)}
                </p>
              </div>

              <DetailList
                items={[
                  [t('รหัสการจอง'), <span key="id" className="font-mono">{booking.id}</span>],
                  booking.seatId && [t('ที่นั่ง'), <span key="seat" className="font-mono">{booking.seatId}</span>],
                  [t('ลงชื่อไว้'), t`${booking.expectedMembers} คน`],
                  [t('สมาชิก'), booking.participantEmails.join(', ')],
                  [t('ช่วงเช็กอิน'), `${timeOf(result.window.opensAt)}–${timeOf(result.window.endsAt)}${result.window.open ? t(' · เปิดอยู่') : ''}`],
                ]}
              />

              {booking.status === 'confirmed' && !result.window.open && (
                <Callout tone="danger" icon={Clock} title={t("ยังเช็กอินไม่ได้")}>{windowMessage(result.window)}</Callout>
              )}
              {booking.status === 'pending_group' && (
                <Callout tone="danger" icon={Users} title={t("ยังเช็กอินไม่ได้")}>
                  {t('สมาชิกเข้าร่วมแล้ว {0}/{1} คน · ให้เพื่อนสแกน QR เชิญในบัตรผ่านให้ครบก่อน', booking.expectedMembers, limits.min)}
                </Callout>
              )}

              {booking.status === 'confirmed' && !done && (
                <div className="space-y-3 border-t border-border pt-5">
                  <p className="font-semibold">{t('มากี่คน?')}</p>
                  <Headcount value={headcount} onChange={setHeadcount} min={limits.min} max={limits.max} />
                  {short && <p className="text-sm font-medium text-danger">{t('สมาชิกไม่ครบ: ต้องมีอย่างน้อย {0} คน', limits.min)}</p>}
                  {over && <p className="text-sm font-medium text-danger">{t('เกินจำนวนที่จองไว้ ({0} คน)', limits.max)}</p>}
                  {!short && !over && headcount !== booking.expectedMembers && (
                    <p className="text-sm text-ink-muted">{t('ต่างจากที่ลงชื่อไว้ ({0} คน) แต่ยังอยู่ในเงื่อนไขของห้อง', booking.expectedMembers)}</p>
                  )}
                  <Button icon={CheckCircle2} busy={busy} disabled={!canConfirm} onClick={confirm} className="w-full sm:w-auto">
                    {t('ยืนยันเช็กอิน {0} คน', headcount)}
                  </Button>
                </div>
              )}

              <Button variant="secondary" icon={ScanLine} onClick={reset}>{t('สแกนรายการถัดไป')}</Button>
            </Card>
          )}
        </div>
      </div>
    </div>
  )
}
