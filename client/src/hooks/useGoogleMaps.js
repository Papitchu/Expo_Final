import { useEffect, useState } from 'react'

const API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY
let loader = null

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
  const [state, setState] = useState(() => ({ status: API_KEY ? 'loading' : 'off', maps: null }))

  useEffect(() => {
    if (!API_KEY) return undefined
    let alive = true
    loadGoogleMaps().then(
      (maps) => alive && setState({ status: 'ready', maps }),
      () => alive && setState({ status: 'error', maps: null }),
    )
    // gm_authFailure can fire after the script loaded.
    const prev = window.gm_authFailure
    window.gm_authFailure = () => {
      prev?.()
      if (alive) setState({ status: 'error', maps: null })
    }
    return () => { alive = false }
  }, [])

  return state
}
