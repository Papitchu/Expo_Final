// App-wide feature switches and the booking policy from the server (/api/auth/features), shared
// by every screen. Admins change them in /admin/policies; setFeatures() / loadFeatures({ force })
// update open screens at once.
import { useEffect, useMemo, useSyncExternalStore } from 'react'
import { api } from './api.js'
import { POLICY } from './policy.js'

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

/** The booking policy in the client's shape: server values over the defaults in policy.js. */
export function policyOf(f) {
  const p = f?.policy
  if (!p) return POLICY
  return {
    ...POLICY,
    checkinGraceMin: p.checkinWindowMin,
    breakMin: p.breakMin,
    breakPassMin: p.mealBreakMin,
    bookingWindowDays: p.bookingWindowDays,
    maxHoursPerDay: p.maxHoursPerDay,
    examMode: p.examMode,
    defaultGroupMin: p.defaultGroupMin,
    groupWindowMin: p.groupWindowMin ?? POLICY.groupWindowMin,
    points: p.points,
    thresholds: p.thresholds,
    lateCancelMin: p.lateCancelMin,
    suspendDays: p.suspendDays,
    resetScore: p.resetScore,
  }
}

/** The live booking policy for rendering; re-renders when an admin saves a change. */
export function usePolicy() {
  const f = useFeatures()
  return useMemo(() => policyOf(f), [f])
}

/** The policy as last loaded, for plain functions outside React (defaults until loaded). */
export const currentPolicy = () => policyOf(features)

/** True only once the server has confirmed the credit system is on (hidden while loading). */
export function useCreditEnabled() {
  return useFeatures()?.creditScore === true
}

export const getCredit = () => api('/bookings/credit').then((data) => data.credit)
/** Admin: { settings, audit } (audit = recent changes, newest first). */
export const getSettings = () => api('/admin/settings')
export const saveSettings = (settings) => api('/admin/settings', { method: 'PUT', body: { settings } })
