import { QRCodeSVG } from 'qrcode.react'
import { Check, Copy, Timer } from 'lucide-react'
import { useState } from 'react'
import { formatClock, useNow } from '../hooks/useNow.js'
import { Button } from './ui.jsx'

/** Temporary QR + link for a pending meeting-room booking. */
export default function QRInvite({ booking }) {
  const [copied, setCopied] = useState(false)
  const now = useNow(1000)
  const left = new Date(booking.inviteExpiresAt).getTime() - now
  const url = `${window.location.origin}/join/${booking.inviteToken}`
  const needed = booking.space?.minGroupSize ?? 3
  const have = booking.participants.length

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      setTimeout(() => setCopied(false), 2500)
    } catch {
      setCopied(false)
    }
  }

  return (
    <section aria-labelledby="invite-title" className="grid gap-6 rounded-card bg-primary-soft p-5 md:grid-cols-[auto_1fr] md:p-6">
      <div className="justify-self-center rounded-card bg-white p-3 shadow-xs">
        <QRCodeSVG value={url} size={176} marginSize={1} />
      </div>
      <div className="min-w-0 space-y-4">
        <div>
          <h2 id="invite-title" className="text-h3 font-semibold text-ink">ชวนเพื่อนสแกนเพื่อเข้าร่วม</h2>
          <p className="text-sm text-ink-muted">ต้องมีอย่างน้อย {needed} คน หากไม่ครบภายในเวลา ห้องจะถูกปล่อยคืน</p>
        </div>
        <div className="flex flex-wrap gap-3">
          <div className="rounded-control bg-surface px-4 py-2">
            <p className="text-xs text-ink-muted">สมาชิก</p>
            <p className="text-xl font-bold tabular">{have}/{needed}</p>
          </div>
          <div className="rounded-control bg-surface px-4 py-2">
            <p className="flex items-center gap-1 text-xs text-ink-muted"><Timer className="size-3.5" aria-hidden="true" /> หมดอายุใน</p>
            <p className={`text-xl font-bold tabular ${left < 3 * 60_000 ? 'text-danger' : ''}`}>{formatClock(left)}</p>
          </div>
        </div>
        <div className="flex gap-2">
          <input
            readOnly
            value={url}
            aria-label="ลิงก์เชิญ"
            onFocus={(e) => e.target.select()}
            className="h-11 min-w-0 flex-1 rounded-control border border-border bg-surface px-3 font-mono text-sm text-ink-muted"
          />
          <Button variant="secondary" icon={copied ? Check : Copy} onClick={copyLink} className="px-4">
            {copied ? 'คัดลอกแล้ว' : 'คัดลอก'}
          </Button>
        </div>
      </div>
    </section>
  )
}
