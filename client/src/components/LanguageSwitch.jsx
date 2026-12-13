import { useLanguage } from '../i18n/index.js'

// The language names stay in their own language whichever is showing.
const OPTIONS = [
  { id: 'th', short: 'TH', name: 'ภาษาไทย' }, // i18n-ignore
  { id: 'en', short: 'EN', name: 'English' },
]

/**
 * TH / EN switch. Each language is named in itself, so the control is findable whichever
 * language is showing. Switching re-renders in place: form fields keep what was typed.
 */
const GROUP_LABEL = 'ภาษา · Language' // i18n-ignore

export default function LanguageSwitch({ className = '' }) {
  const { lang, setLang } = useLanguage()
  return (
    <div role="group" aria-label={GROUP_LABEL} className={`inline-flex shrink-0 rounded-pill border border-border bg-surface p-0.5 ${className}`}>
      {OPTIONS.map((o) => {
        const active = lang === o.id
        return (
          <button
            key={o.id}
            type="button"
            lang={o.id}
            aria-label={o.name}
            aria-pressed={active}
            onClick={() => setLang(o.id)}
            className={`min-h-10 min-w-11 rounded-pill px-2.5 text-xs font-bold tracking-wide transition-colors ${
              active ? 'bg-ink text-canvas' : 'text-ink-muted hover:bg-surface-2 hover:text-ink'
            }`}
          >
            {o.short}
          </button>
        )
      })}
    </div>
  )
}
