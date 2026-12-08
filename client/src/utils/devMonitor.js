// Dev-only event log behind the floating "Dev" button (components/DevMonitor.jsx).
//
// devEvent() is safe to call anywhere: in a production build `import.meta.env.DEV` is false,
// so every call returns at once and main.jsx never loads the monitor UI. Set
// VITE_DEV_MONITOR=false in client/.env to turn it off during development too.
//
// Event types: error · api · route · action · auth · qr · map · log

export const DEV_MONITOR_ENABLED = import.meta.env.DEV && import.meta.env.VITE_DEV_MONITOR !== 'false'

const MAX_EVENTS = 300
let events = []
let nextId = 1
const listeners = new Set()

function emit() {
  for (const listener of listeners) listener(events)
}

/** Records one event. `detail` is any JSON-friendly value shown under the message. */
export function devEvent(type, message, detail) {
  if (!DEV_MONITOR_ENABLED) return
  events = [...events.slice(-(MAX_EVENTS - 1)), { id: nextId++, at: Date.now(), type, message: String(message), detail }]
  emit()
}

export function subscribeDevEvents(listener) {
  listeners.add(listener)
  listener(events)
  return () => listeners.delete(listener)
}

export function clearDevEvents() {
  events = []
  emit()
}

/** Plain-text log for pasting into an issue or chat. */
export function formatDevEvents(list = events) {
  return list
    .map((e) => {
      const time = new Date(e.at).toISOString().slice(11, 23)
      const detail = e.detail === undefined ? '' : `\n    ${safeJson(e.detail)}`
      return `[${time}] ${e.type.toUpperCase().padEnd(6)} ${e.message}${detail}`
    })
    .join('\n')
}

export function safeJson(value) {
  try {
    return typeof value === 'string' ? value : JSON.stringify(value)
  } catch {
    return String(value)
  }
}

const errorDetail = (error) =>
  error instanceof Error ? { name: error.name, message: error.message, stack: error.stack?.split('\n').slice(0, 6).join('\n') } : error

let installed = false

/**
 * Hooks the browser once, before React renders, so boot errors are caught too:
 * uncaught errors, unhandled promise rejections, console.error and route changes.
 * API calls are logged by services/api.js.
 */
export function installDevMonitor() {
  if (!DEV_MONITOR_ENABLED || installed) return
  installed = true

  window.addEventListener('error', (e) => {
    // Resource load failures (img/script) have no message; report the URL instead.
    const target = e.target
    if (target && target !== window && (target.src || target.href)) {
      devEvent('error', `Failed to load ${target.tagName?.toLowerCase()}`, { url: target.src || target.href })
      return
    }
    devEvent('error', e.message || 'Uncaught error', { source: `${e.filename}:${e.lineno}:${e.colno}`, ...errorDetail(e.error) })
  }, true)

  window.addEventListener('unhandledrejection', (e) => {
    const reason = e.reason
    devEvent('error', `Unhandled promise rejection: ${reason?.message ?? safeJson(reason)}`, errorDetail(reason))
  })

  const originalError = console.error
  console.error = (...args) => {
    originalError.apply(console, args)
    const text = args.map((a) => (a instanceof Error ? a.message : typeof a === 'string' ? a : safeJson(a))).join(' ')
    devEvent('log', `console.error: ${text.slice(0, 300)}`)
  }

  // React Router navigates with history.pushState / replaceState; back/forward fire popstate.
  let lastPath = location.pathname + location.search
  const routeChanged = (how) => {
    const path = location.pathname + location.search
    if (path === lastPath) return
    devEvent('route', `${how} ${path}`, { from: lastPath })
    lastPath = path
  }
  for (const method of ['pushState', 'replaceState']) {
    const original = history[method]
    history[method] = function (...args) {
      const result = original.apply(this, args)
      routeChanged(method === 'pushState' ? 'navigate' : 'replace')
      return result
    }
  }
  window.addEventListener('popstate', () => routeChanged('back/forward'))

  devEvent('route', `load ${lastPath}`)
}
