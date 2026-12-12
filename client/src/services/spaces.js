import { api } from './api.js'

export const listSpaces = () => api('/spaces').then((data) => data.spaces)
/** { day, slots }: the building's hours on that date and the bookable slots inside them. */
export const getAvailability = (id, date) =>
  api(`/spaces/${encodeURIComponent(id)}/availability?date=${date}`).then(({ day, slots }) => ({ day, slots }))
