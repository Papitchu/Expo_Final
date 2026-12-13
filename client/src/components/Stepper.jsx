import { Check } from 'lucide-react'
import { t } from '../i18n/index.js'

/** Numbered step indicator. `steps` = labels; `current` is 1-based. */
export default function Stepper({ steps, current, onStep }) {
  return (
    <nav aria-label={t`ขั้นที่ ${current} จาก ${steps.length}`} className="border-b border-border px-5 py-3 md:px-6">
      <ol className="flex items-center gap-2">
        {steps.map((label, i) => {
          const n = i + 1
          const done = n < current
          const active = n === current
          return (
            <li key={label} className="flex min-w-0 flex-1 items-center gap-2 last:flex-none">
              <button
                type="button"
                disabled={!done}
                onClick={() => onStep(n)}
                aria-current={active ? 'step' : undefined}
                className="flex min-h-tap min-w-0 items-center gap-2 rounded-control text-left disabled:cursor-default"
              >
                <span
                  className={`grid size-7 shrink-0 place-items-center rounded-full text-sm font-bold tabular transition-colors ${
                    done
                      ? 'bg-primary text-on-primary'
                      : active
                        ? 'bg-primary-soft text-primary-soft-ink ring-2 ring-primary'
                        : 'bg-surface-2 text-ink-subtle'
                  }`}
                >
                  {done ? <Check className="size-4" aria-hidden="true" strokeWidth={3} /> : n}
                </span>
                <span className={`min-w-0 text-sm leading-tight ${active ? 'font-semibold text-ink' : 'text-ink-muted'} ${active ? '' : 'hidden sm:inline'}`}>
                  {label}
                </span>
              </button>
              {n < steps.length && <span aria-hidden="true" className={`h-0.5 min-w-4 flex-1 rounded-full ${done ? 'bg-primary' : 'bg-border'}`} />}
            </li>
          )
        })}
      </ol>
    </nav>
  )
}
