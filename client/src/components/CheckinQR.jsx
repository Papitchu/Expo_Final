import { QRCodeSVG } from 'qrcode.react'
import { Users } from 'lucide-react'
import { checkinUrl } from '../utils/checkin.js'
import { groupMinimum } from '../../../shared/spaceOptions.js'
import { t } from '../i18n/index.js'

/** Unique per-booking QR for check-in, with the member count staff will verify. */
export default function CheckinQR({ booking, size = 168 }) {
  if (!booking.checkinCode) return null
  const isGroup = booking.category === 'meeting'
  return (
    <div className="flex flex-col items-center gap-2">
      <div className="rounded-card bg-white p-3 shadow-xs ring-1 ring-border">
        <QRCodeSVG value={checkinUrl(booking.checkinCode)} size={size} marginSize={1} title={t`QR เช็กอิน ${booking.id}`} />
      </div>
      <p className="font-mono text-sm font-semibold">{booking.id}</p>
      {isGroup ? (
        <p className="flex max-w-[220px] items-start gap-1.5 text-center text-xs text-ink-muted">
          <Users className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
          {t('ให้เจ้าหน้าที่สแกน QR นี้ สมาชิกต้องมาครบอย่างน้อย {0} คน (ลงชื่อไว้ {1} คน)', Math.max(1, groupMinimum(booking.space)), booking.expectedMembers)}
        </p>
      ) : (
        <p className="max-w-[200px] text-center text-xs text-ink-subtle">{t('แสดง QR นี้ที่จุดเช็กอินของพื้นที่')}</p>
      )}
    </div>
  )
}
