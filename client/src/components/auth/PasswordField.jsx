import { Eye, EyeOff } from 'lucide-react'
import { useId, useState } from 'react'
import { AUTH_INPUT } from './fields.js'
import { t } from '../../i18n/index.js'

/** Password input with a show/hide toggle. `hint` sits under the field and is linked for screen readers. */
export default function PasswordField({ label, name = 'password', autoComplete, hint, labelAction, invalid, ...props }) {
  const [show, setShow] = useState(false)
  const id = useId()
  return (
    <div className="space-y-1.5">
      <div className="flex items-baseline justify-between gap-2">
        <label htmlFor={id} className="text-sm font-medium">{label}</label>
        {labelAction}
      </div>
      <span className="relative block">
        <input
          id={id}
          name={name}
          autoComplete={autoComplete}
          type={show ? 'text' : 'password'}
          aria-describedby={hint ? `${id}-hint` : undefined}
          aria-invalid={invalid || undefined}
          className={`${AUTH_INPUT} pr-12`}
          {...props}
        />
        <button
          type="button"
          onClick={() => setShow((v) => !v)}
          aria-label={show ? t('ซ่อนรหัสผ่าน') : t('แสดงรหัสผ่าน')}
          aria-pressed={show}
          className="absolute top-1/2 right-0.5 grid size-11 -translate-y-1/2 place-items-center rounded-control text-ink-muted hover:text-ink"
        >
          {show ? <EyeOff className="size-5" aria-hidden="true" /> : <Eye className="size-5" aria-hidden="true" />}
        </button>
      </span>
      {hint && <p id={`${id}-hint`} className="text-xs text-ink-subtle">{hint}</p>}
    </div>
  )
}
