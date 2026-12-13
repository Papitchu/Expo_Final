// QR scanner for seat sessions: check-in, break, resume and check-out.
//
// Camera lifecycle is owned here (getUserMedia directly, not a scanner widget) so every exit path
// calls MediaStreamTrack.stop() on all tracks at once: a successful scan (when "auto-off" is on),
// the camera toggle, cancel / close / Escape / scrim, the page going to the background, the
// session ending (sessionActive=false) and unmount. A stream that arrives after the modal already
// closed is stopped the moment it resolves.
//
// Decoding uses the browser's BarcodeDetector where available, else ZXing (WebAssembly) served
// from our own build, the same fallback the staff scan page uses.
import { Camera, CameraOff, CheckCircle2, X } from 'lucide-react'
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { createPortal } from 'react-dom'
import { prepareZXingModule, readBarcodes } from 'zxing-wasm/reader'
import zxingWasmUrl from 'zxing-wasm/reader/zxing_reader.wasm?url'
import { codeFromScan } from '../utils/checkin.js'
import { cameraMessage, SCAN_ACTIONS, stopStream } from '../utils/camera.ts'
import type { ScanAction } from '../utils/camera.ts'
import { t } from '../i18n/index.js'

export type { ScanAction }

prepareZXingModule({
  overrides: { locateFile: (path: string, prefix: string) => (path.endsWith('.wasm') ? zxingWasmUrl : prefix + path) },
})

export interface QRScannerModalProps {
  open: boolean
  action: ScanAction
  /** Show an action switcher limited to `actions`. Omit to lock the modal to `action`. */
  onActionChange?: (action: ScanAction) => void
  actions?: ScanAction[]
  /**
   * Handles a decoded code. Resolve to finish (optionally with a success message); reject or
   * throw with a message to show an error and let the person scan again.
   */
  onScan: (code: string, action: ScanAction) => Promise<string | void> | string | void
  onClose: () => void
  /** Initial value of the "Camera auto-off on complete/exit" switch. Default true. */
  autoOffDefault?: boolean
  /** Set false when the person leaves the session: the camera stops immediately. Default true. */
  sessionActive?: boolean
  /** Turns raw QR text into a code, or '' when it is not one of ours. Default: utils/checkin codeFromScan. */
  parse?: (raw: string) => string
}

type Phase = 'scanning' | 'submitting' | 'done' | 'error'

interface DetectedCode { rawValue: string }
interface BarcodeDetectorLike { detect(source: CanvasImageSource): Promise<DetectedCode[]> }
type BarcodeDetectorCtor = new (options: { formats: string[] }) => BarcodeDetectorLike

const SCAN_INTERVAL_MS = 250
const SAME_CODE_IGNORE_MS = 3000

/** Renders nothing while closed; each opening mounts a fresh dialog (fresh state, fresh camera). */
export default function QRScannerModal(props: QRScannerModalProps) {
  return props.open ? <ScannerDialog {...props} /> : null
}

