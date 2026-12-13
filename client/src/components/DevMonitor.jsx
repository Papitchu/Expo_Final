import { t } from '../i18n/index.js'
import { Bug, Check, Copy, Trash2, X } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { clearDevEvents, formatDevEvents, subscribeDevEvents } from '../utils/devMonitor.js'
import '../styles/devmonitor.css'

// The toggle is a small tab on the left edge, 30% up: clear of the bottom tab bar, drawer
// footers and primary buttons, which all sit at the bottom or right.
// Development only: main.jsx mounts this in its own React root when import.meta.env.DEV,
// so it keeps working even if the app itself crashes, and never ships in a production build.

const FILTERS = [
  { id: 'all', get label() { return t('ทั้งหมด') } },
  { id: 'error', label: 'Errors', types: ['error', 'log'] },
  { id: 'api', label: 'API', types: ['api'] },
  { id: 'route', label: 'Routes', types: ['route'] },
  { id: 'action', label: 'Actions', types: ['action', 'auth', 'qr', 'map'] },
]

const TYPE_STYLE = {
  error: 'bg-red-500/20 text-red-300',
  log: 'bg-red-500/10 text-red-200',
  api: 'bg-sky-500/15 text-sky-300',
  route: 'bg-violet-500/15 text-violet-300',
  action: 'bg-emerald-500/15 text-emerald-300',
  auth: 'bg-amber-500/15 text-amber-300',
  qr: 'bg-teal-500/15 text-teal-300',
  map: 'bg-lime-500/15 text-lime-300',
}

const isProblem = (e) => e.type === 'error' || e.type === 'log' || (e.type === 'api' && (e.detail?.status ?? 0) >= 400) || (e.type === 'api' && e.detail?.status === 0)

function statusTone(status) {
  if (!status) return 'text-red-300'
  if (status >= 500) return 'text-red-300'
  if (status >= 400) return 'text-amber-300'
  return 'text-emerald-300'
}

function EventRow({ event }) {
  const [open, setOpen] = useState(false)
  const time = new Date(event.at).toLocaleTimeString('en-GB', { hour12: false }) + `.${String(event.at % 1000).padStart(3, '0')}`
  const api = event.type === 'api' ? event.detail : null
  const hasDetail = event.detail !== undefined && !api?.compact
  return (
    <li className={`border-b border-white/5 px-3 py-2 ${isProblem(event) ? 'bg-red-500/[0.06]' : ''}`}>
      <button
        type="button"
        onClick={() => hasDetail && setOpen(!open)}
        aria-expanded={hasDetail ? open : undefined}
        className="flex w-full items-start gap-2 text-left"
      >
        <span className="shrink-0 pt-px text-[11px] text-stone-500 tabular-nums">{time}</span>
        <span className={`shrink-0 rounded px-1.5 text-[10px] leading-[18px] font-semibold uppercase ${TYPE_STYLE[event.type] ?? 'bg-white/10 text-stone-300'}`}>
          {event.type}
        </span>
        <span className="min-w-0 flex-1 break-words text-stone-200">
          {api ? (
            <>
              <span className="font-semibold">{api.method}</span> {api.path}{' '}
              <span className={`font-semibold ${statusTone(api.status)}`}>{api.status || 'ERR'}</span>{' '}
              <span className="text-stone-500">{api.ms} ms</span>
              {api.error && <span className="block text-amber-200/90">{api.error}</span>}
            </>
          ) : (
            event.message
          )}
        </span>
      </button>
      {open && hasDetail && (
        <pre className="mt-1.5 ml-[86px] max-h-48 overflow-auto rounded bg-black/40 p-2 text-[11px] whitespace-pre-wrap text-stone-300">
          {typeof event.detail === 'string' ? event.detail : JSON.stringify(event.detail, null, 2)}
        </pre>
      )}
    </li>
  )
}

