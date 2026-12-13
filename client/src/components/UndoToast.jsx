import { CheckCircle2 } from 'lucide-react'
import { useEffect } from 'react'
import { createPortal } from 'react-dom'
import { useNow } from '../hooks/useNow.js'
import { t } from '../i18n/index.js'

/** Bottom toast with an Undo action; auto-dismisses after `ms` (default 5 s). */
export default function UndoToast({ toast, onUndo, onDone, ms = 5000 }) {
  const now = useNow(250)
  useEffect(() => {
    if (!toast) return undefined
    const id = setTimeout(onDone, ms - (Date.now() - toast.at))
    return () => clearTimeout(id)
  }, [toast, onDone, ms])
  if (!toast) return null
  const left = Math.max(0, Math.ceil((ms - (now - toast.at)) / 1000))
  return createPortal(
    <div className="pointer-events-none fixed inset-x-0 bottom-[calc(var(--spacing-tabbar)+env(safe-area-inset-bottom)+12px)] z-50 flex justify-center px-4 md:bottom-6">
      <div
        role="status"
        className="pointer-events-auto flex w-full max-w-md items-center gap-3 rounded-card bg-ink py-2 pr-2 pl-4 text-canvas shadow-overlay [animation:toast-in_200ms_ease-out]"
      >
        <CheckCircle2 className="size-5 shrink-0" aria-hidden="true" />
        <p className="min-w-0 flex-1 text-sm font-medium">{toast.message}</p>
        <button
          type="button"
          onClick={onUndo}
          className="min-h-tap shrink-0 rounded-control px-4 text-sm font-bold text-brand hover:bg-white/10 dark:text-[#9A3412] dark:hover:bg-black/5"
        >
          {t('เลิกทำ')} <span className="tabular font-medium opacity-70">({left})</span>
        </button>
      </div>
    </div>,
    document.body,
  )
}
