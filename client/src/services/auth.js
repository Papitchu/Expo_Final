import { api } from './api.js'

export const login = (email, password) =>
  api('/auth/login', { method: 'POST', body: { email, password } }).then((data) => data.user)
export const logout = () => api('/auth/logout', { method: 'POST' })
export const fetchMe = () => api('/auth/me').then((data) => data.user)

// Email OTP (src/routes/otp.js). Request calls answer { expiresInSec, resendInSec }.
export const requestRegister = (name, email, password) =>
  api('/auth/register/request', { method: 'POST', body: { name, email, password } })
export const verifyRegister = (email, code) =>
  api('/auth/register/verify', { method: 'POST', body: { email, code } }).then((data) => data.user)
export const forgotPassword = (email) => api('/auth/password/forgot', { method: 'POST', body: { email } })
export const resetPassword = (email, code, password) =>
  api('/auth/password/reset', { method: 'POST', body: { email, code, password } }).then((data) => data.user)
