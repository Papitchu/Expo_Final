import { useState } from 'react'

// Illustrated placeholders (PRODUCT.md › Evidence: no real photos yet). Always tagged "ภาพประกอบ".
const SCENES = {
  library: { bg: 'from-[#FFF1E6] to-[#FFE0C7] dark:from-[#2A1D14] dark:to-[#3A2414]', art: (
    <>
      <rect x="6" y="40" width="88" height="3" rx="1.5" fill="#1C1917" opacity=".8" />
      <rect x="12" y="14" width="7" height="26" rx="1.5" fill="#F37021" />
      <rect x="21" y="10" width="7" height="30" rx="1.5" fill="#C2410C" />
      <rect x="30" y="17" width="7" height="23" rx="1.5" fill="#FBBF24" />
      <path d="M40 40 46 15l6 1.6-6 23.4z" fill="#A8A29E" />
      <rect x="58" y="28" width="30" height="4" rx="2" fill="#1C1917" opacity=".85" />
      <path d="M62 32v8M84 32v8" stroke="#1C1917" strokeWidth="2.4" opacity=".85" />
      <circle cx="73" cy="21" r="5" fill="#22C55E" />
    </>
  ) },
  coworking: { bg: 'from-[#ECFDF3] to-[#D1FADF] dark:from-[#0F2318] dark:to-[#143322]', art: (
    <>
      <rect x="10" y="30" width="80" height="4" rx="2" fill="#1C1917" opacity=".85" />
      <path d="M16 34v10M84 34v10" stroke="#1C1917" strokeWidth="2.4" opacity=".85" />
      <rect x="20" y="16" width="20" height="13" rx="2" fill="#C2410C" />
      <rect x="46" y="18" width="18" height="11" rx="2" fill="#F37021" />
      <circle cx="76" cy="23" r="5" fill="#22C55E" />
      <rect x="70" y="27" width="12" height="3" rx="1.5" fill="#A8A29E" />
    </>
  ) },
  meeting: { bg: 'from-[#EEF2FF] to-[#E0E7FF] dark:from-[#161A33] dark:to-[#1E2347]', art: (
    <>
      <ellipse cx="50" cy="28" rx="26" ry="10" fill="#F37021" />
      <ellipse cx="50" cy="26" rx="26" ry="10" fill="#FBBF24" />
      {[[22, 15], [50, 11], [78, 15], [22, 41], [50, 45], [78, 41]].map(([cx, cy]) => (
        <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r="4.5" fill="#1C1917" opacity=".85" />
      ))}
    </>
  ) },
}

/** Venue photo with an illustrated fallback, labelled "ภาพประกอบ". */
export default function VenueThumb({ space, className = '', showTag = true }) {
  const [broken, setBroken] = useState(false)
  if (space.imageUrl && !broken) {
    return (
      <img
        src={space.imageUrl}
        alt=""
        loading="lazy"
        decoding="async"
        width="320"
        height="200"
        onError={() => setBroken(true)}
        className={`object-cover ${className}`}
      />
    )
  }
  const scene = SCENES[space.category] ?? SCENES.library
  return (
    <div className={`relative grid place-items-center overflow-hidden bg-gradient-to-br ${scene.bg} ${className}`}>
      <svg viewBox="0 0 100 52" className="h-[70%] w-[80%]" aria-hidden="true">{scene.art}</svg>
      {showTag && (
        <span className="absolute right-2 bottom-2 rounded-[6px] bg-surface/90 px-1.5 text-[11px] leading-5 font-medium text-ink-muted">
          ภาพประกอบ
        </span>
      )}
    </div>
  )
}
