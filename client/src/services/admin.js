import { api } from './api.js'

const enc = encodeURIComponent

/* ---------- catalog: buildings, reading areas, zones, seats ---------- */

export const getCatalog = () => api('/admin/catalog')

export const createBuilding = (input) => api('/admin/buildings', { method: 'POST', body: input })
export const updateBuilding = (id, input) => api(`/admin/buildings/${enc(id)}`, { method: 'PATCH', body: input })
export const deleteBuilding = (id) => api(`/admin/buildings/${enc(id)}`, { method: 'DELETE' })

/* ---------- opening hours: weekly schedule, date exceptions, maintenance switch ---------- */
// Changes that strand active bookings answer 409 until `acknowledgeConflicts: true`;
// `cancelAffected: true` also cancels those bookings. `hoursImpact` previews without saving.

export const hoursImpact = (id, change) => api(`/admin/buildings/${enc(id)}/hours/impact`, { method: 'POST', body: change })
export const bookingLoad = (id) => api(`/admin/buildings/${enc(id)}/booking-load`).then((d) => d.load)
export const saveWeeklyHours = (id, weekly, opts = {}) =>
  api(`/admin/buildings/${enc(id)}/hours`, { method: 'PUT', body: { weekly, ...opts } })
export const saveOverride = (id, date, override, opts = {}) =>
  api(`/admin/buildings/${enc(id)}/overrides/${enc(date)}`, { method: 'PUT', body: { ...override, ...opts } })
export const removeOverride = (id, date, opts = {}) =>
  api(`/admin/buildings/${enc(id)}/overrides/${enc(date)}`, { method: 'DELETE', body: opts })
export const setMaintenance = (ids, on, note, opts = {}) =>
  api('/admin/buildings/maintenance', { method: 'POST', body: { ids, on, note, ...opts } })

export const createSpace = (input) => api('/admin/spaces', { method: 'POST', body: input })
export const updateSpace = (id, input) => api(`/admin/spaces/${enc(id)}`, { method: 'PATCH', body: input })
export const deleteSpace = (id) => api(`/admin/spaces/${enc(id)}`, { method: 'DELETE' })

export const createZone = (spaceId, input) => api(`/admin/spaces/${enc(spaceId)}/zones`, { method: 'POST', body: input })
export const updateZone = (id, input) => api(`/admin/zones/${enc(id)}`, { method: 'PATCH', body: input })
export const deleteZone = (id) => api(`/admin/zones/${enc(id)}`, { method: 'DELETE' })

export const addSeats = (spaceId, input) => api(`/admin/spaces/${enc(spaceId)}/seats`, { method: 'POST', body: input })
export const updateSeat = (id, input) => api(`/admin/seats/${enc(id)}`, { method: 'PATCH', body: input })
export const deleteSeat = (id) => api(`/admin/seats/${enc(id)}`, { method: 'DELETE' })

/* ---------- reference images: kind = 'buildings' | 'spaces' | 'zones' ---------- */

export const uploadImage = (kind, id, file) =>
  api(`/admin/${kind}/${enc(id)}/image`, { method: 'PUT', file }).then((data) => data.imageUrl)
export const removeImage = (kind, id) => api(`/admin/${kind}/${enc(id)}/image`, { method: 'DELETE' })

/* ---------- QR check-in (staff) ---------- */

export const lookupCheckin = (code) => api(`/admin/checkin/${enc(code)}`)
export const verifyCheckin = (code, headcount) =>
  api(`/admin/checkin/${enc(code)}`, { method: 'POST', body: { headcount } })

/* ---------- Floor monitor, Patrol, analytics (staff) ---------- */

export const getFloor = (spaceId) => api(`/admin/floor/${enc(spaceId)}`)
export const getFloors = () => api('/admin/floor').then((d) => d.floors)
/** A seat the system released was checked and is clear (`cleared = false` undoes it). */
export const setSeatCleared = (bookingId, cleared = true) =>
  api(`/admin/floor/cleared/${enc(bookingId)}`, { method: cleared ? 'POST' : 'DELETE' })
export const getAnalytics = (days) => api(`/admin/analytics?days=${days}`)

/* ---------- Staff access list (admin) ---------- */

export const listStaff = () => api('/admin/staff')
export const addStaff = (email) => api('/admin/staff', { method: 'POST', body: { email } })
export const removeStaff = (email) => api(`/admin/staff/${enc(email)}`, { method: 'DELETE' })