function ScannerDialog({
  action,
  onActionChange,
  actions = ['CHECK_IN', 'BREAK', 'RESUME', 'CHECK_OUT'],
  onScan,
  onClose,
  autoOffDefault = true,
  sessionActive = true,
  parse = codeFromScan,
}: QRScannerModalProps) {
  const titleId = useId()
  const boxRef = useRef<HTMLDivElement>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const loopRef = useRef<number | null>(null)
  const lastCode = useRef<{ code: string; at: number } | null>(null)
  const busy = useRef(false)

  const [cameraOn, setCameraOn] = useState(true)
  const [autoOff, setAutoOff] = useState(autoOffDefault)
  const [phase, setPhase] = useState<Phase>('scanning')
  const [message, setMessage] = useState('')
  const [cameraError, setCameraError] = useState('')
  const [live, setLive] = useState(false)

  /** Releases the camera right now: stop all tracks, detach the video, end the decode loop. */
  const stopCamera = useCallback(() => {
    if (loopRef.current != null) window.clearTimeout(loopRef.current)
    loopRef.current = null
    stopStream(streamRef.current)
    streamRef.current = null
    if (videoRef.current) videoRef.current.srcObject = null
    setLive(false)
  }, [])

  const close = useCallback(() => {
    stopCamera()
    onClose()
  }, [stopCamera, onClose])

  const handleCode = useCallback(
    async (raw: string) => {
      const code = parse(raw)
      const now = Date.now()
      if (!code) {
        setPhase('error')
        setMessage(t('QR นี้ไม่ใช่รหัสของ Seatsense'))
        return
      }
      if (busy.current) return
      if (lastCode.current?.code === code && now - lastCode.current.at < SAME_CODE_IGNORE_MS) return
      lastCode.current = { code, at: now }
      busy.current = true
      setPhase('submitting')
      setMessage('')
      if (autoOff) {
        stopCamera() // tracks stop before the network call, not after it
        setCameraOn(false)
      }
      try {
        const result = await onScan(code, action)
        setPhase('done')
        setMessage(typeof result === 'string' && result ? result : t`${SCAN_ACTIONS[action].label}สำเร็จ`)
      } catch (err) {
        setPhase('error')
        setMessage(err instanceof Error && err.message ? err.message : t('ทำรายการไม่สำเร็จ ลองอีกครั้ง'))
      } finally {
        busy.current = false
      }
    },
    [action, autoOff, onScan, parse, stopCamera],
  )

  // The decode loop reads the latest handler through a ref, so changing the action or the
  // auto-off switch never restarts the camera.
  const handleCodeRef = useRef(handleCode)
  useLayoutEffect(() => {
    handleCodeRef.current = handleCode
  })

  // Start the camera while wanted and inside a session (sessionActive=false = left the session);
  // the cleanup always releases it.
  useEffect(() => {
    if (!cameraOn || !sessionActive) return
    let cancelled = false

    const start = async () => {
      let stream: MediaStream
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false })
      } catch (err) {
        if (!cancelled) {
          setCameraError(cameraMessage(err))
          setCameraOn(false)
        }
        return
      }
      if (cancelled) return stopStream(stream) // closed while the permission prompt was open
      streamRef.current = stream
      const video = videoRef.current
      if (!video) return stopCamera()
      video.srcObject = stream
      await video.play().catch(() => {})
      if (cancelled) return
      setLive(true)

      const Detector = (window as unknown as { BarcodeDetector?: BarcodeDetectorCtor }).BarcodeDetector
      const detector = Detector ? new Detector({ formats: ['qr_code'] }) : null
      const canvas = document.createElement('canvas')
      const ctx = canvas.getContext('2d', { willReadFrequently: true })

      const tick = async () => {
        if (cancelled || !streamRef.current) return
        if (video.readyState >= 2 && video.videoWidth) {
          try {
            let raw = ''
            if (detector) {
              raw = (await detector.detect(video))[0]?.rawValue ?? ''
            } else if (ctx) {
              canvas.width = video.videoWidth
              canvas.height = video.videoHeight
              ctx.drawImage(video, 0, 0)
              const results = await readBarcodes(ctx.getImageData(0, 0, canvas.width, canvas.height), {
                formats: ['QRCode'],
                maxNumberOfSymbols: 1,
              })
              raw = results[0]?.text ?? ''
            }
            if (raw && !cancelled) await handleCodeRef.current(raw)
          } catch {
            // A frame that fails to decode is normal; try the next one.
          }
        }
        if (!cancelled && streamRef.current) loopRef.current = window.setTimeout(tick, SCAN_INTERVAL_MS)
      }
      tick()
    }
    start()

    return () => {
      cancelled = true
      stopCamera()
    }
  }, [cameraOn, sessionActive, stopCamera])

  // Never keep the camera in the background: hide/pagehide turns it off (the person can turn it on again).
  useEffect(() => {
    const off = () => {
      if (document.visibilityState === 'hidden') {
        stopCamera()
        setCameraOn(false)
      }
    }
    const onPageHide = () => {
      stopCamera()
      setCameraOn(false)
    }
    document.addEventListener('visibilitychange', off)
    window.addEventListener('pagehide', onPageHide)
    return () => {
      document.removeEventListener('visibilitychange', off)
      window.removeEventListener('pagehide', onPageHide)
    }
  }, [stopCamera])

  // Escape closes; Tab stays inside; focus returns to the opener.
  useEffect(() => {
    const opener = document.activeElement
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close()
      if (e.key !== 'Tab' || !boxRef.current) return
      const items = boxRef.current.querySelectorAll<HTMLElement>('button:not([disabled]), input:not([disabled])')
      const first = items[0]
      const last = items[items.length - 1]
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault()
        last?.focus()
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault()
        first?.focus()
      }
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('keydown', onKey)
      if (opener instanceof HTMLElement) opener.focus()
    }
  }, [close])

  // Unmount: last line of defence.
  useEffect(() => () => stopStream(streamRef.current), [])

  const scanAgain = () => {
    setPhase('scanning')
    setMessage('')
    setCameraError('')
    lastCode.current = null
    setCameraOn(true)
  }
  const submitTyped = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const value = String(new FormData(e.currentTarget).get('code') ?? '')
    if (value.trim()) handleCode(value)
  }
  const ActionIcon = SCAN_ACTIONS[action].icon

  return createPortal(
    <div className="fixed inset-0 z-50 grid place-items-end p-0 sm:place-items-center sm:p-4">
      <div aria-hidden="true" className="absolute inset-0 bg-scrim [animation:fade-in_150ms_ease-out]" onClick={close} />
      <div
        ref={boxRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="card relative max-h-dvh w-full space-y-4 overflow-y-auto rounded-b-none p-5 shadow-overlay sm:max-w-[440px] sm:rounded-b-[inherit] sm:p-6"
      >
        <div className="flex items-start justify-between gap-3">
          <h2 id={titleId} className="flex items-center gap-2 text-h3 font-semibold">
            <ActionIcon className="size-5 text-primary-ink" aria-hidden="true" />
            {SCAN_ACTIONS[action].verb}
          </h2>
          <button type="button" onClick={close} aria-label={t("ปิด")} className="-m-2 grid size-11 place-items-center rounded-control text-ink-muted hover:bg-surface-2 hover:text-ink">
            <X className="size-5" aria-hidden="true" />
          </button>
        </div>

        {onActionChange && actions.length > 1 && (
          <div role="radiogroup" aria-label={t("ประเภทการสแกน")} className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {actions.map((a) => (
              <button
                key={a}
                type="button"
                role="radio"
                aria-checked={a === action}
                onClick={() => onActionChange(a)}
                className={`min-h-tap rounded-control border px-2 text-sm font-semibold ${
                  a === action ? 'border-primary bg-primary-soft text-primary-soft-ink' : 'border-border bg-surface text-ink-muted hover:bg-surface-2'
                }`}
              >
                {SCAN_ACTIONS[a].label}
              </button>
            ))}
          </div>
        )}

        <div className="relative aspect-square overflow-hidden rounded-control bg-[#09090B]">
          <video ref={videoRef} playsInline muted className={`size-full object-cover ${live ? '' : 'invisible'}`} />
          {live && phase === 'scanning' && (
            <span aria-hidden="true" className="pointer-events-none absolute inset-[18%] rounded-[12px] border-2 border-white/80 shadow-[0_0_0_9999px_rgba(0,0,0,0.35)]" />
          )}
          {!live && (
            <div className="absolute inset-0 grid place-items-center p-6 text-center text-sm text-[#D4D4D8]">
              <span className="flex flex-col items-center gap-3">
                {phase === 'done' ? (
                  <CheckCircle2 className="size-10 text-status-available" aria-hidden="true" />
                ) : (
                  <CameraOff className="size-10" aria-hidden="true" />
                )}
                {phase === 'done' ? t('ปิดกล้องแล้ว') : cameraError || (cameraOn && sessionActive ? t('กำลังเปิดกล้อง…') : t('กล้องปิดอยู่'))}
              </span>
            </div>
          )}
        </div>

        <p role="status" aria-live="polite" className={`min-h-6 text-sm font-medium ${phase === 'error' ? 'text-danger' : phase === 'done' ? 'text-success' : 'text-ink-muted'}`}>
          {phase === 'submitting' ? t('กำลังบันทึก…') : message || (live ? t('วาง QR ให้อยู่ในกรอบ') : '')}
        </p>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => (cameraOn ? (stopCamera(), setCameraOn(false)) : scanAgain())}
            disabled={!sessionActive}
            className="inline-flex min-h-tap items-center gap-2 rounded-control border border-border-strong bg-surface px-4 text-sm font-semibold hover:bg-surface-2 disabled:opacity-45"
          >
            {cameraOn ? <CameraOff className="size-4" aria-hidden="true" /> : <Camera className="size-4" aria-hidden="true" />}
            {cameraOn ? t('ปิดกล้อง') : phase === 'done' || phase === 'error' ? t('สแกนอีกครั้ง') : t('เปิดกล้อง')}
          </button>
          <button
            type="button"
            role="switch"
            aria-checked={autoOff}
            onClick={() => setAutoOff((v) => !v)}
            className="inline-flex min-h-tap items-center gap-3 rounded-control px-1 text-left text-sm"
          >
            <span className={`relative h-6 w-11 shrink-0 rounded-pill transition-colors ${autoOff ? 'bg-primary' : 'bg-border-strong'}`} aria-hidden="true">
              <span className={`absolute top-0.5 size-5 rounded-full bg-surface shadow-xs transition-transform ${autoOff ? 'translate-x-[22px]' : 'translate-x-0.5'}`} />
            </span>
            <span>{t('ปิดกล้องอัตโนมัติเมื่อเสร็จ/ออก')}</span>
          </button>
        </div>

        <form onSubmit={submitTyped} className="flex gap-2 border-t border-border pt-4">
          <label className="sr-only" htmlFor={`${titleId}-code`}>{t('รหัสใต้ QR')}</label>
          <input
            id={`${titleId}-code`}
            name="code"
            autoComplete="off"
            placeholder={t("หรือพิมพ์รหัสใต้ QR")}
            className="h-11 min-w-0 flex-1 rounded-control border border-border-input bg-surface px-3 focus:border-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
          />
          <button type="submit" disabled={phase === 'submitting'} className="inline-flex min-h-tap items-center gap-2 rounded-control bg-primary px-4 text-sm font-semibold text-on-primary hover:bg-primary-hover disabled:opacity-45">
            {t('ยืนยัน')}
          </button>
        </form>
      </div>
    </div>,
    document.body,
  )
}
