import { ImageIcon } from 'lucide-react'
import { useState } from 'react'
import { t } from '../i18n/index.js'

function Photo({ url, label, caption }) {
  const [broken, setBroken] = useState(false)
  if (broken) return null
  return (
    <figure className="min-w-0 space-y-1.5">
      <a href={url} target="_blank" rel="noreferrer" className="block overflow-hidden rounded-control ring-1 ring-border" aria-label={t`ดูรูป${label}ขนาดเต็ม`}>
        <img
          src={url}
          alt={`${label}: ${caption}`}
          loading="lazy"
          decoding="async"
          width="320"
          height="200"
          onError={() => setBroken(true)}
          className="aspect-[16/10] w-full object-cover transition-transform duration-200 hover:scale-[1.02] motion-reduce:transition-none"
        />
      </a>
      <figcaption className="text-xs">
        <span className="block font-semibold text-ink-muted">{label}</span>
        <span className="block break-words text-ink">{caption}</span>
      </figcaption>
    </figure>
  )
}

/**
 * Reference photos of where a booking is: building → reading area → zone. Only photos an
 * admin has uploaded are shown (no stand-ins), so people recognise the real place.
 */
export default function PlacePhotos({ building, area, zone, title = t('ภาพสถานที่'), className = '' }) {
  const photos = [
    building?.url && { ...building, label: t('อาคาร') },
    area?.url && { ...area, label: t('พื้นที่') },
    zone?.url && { ...zone, label: t('โซน') },
  ].filter(Boolean)
  if (!photos.length) return null
  return (
    <section aria-label={title} className={`space-y-2 ${className}`}>
      <p className="flex items-center gap-1.5 text-sm font-semibold">
        <ImageIcon className="size-4 text-ink-muted" aria-hidden="true" /> {title}
      </p>
      <div className={`grid gap-3 ${photos.length === 1 ? 'grid-cols-1 sm:max-w-sm' : photos.length === 2 ? 'grid-cols-2' : 'grid-cols-2 sm:grid-cols-3'}`}>
        {photos.map((p) => <Photo key={p.label} {...p} />)}
      </div>
    </section>
  )
}
