import { createContext, useContext } from 'react'

/** { data: Booking[] | null, error, loading, refresh } — polled once by AppLayout, shared by every page. */
export const BookingsContext = createContext(null)

export function useMyBookings() {
  const value = useContext(BookingsContext)
  if (!value) throw new Error('useMyBookings must be used inside <AppLayout>')
  return value
}
