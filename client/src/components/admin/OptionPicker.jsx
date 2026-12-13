import { Check, Plus, X } from 'lucide-react'
import { useId, useState } from 'react'
import { t } from '../../i18n/index.js'

/**
 * Multi-select for a space's facilities or rules.
 *   options  presets: [{ key, label, en, Icon }]
 *   value    stored strings: preset keys and/or custom text
 *   onChange(next) with the new array; presets keep catalog order, custom items follow.
 * `name` adds a hidden input per value so the form can read it (FormData.getAll(name)).
 */
export default function OptionPicker({ legend, hint, options, value, onChange, name, labelFor = (v) => v, max = 30 }) {
  const id = useId()
  const [draft, setDraft] = useState('')
  const [error, setError] = useState('')
  const keys = new Set(options.map((o) => o.key))
  const custom = value.filter((v) => !keys.has(v))
  const full = value.length >= max

  function toggle(key) {
    if (value.includes(key)) return onChange(value.filter((v) => v !== key))
    if (full) return setError(t`เลือกได้สูงสุด ${max} รายการ`)
    setError('')
    const presets = options.map((o) => o.key).filter((k) => k === key || value.includes(k))
    onChange([...presets, ...custom])
  }

  function addCustom() {
    const text = draft.trim()
    if (!text) return
    if (text.length > 80) return setError(t('ยาวเกิน 80 ตัวอักษร'))
    if (value.some((v) => v === text || labelFor(v) === text)) return setError(t('มีรายการนี้แล้ว'))
    if (full) return setError(t`เลือกได้สูงสุด ${max} รายการ`)
    setError('')
    onChange([...value, text])
    setDraft('')
  }

  return (
    <fieldset className="min-w-0 space-y-2.5">
      <legend className="text-sm font-medium">
        {legend} <span className="font-normal text-ink-subtle tabular">{t('· เลือกแล้ว {0}', value.length)}</span>
      </legend>
      {hint && <p className="text-xs text-ink-subtle">{hint}</p>}
      <div className="flex flex-wrap gap-2">
        {options.map(({ key, label, Icon }) => {
          const on = value.includes(key)
          return (
            <button
              key={key}
              type="button"
              aria-pressed={on}
              onClick={() => toggle(key)}
              className={`inline-flex min-h-10 items-center gap-1.5 rounded-pill border px-3 text-sm font-medium transition-colors ${
                on
                  ? 'border-primary/50 bg-primary-soft text-primary-soft-ink'
                  : 'border-border bg-surface text-ink-muted hover:border-border-strong hover:text-ink'
              }`}
            >
              {on ? <Check className="size-4" aria-hidden="true" /> : Icon && <Icon className="size-4" aria-hidden="true" />}
              {label}
            </button>
          )
        })}
      </div>

      {custom.length > 0 && (
        <ul className="flex flex-wrap gap-2" aria-label={t`${legend} ที่เพิ่มเอง`}>
          {custom.map((v) => (
            <li key={v} className="inline-flex min-h-9 items-center gap-1 rounded-pill border border-dashed border-border-strong bg-surface-2 pr-1 pl-3 text-sm">
              {v}
              <button
                type="button"
                onClick={() => onChange(value.filter((x) => x !== v))}
                aria-label={t`ลบ ${v}`}
                className="grid size-7 place-items-center rounded-full text-ink-subtle hover:bg-surface hover:text-danger"
              >
                <X className="size-3.5" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="flex gap-2">
        <label htmlFor={`${id}-custom`} className="sr-only">{t('เพิ่ม{0}เอง', legend)}</label>
        <input
          id={`${id}-custom`}
          value={draft}
          maxLength={80}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault() // don't submit the whole form
              addCustom()
            }
          }}
          placeholder={t("เพิ่มรายการอื่น แล้วกด Enter")}
          className="min-h-10 min-w-0 flex-1 rounded-control border border-border-input bg-surface px-3 text-sm focus:border-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
        />
        <button
          type="button"
          onClick={addCustom}
          disabled={!draft.trim()}
          className="inline-flex min-h-10 items-center gap-1 rounded-control border border-border-strong px-3 text-sm font-medium text-ink hover:bg-surface-2 disabled:opacity-50"
        >
          <Plus className="size-4" aria-hidden="true" /> {t('เพิ่ม')}
        </button>
      </div>
      {error && <p role="alert" className="text-xs text-danger">{error}</p>}
      {name && value.map((v) => <input key={v} type="hidden" name={name} value={v} />)}
    </fieldset>
  )
}
