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

/**
 * The same code in both languages: a known building's code; otherwise initials from the Latin
 * words of the Thai name, else from the English name (`nameEn`), else the Thai letters.
 */
export function buildingCode(name = '', nameEn = '') {
  if (KNOWN[name]) return KNOWN[name]
  const hasLatin = /[A-Za-z]/.test(name)
  if (!hasLatin && nameEn && /[A-Za-z]/.test(nameEn)) return initials(nameEn.replace(/\bbuilding\b/gi, ''))
  return initials(name)
}

function initials(name) {
  const words = name.replace(/^อาคาร\s*/, '').trim().split(/\s+/).filter(Boolean)
  const num = (words.findLast((w) => /^\d+$/.test(w)) ?? '').slice(-2)
  const latin = words.filter((w) => /[A-Za-z]/.test(w))
  if (latin.length) return latin.map((w) => w[0]).join('').toUpperCase().slice(0, 3) + num
  // Thai-only names: first two letters plus any number keep pins short.
  const thai = Array.from(words.filter((w) => !/^\d+$/.test(w)).join('')).slice(0, 2).join('')
  return thai + num || '•'
}
