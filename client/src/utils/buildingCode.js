/**
 * Short codes for map pins (LIB, LX, CB2…). Buildings carry no code field, so the known campus
 * buildings are listed here and anything new falls back to initials derived from its name.
 */
// Building names are data (matched as typed), not UI copy.
const KNOWN = { // i18n-ignore
  หอสมุด: 'LIB',
  'อาคาร Learning Exchange': 'LX', // i18n-ignore
  อาคารกิจกรรมนักศึกษา: 'SAC',
  'อาคารเรียนรวม 2': 'CB2', // i18n-ignore
}

export function buildingCode(name = '') {
  if (KNOWN[name]) return KNOWN[name]
  const words = name.replace(/^อาคาร\s*/, '').trim().split(/\s+/).filter(Boolean)
  const num = (words.findLast((w) => /^\d+$/.test(w)) ?? '').slice(-2)
  const latin = words.filter((w) => /[A-Za-z]/.test(w))
  if (latin.length) return latin.map((w) => w[0]).join('').toUpperCase().slice(0, 3) + num
  // Thai-only names: first two letters plus any number keep pins short.
  const thai = Array.from(words.filter((w) => !/^\d+$/.test(w)).join('')).slice(0, 2).join('')
  return thai + num || '•'
}
