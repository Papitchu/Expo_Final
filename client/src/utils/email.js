// Same rule as the server (src/services/rules.js › isKmuttEmail). The server is the real
// gate; this only gives an instant, clear message on the login form.
export const KMUTT_EMAIL_DOMAIN = 'mail.kmutt.ac.th'
const PATTERN = /^[^\s@]+@mail\.kmutt\.ac\.th$/

export function isKmuttEmail(email) {
  return typeof email === 'string' && PATTERN.test(email.trim().toLowerCase())
}
