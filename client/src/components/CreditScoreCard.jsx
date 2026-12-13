import { ChevronDown } from 'lucide-react'
import { TIER_TEXT } from '../services/policy.js'
import { usePolicy } from '../services/features.js'
import { formatTimestamp } from '../utils/format.js'
import { Badge } from './ui.jsx'
import { t } from '../i18n/index.js'

function Gauge({ score }) {
  // Semicircle 0–100; arc colored by tier band, needle at score.
  const angle = Math.PI * (1 - score / 100)
  const x = 100 + 80 * Math.cos(angle)
  const y = 100 - 80 * Math.sin(angle)
  const arc = (from, to) => {
    const a1 = Math.PI * (1 - from / 100)
    const a2 = Math.PI * (1 - to / 100)
    return `M ${100 + 80 * Math.cos(a1)} ${100 - 80 * Math.sin(a1)} A 80 80 0 0 1 ${100 + 80 * Math.cos(a2)} ${100 - 80 * Math.sin(a2)}`
  }
  return (
    <svg viewBox="0 0 200 112" className="w-full max-w-[240px]" aria-hidden="true">
      <path d={arc(0, 39.5)} stroke="var(--color-crowd-high)" strokeWidth="14" fill="none" strokeLinecap="round" opacity=".35" />
      <path d={arc(40.5, 69.5)} stroke="var(--color-crowd-moderate)" strokeWidth="14" fill="none" opacity=".45" />
      <path d={arc(70.5, 100)} stroke="var(--color-crowd-low)" strokeWidth="14" fill="none" strokeLinecap="round" opacity=".45" />
      <path d={arc(0, Math.max(score, 1))} stroke="var(--color-brand)" strokeWidth="14" fill="none" strokeLinecap="round" />
      <circle cx={x} cy={y} r="9" fill="var(--color-surface)" stroke="var(--color-brand)" strokeWidth="4" />
    </svg>
  )
}

export default function CreditScoreCard({ credit }) {
  const POLICY = usePolicy()
  const tier = TIER_TEXT[credit.tier]
  const tone = credit.tier === 'normal' ? 'success' : credit.tier === 'limited' ? 'warning' : 'danger'
  return (
    <section id="credit" aria-labelledby="credit-title" className="card scroll-mt-24 p-5 md:p-6">
      <div className="flex items-center justify-between gap-2">
        <h2 id="credit-title" className="text-h3 font-semibold">{t('คะแนนเครดิต')}</h2>
        <Badge tone={tone}>{tier.label}</Badge>
      </div>

      <div className="mt-2 flex flex-col items-center">
        <Gauge score={credit.score} />
        <p className="-mt-12 text-[40px] leading-none font-bold tabular">{credit.score}</p>
        <p className="mt-1 text-sm text-ink-muted">
          {t('จาก 100 ·')} {credit.tier === 'suspended' && credit.suspendedUntil ? t`งดจองถึง ${formatTimestamp(credit.suspendedUntil)}` : tier.detail}
        </p>
      </div>

      <ul className="mt-5 grid grid-cols-3 gap-2 text-center text-xs">
        <li className={`rounded-control p-2 ${credit.tier === 'normal' ? 'bg-crowd-low-soft text-crowd-low-ink' : 'bg-surface-2 text-ink-muted'}`}>
          <span className="block font-bold tabular">≥ {POLICY.thresholds.limited}</span>{t('ปกติ')}
        </li>
        <li className={`rounded-control p-2 ${credit.tier === 'limited' ? 'bg-crowd-moderate-soft text-crowd-moderate-ink' : 'bg-surface-2 text-ink-muted'}`}>
          <span className="block font-bold tabular">{POLICY.thresholds.suspended}–{POLICY.thresholds.limited - 1}</span>{t('วันละ 1 ครั้ง')}
        </li>
        <li className={`rounded-control p-2 ${credit.tier === 'suspended' ? 'bg-crowd-high-soft text-crowd-high-ink' : 'bg-surface-2 text-ink-muted'}`}>
          <span className="block font-bold tabular">&lt; {POLICY.thresholds.suspended}</span>{t('งดจอง {0} วัน', POLICY.suspendDays)}
        </li>
      </ul>

      <details className="group mt-5 border-t border-border pt-3">
        <summary className="flex min-h-tap list-none items-center justify-between gap-2 font-semibold [&::-webkit-details-marker]:hidden">
          {t('ประวัติคะแนน')}
          <ChevronDown className="size-5 text-ink-muted transition-transform group-open:rotate-180" aria-hidden="true" />
        </summary>
        {!credit.history.length && <p className="py-3 text-sm text-ink-muted">{t('ยังไม่มีรายการ คะแนนจะเปลี่ยนเมื่อใช้งานครบรอบ ไม่มาตามนัด หรือยกเลิกกระชั้นชิด')}</p>}
        <ul className="mt-2 divide-y divide-border">
          {credit.history.map((h) => (
            <li key={h.id} className="flex items-start justify-between gap-3 py-2.5 text-sm">
              <span className="min-w-0">
                <span className="block">{t(h.label)}</span>
                <span className="block text-xs text-ink-subtle">
                  {formatTimestamp(h.at)}
                </span>
              </span>
              <span className={`shrink-0 font-bold tabular ${h.points < 0 ? 'text-danger' : 'text-success'}`}>
                {h.points > 0 ? `+${h.points}` : h.points}
              </span>
            </li>
          ))}
        </ul>
        <div className="mt-3 space-y-1 rounded-control bg-surface-2 p-3 text-xs text-ink-muted">
          <p className="font-semibold text-ink">{t('กติกาคะแนน')}</p>
          <p>{t('No-show {0} · ยกเลิกภายใน {1} นาทีก่อนเริ่ม {2} · ใช้ครบและเช็กอิน +{3}', POLICY.points.noShow, POLICY.lateCancelMin, POLICY.points.lateCancel, POLICY.points.completed)}</p>
        </div>
      </details>
    </section>
  )
}
