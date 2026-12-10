import { useEffect, useState } from 'react'

const API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY
let loader = null

// Once Google Maps has failed in this tab (bad key, quota reached, blocked script), every map
// uses the SVG plan for the rest of the session instead of retrying and showing an empty box.
let broken = false
const brokenListeners = new Set()

export function markGoogleMapsBroken(reason) {
  if (broken) return
  broken = true
  console.warn(`Google Maps unavailable (${reason}); using the campus plan instead.`)
  for (const fn of brokenListeners) fn()
}

const RENDER_TIMEOUT_MS = 8_000

/**
 * Watch a freshly created map: when the key's quota is used up (or billing is off) the script
 * loads and no error event fires, but the map never draws. If no tiles arrive in time, treat
 * Google Maps as broken and call onFail so the caller swaps in the plan. Returns a cleanup.
 */
export function watchMapRenders(maps, map, onFail, ms = RENDER_TIMEOUT_MS) {
  let done = false
  const listener = maps.event.addListenerOnce(map, 'tilesloaded', () => {
    done = true
  })
  const timer = setTimeout(() => {
    if (done) return
    markGoogleMapsBroken('map did not render')
    onFail()
  }, ms)
  return () => {
    clearTimeout(timer)
    listener?.remove()
  }
}

function loadGoogleMaps() {
  if (loader) return loader
  loader = new Promise((resolve, reject) => {
    if (window.google?.maps?.importLibrary) return resolve(window.google.maps)
    const callback = `__seatsenseMaps${Date.now()}`
    const timer = setTimeout(() => reject(new Error('timeout')), 10_000)
    window[callback] = () => {
      clearTimeout(timer)
      resolve(window.google.maps)
    }
    // Called by the Maps API when the key is invalid or the referrer is not allowed.
    window.gm_authFailure = () => reject(new Error('auth'))
    const script = document.createElement('script')
    const params = new URLSearchParams({ key: API_KEY, v: 'weekly', loading: 'async', callback, language: 'th', region: 'TH' })
    script.src = `https://maps.googleapis.com/maps/api/js?${params}`
    script.async = true
    script.onerror = () => reject(new Error('network'))
    document.head.append(script)
  })
  loader.catch(() => { loader = null })
  return loader
}

/** status: 'off' (no key) | 'loading' | 'ready' | 'error'. Callers fall back to the SVG plan unless 'ready'. */
export function useGoogleMaps() {
  const [state, setState] = useState(() => ({ status: !API_KEY ? 'off' : broken ? 'error' : 'loading', maps: null }))

  useEffect(() => {
    if (!API_KEY || broken) return undefined
    let alive = true
    const onBroken = () => alive && setState({ status: 'error', maps: null })
    brokenListeners.add(onBroken)
    loadGoogleMaps().then(
      (maps) => alive && setState({ status: 'ready', maps }),
      (err) => {
        markGoogleMapsBroken(err?.message ?? 'load failed')
        if (alive) setState({ status: 'error', maps: null })
      },
    )
    // gm_authFailure can fire after the script loaded.
    const prev = window.gm_authFailure
    window.gm_authFailure = () => {
      prev?.()
      markGoogleMapsBroken('auth')
    }
    return () => {
      alive = false
      brokenListeners.delete(onBroken)
    }
  }, [])

  return state
}
