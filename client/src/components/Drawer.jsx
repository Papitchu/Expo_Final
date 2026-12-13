import { X } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { t } from '../i18n/index.js'

const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea,[tabindex]:not([tabindex="-1"])'

/**
 * Right drawer (≥ 768px) / full-screen sheet (phone). Traps focus, closes on Escape or scrim,
 * locks page scroll and returns focus to whatever opened it.
 */
export default function Drawer({ open, onClose, title, subtitle, header, footer, children, labelId = 'drawer-title' }) {
  const panelRef = useRef(null)
  const onCloseRef = useRef(onClose)
  useEffect(() => {
    onCloseRef.current = onClose
  })

  useEffect(() => {
    if (!open) return undefined
    const opener = document.activeElement
    const { overflow } = document.body.style
    document.body.style.overflow = 'hidden'
    panelRef.current?.querySelector('[data-autofocus]')?.focus()

    function onKey(e) {
      if (e.key === 'Escape') {
        e.stopPropagation()
        onCloseRef.current()
        return
      }
      if (e.key !== 'Tab' || !panelRef.current) return
      const nodes = [...panelRef.current.querySelectorAll(FOCUSABLE)].filter((n) => n.offsetParent !== null)
      if (!nodes.length) return
      const first = nodes[0]
      const last = nodes[nodes.length - 1]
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
      document.body.style.overflow = overflow
      if (opener instanceof HTMLElement) opener.focus()
    }
  }, [open])

  if (!open) return null

  return createPortal(
    <div className="fixed inset-0 z-50">
      <div aria-hidden="true" onClick={onClose} className="absolute inset-0 bg-scrim [animation:fade-in_200ms_ease-out]" />
      <section
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelId}
        className="absolute inset-0 flex flex-col bg-surface shadow-overlay [animation:sheet-in_200ms_cubic-bezier(.2,.8,.2,1)] md:inset-y-0 md:right-0 md:left-auto md:w-[460px] md:[animation:drawer-in_200ms_cubic-bezier(.2,.8,.2,1)] xl:w-[500px]"
      >
        <div className="flex items-start gap-3 border-b border-border px-5 pt-4 pb-4 md:px-6">
          <div className="min-w-0 flex-1">
            <h2 id={labelId} className="break-words text-h3 font-semibold">{title}</h2>
            {subtitle && <p className="break-words text-sm text-ink-muted">{subtitle}</p>}
          </div>
          <button
            type="button"
            data-autofocus
            onClick={onClose}
            aria-label={t("ปิด")}
            className="-mr-2 grid size-11 shrink-0 place-items-center rounded-control text-ink-muted hover:bg-surface-2 hover:text-ink"
          >
            <X className="size-5" aria-hidden="true" />
          </button>
        </div>
        {header}
        <div className="flex-1 overflow-y-auto overscroll-contain px-5 py-5 md:px-6">{children}</div>
        {footer && (
          <div className="border-t border-border bg-surface px-5 pt-4 pb-[calc(16px+env(safe-area-inset-bottom))] md:px-6">{footer}</div>
        )}
      </section>
    </div>,
    document.body,
  )
}
