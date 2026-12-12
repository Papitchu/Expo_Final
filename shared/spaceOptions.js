// Preset facilities and usage rules for reading spaces. Shared by the API (src/) and the web
// app (client/) so both name them the same way. Plain data, no imports.
//
// spaces.amenities / spaces.rules store each preset by its `key` (e.g. 'wifi'). Any other
// string in those arrays is a custom item an admin typed, and is shown as written. Older
// rows hold free text (e.g. 'Wi-Fi'); `legacy` lets those still match a preset.

export const FACILITIES = [
  { key: 'outlet', label: 'ปลั๊กไฟ', en: 'Power outlets', legacy: /ปลั๊ก/ },
  { key: 'wifi', label: 'Wi-Fi ความเร็วสูง', en: 'High-speed Wi-Fi', legacy: /wi-?fi/i },
  { key: 'desk', label: 'โต๊ะเดี่ยว', en: 'Individual desk', legacy: /โต๊ะเดี่ยว/ },
  { key: 'group_table', label: 'โต๊ะกลุ่ม', en: 'Group table', legacy: /โต๊ะกลุ่ม/ },
  { key: 'whiteboard', label: 'ไวท์บอร์ด', en: 'Whiteboard', legacy: /ไวท์บอร์ด|whiteboard/i },
  { key: 'tv_hdmi', label: 'จอ Smart TV / HDMI', en: 'Smart TV / HDMI', legacy: /จอ|hdmi|tv/i },
  { key: 'ac', label: 'เครื่องปรับอากาศ', en: 'Air conditioning', legacy: /ปรับอากาศ|แอร์/ },
  { key: 'quiet_zone', label: 'โซนเงียบ', en: 'Quiet zone', legacy: /โซนเงียบ/ },
  { key: 'soundproof_pod', label: 'พ็อดเก็บเสียง', en: 'Soundproof pod', legacy: /เก็บเสียง/ },
  { key: 'lockers', label: 'ล็อกเกอร์', en: 'Lockers', legacy: /ล็อกเกอร์|locker/i },
]

export const RULES = [
  { key: 'strict_silence', label: 'งดใช้เสียงโดยเด็ดขาด', en: 'Strict silence', legacy: /^งดใช้เสียง(โดยเด็ดขาด)?$/ },
  { key: 'low_volume', label: 'พูดคุยได้ด้วยเสียงเบา', en: 'Low-volume discussion allowed', legacy: /เสียงเบา/ },
  { key: 'no_food_drink', label: 'ห้ามนำอาหารและเครื่องดื่มเข้า', en: 'No food or drinks', legacy: /ห้ามนำอาหาร/ },
  { key: 'covered_bottles', label: 'นำน้ำดื่มเข้าได้เฉพาะขวดมีฝาปิด', en: 'Covered water bottles only', legacy: /ขวด.*ฝา/ },
  // The minimum comes from the space (spaces.min_group_size), so the text always matches the rule the server enforces.
  { key: 'min_group', label: 'ห้องกลุ่มต้องมีอย่างน้อย {n} คน', en: 'Minimum {n} people for group rooms', legacy: null },
  { key: 'checkin_grace', label: 'เช็กอินภายใน {grace} นาทีหลังเริ่มรอบ', en: 'Check in within the {grace}-minute grace period', legacy: null },
]

const byKey = (list) => Object.fromEntries(list.map((o) => [o.key, o]))
const FACILITY_BY_KEY = byKey(FACILITIES)
const RULE_BY_KEY = byKey(RULES)

/** Default values for the {n} and {grace} placeholders. */
export const RULE_DEFAULTS = { n: 3, grace: 15 }

function fill(text, vars) {
  return text.replace(/\{(\w+)\}/g, (_, name) => String(vars[name] ?? RULE_DEFAULTS[name] ?? ''))
}

/**
 * One stored value → { key, label, en, preset }. `key` is the preset's key, or null for a
 * custom item. `vars` fills rule placeholders: { n: minGroupSize, grace: minutes }.
 */
function resolve(list, index, value, vars) {
  const exact = index[value]
  const preset = exact ?? list.find((o) => o.legacy && o.legacy.test(value))
  if (!preset) return { key: null, value, label: value, en: '', preset: false }
  return {
    key: preset.key,
    value,
    // A legacy free-text value keeps its own wording; only exact keys use the preset text.
    label: exact ? fill(preset.label, vars) : value,
    en: fill(preset.en, vars),
    preset: Boolean(exact),
  }
}

export const resolveFacility = (value) => resolve(FACILITIES, FACILITY_BY_KEY, value, {})
export const resolveRule = (value, vars = {}) => resolve(RULES, RULE_BY_KEY, value, vars)

export const isFacilityKey = (value) => Object.hasOwn(FACILITY_BY_KEY, value)
export const isRuleKey = (value) => Object.hasOwn(RULE_BY_KEY, value)

/**
 * People a meeting room needs before the booking is confirmed (spaces.min_group_size, set by
 * admins). 0 or 1 means no minimum: the booker alone confirms it. Unset falls back to 3.
 */
export const groupMinimum = (space) => {
  const n = Number(space?.minGroupSize ?? RULE_DEFAULTS.n)
  return Number.isFinite(n) ? Math.max(0, Math.trunc(n)) : RULE_DEFAULTS.n
}
/** True when a meeting room must gather friends via the QR invite before it is confirmed. */
export const needsGroup = (space) => groupMinimum(space) > 1

/** Placeholder values for a space's rules. */
export const ruleVars = (space, grace) => ({ n: space?.minGroupSize ?? RULE_DEFAULTS.n, grace: grace ?? RULE_DEFAULTS.grace })
