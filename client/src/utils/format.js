import { t, locale } from '../i18n/index.js'
export const CATEGORIES = [
  { id: 'library', get label() { return t('ห้องสมุด') } },
  { id: 'coworking', label: 'Co-working' },
  { id: 'meeting', get label() { return t('ห้องประชุม') } },
]

export const categoryLabel = (id) => CATEGORIES.find((c) => c.id === id)?.label ?? id

export const STATUS_LABELS = {
  get pending_group() { return t('รอสมาชิกเข้าร่วม') },
  get confirmed() { return t('ยืนยันแล้ว') },
  get checked_in() { return t('เช็กอินแล้ว') },
  get cancelled() { return t('ยกเลิกแล้ว') },
  get expired() { return t('หมดอายุ') },
  get completed() { return t('เสร็จสิ้น') },
}

export const UPCOMING_STATUSES = ['pending_group', 'confirmed', 'checked_in']

/** Today's date (YYYY-MM-DD) in Thailand, matching the server, whatever the device's timezone. */
export function toDateString(date = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Bangkok' }).format(date)
}

export function addDays(dateString, days) {
  const date = new Date(`${dateString}T00:00:00Z`)
  date.setUTCDate(date.getUTCDate() + days)
  return date.toISOString().slice(0, 10)
}

export function slotLabel(slot) {
  const end = `${String(Number(slot.slice(0, 2)) + 1).padStart(2, '0')}:00`
  return `${slot}–${end}`
}

export function formatDate(dateString) {
  return new Date(`${dateString}T00:00:00`).toLocaleDateString(locale(), {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  })
}

export function formatTimestamp(iso) {
  // Campus time, whatever the device's zone (footer: all times are UTC+7).
  return new Date(iso).toLocaleString(locale(), { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Bangkok' })
}
