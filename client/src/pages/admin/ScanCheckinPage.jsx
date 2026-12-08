import { Scanner, setZXingModuleOverrides } from '@yudiel/react-qr-scanner'
import { CameraOff, CheckCircle2, Minus, Plus, ScanLine, Users, XCircle } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import zxingWasmUrl from 'zxing-wasm/reader/zxing_reader.wasm?url'
import StatusBadge from '../../components/StatusBadge.jsx'
import { Badge, Button, Callout, Card, DetailList, ErrorState, PageHeader } from '../../components/ui.jsx'
import { lookupCheckin, verifyCheckin } from '../../services/admin.js'
import { devEvent } from '../../utils/devMonitor.js'
import { codeFromScan } from '../../utils/checkin.js'
import { categoryLabel, formatDate, formatTimestamp, slotLabel } from '../../utils/format.js'

// Browsers without a built-in BarcodeDetector (Firefox, some desktop Safari) decode with
// ZXing compiled to WebAssembly. Serve that file from our own build instead of a CDN.
setZXingModuleOverrides({
  locateFile: (path, prefix) => (path.endsWith('.wasm') ? zxingWasmUrl : prefix + path),
})

const timeOf = (iso) =>
  new Date(iso).toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Bangkok' })

function Headcount({ value, onChange, min, max }) {
  const btn = 'grid size-12 place-items-center rounded-control border border-border-strong bg-surface text-ink hover:bg-surface-2 disabled:opacity-40'
  return (
    <div className="flex items-center gap-3">
      <button type="button" className={btn} aria-label="ลดจำนวน" disabled={value <= 1} onClick={() => onChange(value - 1)}>
        <Minus className="size-5" aria-hidden="true" />
      </button>
      <label className="sr-only" htmlFor="headcount">จำนวนคนที่มาจริง</label>
      <input
        id="headcount"
        type="number"
        inputMode="numeric"
        min={1}
        max={Math.max(max, 1) + 20}
        value={value}
        onChange={(e) => onChange(Math.max(1, Math.floor(Number(e.target.value) || 1)))}
        className="h-12 w-20 rounded-control border border-border-strong bg-surface text-center text-2xl font-bold tabular"
      />
      <button type="button" className={btn} aria-label="เพิ่มจำนวน" onClick={() => onChange(value + 1)}>
        <Plus className="size-5" aria-hidden="true" />
      </button>
      <span className="text-sm text-ink-muted">ต้อง {min === max ? `${min}` : `${min}–${max}`} คน</span>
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
  const [saving, setSaving] = useState(false)
  const [done, setDone] = useState(false)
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

  function open(value) {
    if (!value) return
    setLookedUp('')
    setParams({ code: value }, { replace: true })
  }

  function onScan(codes) {
    const value = codeFromScan(codes?.[0]?.rawValue)
    devEvent('qr', value ? 'QR scanned' : 'QR scanned · not a seat.kmutt check-in code', { raw: codes?.[0]?.rawValue?.slice(0, 120) })
    if (value) open(value)
    else setError('QR นี้ไม่ใช่ QR เช็กอินของ seat.kmutt')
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
      <PageHeader title="สแกนเช็กอิน" description="สแกน QR จากบัตรผ่านของผู้จอง นับจำนวนคนที่มาจริง แล้วยืนยันการเช็กอิน" />

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,420px)_minmax(0,1fr)]">
        <Card className="space-y-4 p-4">
          <div className="relative overflow-hidden rounded-control bg-[#1C1917]">
            {cameraError ? (
              <div className="grid aspect-square place-items-center p-6 text-center text-sm text-[#F5F5F4]">
                <span className="flex flex-col items-center gap-2">
                  <CameraOff className="size-8" aria-hidden="true" />
                  {cameraError}
                </span>
              </div>
            ) : (
              <Scanner
                onScan={onScan}
                onError={(err) =>
                  setCameraError(
                    window.isSecureContext
                      ? `เปิดกล้องไม่ได้: ${err?.message || 'ไม่ได้รับอนุญาต'} · พิมพ์รหัสด้านล่างแทนได้`
                      : 'กล้องใช้ได้เฉพาะบน https หรือ localhost · พิมพ์รหัสด้านล่างแทนได้',
                  )
                }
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
              else setError('รหัสเช็กอินไม่ถูกต้อง')
            }}
          >
            <input
              name="code"
              key={code}
              defaultValue={code}
              placeholder="หรือพิมพ์/วางรหัสเช็กอิน"
              aria-label="รหัสเช็กอิน"
              autoComplete="off"
              className="min-h-tap min-w-0 flex-1 rounded-control border border-border-strong bg-surface px-3 font-mono text-sm"
            />
            <Button type="submit" variant="secondary" icon={ScanLine} busy={busy} className="shrink-0 px-4">ค้นหา</Button>
          </form>
        </Card>

        <div className="space-y-4" aria-live="polite">
          {error && <ErrorState message={error} />}
          {!booking && !error && (
            <Callout tone="neutral" icon={ScanLine} title="พร้อมสแกน">
              หันกล้องไปที่ QR ในบัตรผ่านของผู้จอง ห้องประชุมต้องมีสมาชิกมาครบตามจำนวนขั้นต่ำจึงเช็กอินได้
            </Callout>
          )}

          {booking && (
            <Card className="space-y-5 p-5 md:p-6">
              {done && (
                <Callout tone="success" icon={CheckCircle2} title="เช็กอินสำเร็จ">
                  บันทึก {booking.checkedInCount} คน เมื่อ {formatTimestamp(booking.checkedInAt)}
                </Callout>
              )}
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge status={booking.status} />
                  <Badge>{categoryLabel(booking.category)}</Badge>
                </div>
                <h2 className="text-h2 font-semibold">{booking.space?.name}</h2>
                <p className="text-ink-muted tabular">
                  {booking.space?.building} · {booking.space?.floor} · {formatDate(booking.date)} {slotLabel(booking.slot)}
                </p>
              </div>

              <DetailList
                items={[
                  ['รหัสการจอง', <span key="id" className="font-mono">{booking.id}</span>],
                  booking.seatId && ['ที่นั่ง', <span key="seat" className="font-mono">{booking.seatId}</span>],
                  ['ลงชื่อไว้', `${booking.expectedMembers} คน`],
                  ['สมาชิก', booking.participantEmails.join(', ')],
                  ['ช่วงเช็กอิน', `${timeOf(result.window.opensAt)}–${timeOf(result.window.endsAt)}${result.window.open ? ' · เปิดอยู่' : ''}`],
                ]}
              />

              {booking.status === 'confirmed' && !result.window.open && (
                <Callout tone="warning" icon={XCircle}>ยังไม่ถึงเวลาเช็กอิน หรือหมดช่วงเวลาแล้ว</Callout>
              )}
              {booking.status === 'pending_group' && (
                <Callout tone="warning" icon={Users}>กลุ่มนี้ยังรวบรวมสมาชิกไม่ครบ จึงยังเช็กอินไม่ได้</Callout>
              )}

              {booking.status === 'confirmed' && !done && (
                <div className="space-y-3 border-t border-border pt-5">
                  <p className="font-semibold">มากี่คน?</p>
                  <Headcount value={headcount} onChange={setHeadcount} min={limits.min} max={limits.max} />
                  {short && <p className="text-sm font-medium text-danger">สมาชิกไม่ครบ: ต้องมีอย่างน้อย {limits.min} คน</p>}
                  {over && <p className="text-sm font-medium text-danger">เกินจำนวนที่จองไว้ ({limits.max} คน)</p>}
                  {!short && !over && headcount !== booking.expectedMembers && (
                    <p className="text-sm text-ink-muted">ต่างจากที่ลงชื่อไว้ ({booking.expectedMembers} คน) แต่ยังอยู่ในเงื่อนไขของห้อง</p>
                  )}
                  <Button icon={CheckCircle2} busy={busy} disabled={!canConfirm} onClick={confirm} className="w-full sm:w-auto">
                    ยืนยันเช็กอิน {headcount} คน
                  </Button>
                </div>
              )}

              <Button variant="secondary" icon={ScanLine} onClick={reset}>สแกนรายการถัดไป</Button>
            </Card>
          )}
        </div>
      </div>
    </div>
  )
}
