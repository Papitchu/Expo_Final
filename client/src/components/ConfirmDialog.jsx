import { useEffect, useId, useRef } from 'react'
import { createPortal } from 'react-dom'
import { Button } from './ui.jsx'
import { t } from '../i18n/index.js'

/**
 * Small centred alertdialog for a consequential, hard-to-undo action.
 * Escape and the scrim cancel; focus starts on the safe choice and returns to the trigger on close.
 */
export default function ConfirmDialog({ title, children, confirmLabel, cancelLabel = t('ยกเลิก'), tone = 'danger', busy = false, onConfirm, onClose }) {
  const titleId = useId()
  const bodyId = useId()
  const boxRef = useRef(null)

  useEffect(() => {
    const opener = document.activeElement
    const onKey = (e) => {
      if (e.key === 'Escape') onClose()
      if (e.key !== 'Tab' || !boxRef.current) return
      const items = boxRef.current.querySelectorAll('button:not([disabled]), input:not([disabled])')
      const first = items[0]
      const last = items[items.length - 1]
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault()
        first.focus()
      }
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('keydown', onKey)
      if (opener instanceof HTMLElement) opener.focus()
    }
  }, [onClose])

  return createPortal(
    <div className="fixed inset-0 z-50 grid place-items-center p-4">
      <div aria-hidden="true" className="absolute inset-0 bg-scrim [animation:fade-in_150ms_ease-out]" onClick={onClose} />
      <div
        ref={boxRef}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={bodyId}
        className="card relative w-full max-w-[440px] space-y-4 p-6 shadow-overlay [animation:toast-in_150ms_ease-out]"
      >
        <h2 id={titleId} className="text-h3 font-semibold">{title}</h2>
        <div id={bodyId} className="space-y-2 text-sm text-ink-muted">{children}</div>
        <div className="flex flex-wrap justify-end gap-2 pt-1">
          <Button variant="secondary" onClick={onClose} autoFocus>{cancelLabel}</Button>
          <Button variant={tone} busy={busy} onClick={onConfirm}>{confirmLabel}</Button>
        </div>
      </div>
    </div>,
    document.body,
  )
}
