// App-wide feature switches from the server (/api/auth/features), shared by every screen.
// Admins change them in /admin/policies; setFeatures() updates open screens at once.
import { useEffect, useSyncExternalStore } from 'react'
import { api } from './api.js'

let features = null // null until loaded
let inflight = null
const listeners = new Set()

function emit(next) {
  features = next
  for (const l of listeners) l()
}

export function loadFeatures({ force = false } = {}) {
  if (inflight && !force) return inflight
  inflight = api('/auth/features')
    .then((data) => {
      emit(data.features)
      return data.features
    })
    .catch(() => {
      inflight = null // retry on the next screen; keep what we had
      return features
    })
  return inflight
}

export function setFeatures(patch) {
  emit({ ...(features ?? {}), ...patch })
}

const subscribe = (l) => {
  listeners.add(l)
  return () => listeners.delete(l)
}

/** { creditScore: boolean } or null while loading. Fetches once per page load. */
export function useFeatures() {
  const value = useSyncExternalStore(subscribe, () => features)
  useEffect(() => {
    if (!features) loadFeatures()
  }, [])
  return value
}

/** True only once the server has confirmed the credit system is on (hidden while loading). */
export function useCreditEnabled() {
  return useFeatures()?.creditScore === true
}

export const getCredit = () => api('/bookings/credit').then((data) => data.credit)
export const getSettings = () => api('/admin/settings').then((data) => data.settings)
export const saveSettings = (settings) => api('/admin/settings', { method: 'PUT', body: { settings } }).then((data) => data.settings)
