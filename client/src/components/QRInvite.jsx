import { QRCodeSVG } from 'qrcode.react'
import { Check, Copy, Timer } from 'lucide-react'
import { useState } from 'react'
import { usePolicy } from '../services/features.js'
import { formatClock, useNow } from '../hooks/useNow.js'
import { Button } from './ui.jsx'
import { groupMinimum } from '../../../shared/spaceOptions.js'
import { t, locale } from '../i18n/index.js'

/** Temporary QR + link for a pending meeting-room booking. */
export default function QRInvite({ booking }) {
  const { groupWindowMin } = usePolicy()
  const [copied, setCopied] = useState(false)
  const now = useNow(1000)
  const left = new Date(booking.inviteExpiresAt).getTime() - now
  const url = `${window.location.origin}/join/${booking.inviteToken}`
  const needed = groupMinimum(booking.space)
  const have = booking.participants.length
  const deadline = new Date(booking.inviteExpiresAt)
  const sameDay = deadline.toDateString() === new Date(now).toDateString()
  const deadlineLabel = deadline.toLocaleString(locale(), {
    ...(sameDay ? {} : { weekday: 'short', day: 'numeric', month: 'short' }),
    hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Bangkok',
  })
  // Far-off deadlines read as a time; the live countdown only matters in the last hour.
  const urgent = left < 60 * 60_000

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
          <h2 id="invite-title" className="text-h3 font-semibold text-ink">{t('ชวนเพื่อนสแกนเพื่อเข้าร่วม')}</h2>
          <p className="text-sm text-ink-muted">{t('ต้องมีอย่างน้อย {0} คน ภายใน {1} นาทีหลังเริ่มรอบ ไม่อย่างนั้นห้องจะถูกปล่อยคืน', needed, groupWindowMin)}</p>
        </div>
        <div className="flex flex-wrap gap-3">
          <div className="rounded-control bg-surface px-4 py-2">
            <p className="text-xs text-ink-muted">{t('สมาชิก')}</p>
            <p className="text-xl font-bold tabular">{have}/{needed}</p>
          </div>
          <div className="rounded-control bg-surface px-4 py-2">
            <p className="flex items-center gap-1 text-xs text-ink-muted">
              <Timer className="size-3.5" aria-hidden="true" /> {urgent ? t('ปิดรับสมาชิกใน') : t('รับสมาชิกได้ถึง')}
            </p>
            <p className={`text-xl font-bold tabular ${left < 3 * 60_000 ? 'text-danger' : ''}`}>
              {urgent ? formatClock(left) : t`${deadlineLabel} น.`}
            </p>
          </div>
        </div>
        <div className="flex gap-2">
          <input
            readOnly
            value={url}
            aria-label={t("ลิงก์เชิญ")}
            onFocus={(e) => e.target.select()}
            className="h-11 min-w-0 flex-1 rounded-control border border-border bg-surface px-3 font-mono text-sm text-ink-muted"
          />
          <Button variant="secondary" icon={copied ? Check : Copy} onClick={copyLink} className="px-4">
            {copied ? t('คัดลอกแล้ว') : t('คัดลอก')}
          </Button>
        </div>
      </div>
    </section>
  )
}