export default function DevMonitor() {
  const [events, setEvents] = useState([])
  const [open, setOpen] = useState(() => sessionStorage.getItem('devMonitorOpen') === '1')
  const [filter, setFilter] = useState('all')
  const [copied, setCopied] = useState(false)
  const listRef = useRef(null)
  const stickRef = useRef(true)

  useEffect(() => subscribeDevEvents(setEvents), [])
  useEffect(() => {
    sessionStorage.setItem('devMonitorOpen', open ? '1' : '0')
  }, [open])

  const problems = useMemo(() => events.filter(isProblem).length, [events])
  // Badge = problems logged since the drawer was last closed (event ids only grow).
  const [seenId, setSeenId] = useState(0)
  const lastId = events.at(-1)?.id ?? 0
  const unseen = open ? 0 : events.filter((e) => e.id > seenId && isProblem(e)).length
  const show = useCallback(() => setOpen(true), [])
  const hide = useCallback(() => {
    setOpen(false)
    setSeenId(lastId)
  }, [lastId])

  // Ctrl/⌘ + Shift + D toggles the drawer.
  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'd') {
        e.preventDefault()
        if (open) hide()
        else show()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, show, hide])

  const shown = useMemo(() => {
    const f = FILTERS.find((x) => x.id === filter)
    if (!f?.types) return events
    return events.filter((e) => f.types.includes(e.type) || (filter === 'error' && isProblem(e)))
  }, [events, filter])

  // Follow new events while scrolled to the bottom.
  useEffect(() => {
    const el = listRef.current
    if (el && stickRef.current) el.scrollTop = el.scrollHeight
  }, [shown, open])

  async function copy() {
    const text = formatDevEvents(shown)
    try {
      await navigator.clipboard.writeText(text || '(no events)')
    } catch {
      // Clipboard blocked (e.g. no focus): fall back to a hidden textarea.
      const ta = Object.assign(document.createElement('textarea'), { value: text })
      document.body.append(ta)
      ta.select()
      document.execCommand('copy')
      ta.remove()
    }
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }

  return (
    <div className="font-mono text-xs" data-dev-monitor>
      {!open && (
        <button
          type="button"
          onClick={show}
          title="Dev monitor (Ctrl/⌘ + Shift + D)"
          aria-label={`Open dev monitor${unseen ? `, ${unseen} new problems` : ''}`}
          className="fixed bottom-[30%] left-0 z-[60] inline-flex h-9 items-center gap-1.5 rounded-r-full bg-stone-900/90 pr-3 pl-2 text-[11px] font-semibold text-stone-100 opacity-60 shadow-lg ring-1 ring-white/10 transition-opacity hover:opacity-100 focus-visible:opacity-100"
        >
          <Bug className="size-3.5" aria-hidden="true" />
          Dev
          {unseen > 0 && <span className="grid h-4 min-w-4 place-items-center rounded-full bg-red-500 px-1 text-[10px] text-white">{unseen}</span>}
        </button>
      )}

      {open && (
        <section
          aria-label="Dev event monitor"
          className="fixed inset-x-0 bottom-0 z-[60] flex h-[45dvh] flex-col border-t border-white/10 bg-stone-950/95 text-stone-200 shadow-2xl backdrop-blur md:inset-x-auto md:top-0 md:right-0 md:h-dvh md:w-[440px] md:border-t-0 md:border-l"
        >
          <header className="flex items-center gap-2 border-b border-white/10 px-3 py-2">
            <Bug className="size-4 text-amber-300" aria-hidden="true" />
            <h2 className="flex-1 text-[13px] font-semibold">
              Dev monitor <span className="font-normal text-stone-500">· {events.length} events · {problems} problems</span>
            </h2>
            <button type="button" onClick={copy} className="inline-flex h-8 items-center gap-1 rounded px-2 hover:bg-white/10" title="Copy the shown events as text">
              {copied ? <Check className="size-3.5 text-emerald-300" aria-hidden="true" /> : <Copy className="size-3.5" aria-hidden="true" />}
              {copied ? 'Copied' : 'Copy'}
            </button>
            <button type="button" onClick={clearDevEvents} className="inline-flex h-8 items-center gap-1 rounded px-2 hover:bg-white/10" title="Clear all events">
              <Trash2 className="size-3.5" aria-hidden="true" /> Clear
            </button>
            <button type="button" onClick={hide} className="grid size-8 place-items-center rounded hover:bg-white/10" aria-label="Close dev monitor">
              <X className="size-4" aria-hidden="true" />
            </button>
          </header>
          <div role="tablist" aria-label="Filter events" className="flex gap-1 border-b border-white/10 px-2 py-1.5">
            {FILTERS.map((f) => {
              const count = f.types ? events.filter((e) => f.types.includes(e.type) || (f.id === 'error' && isProblem(e))).length : events.length
              return (
                <button
                  key={f.id}
                  type="button"
                  role="tab"
                  aria-selected={filter === f.id}
                  onClick={() => setFilter(f.id)}
                  className={`h-7 rounded px-2 ${filter === f.id ? 'bg-white/15 text-white' : 'text-stone-400 hover:text-stone-200'}`}
                >
                  {f.label} <span className="text-stone-500 tabular-nums">{count}</span>
                </button>
              )
            })}
          </div>
          <ol
            ref={listRef}
            onScroll={(e) => {
              const el = e.currentTarget
              stickRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 24
            }}
            className="flex-1 overflow-y-auto"
            aria-live="off"
          >
            {shown.length ? (
              shown.map((e) => <EventRow key={e.id} event={e} />)
            ) : (
              <li className="p-6 text-center text-stone-500">No events yet</li>
            )}
          </ol>
          <footer className="border-t border-white/10 px-3 py-1.5 text-[11px] text-stone-500">
            Dev build only · Ctrl/⌘ + Shift + D toggles · click an event for details
          </footer>
        </section>
      )}
    </div>
  )
}
