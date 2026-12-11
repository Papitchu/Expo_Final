import { createContext, useContext } from 'react'

/** { data: Booking[] | null, error, loading, refresh } — polled once by AppLayout, shared by every page. */
export const BookingsContext = createContext(null)

export function useMyBookings() {
  const value = useContext(BookingsContext)
  if (!value) throw new Error('useMyBookings must be used inside <AppLayout>')
  return value
}

/** { enabled, credit } — credit is the server's score (null while loading or when disabled). */
export const CreditContext = createContext({ enabled: false, credit: null })

export function useCredit() {
  return useContext(CreditContext)
}
