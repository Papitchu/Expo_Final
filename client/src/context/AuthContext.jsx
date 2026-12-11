import { useCallback, useEffect, useMemo, useState } from 'react'
import { setUnauthorizedHandler } from '../services/api.js'
import { fetchMe, login as loginRequest, logout as logoutRequest } from '../services/auth.js'
import { devEvent } from '../utils/devMonitor.js'
import { AuthContext } from './auth.js'

export default function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [status, setStatus] = useState('loading')

  const clearSession = useCallback(() => {
    setUser(null)
    setStatus('anonymous')
  }, [])

  useEffect(() => {
    setUnauthorizedHandler(clearSession)
  }, [clearSession])

  // Returning visitor: the session cookie (7 days) is checked once on boot.
  useEffect(() => {
    fetchMe()
      .then((me) => {
        devEvent('auth', `Session restored · role ${me.role}`, { email: me.email, role: me.role })
        setUser(me)
        setStatus('authenticated')
      })
      .catch(() => {
        devEvent('auth', 'No session · signed out')
        clearSession()
      })
  }, [clearSession])

  const login = useCallback(async (email, password) => {
    let me
    try {
      me = await loginRequest(email, password)
    } catch (err) {
      devEvent('auth', `Login failed: ${err.message}`, { email, status: err.status })
      throw err
    }
    devEvent('auth', `Login OK · role ${me.role}`, { email: me.email, role: me.role })
    setUser(me)
    setStatus('authenticated')
  }, [])

  /** After an OTP flow the server has already started the session: just adopt the user. */
  const signIn = useCallback((me) => {
    devEvent('auth', `Signed in after email code · role ${me.role}`, { email: me.email, role: me.role })
    setUser(me)
    setStatus('authenticated')
  }, [])

  const logout = useCallback(async () => {
    await logoutRequest().catch(() => {})
    devEvent('auth', 'Logged out')
    clearSession()
  }, [clearSession])

  const value = useMemo(() => ({ user, status, login, signIn, logout }), [user, status, login, signIn, logout])
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
