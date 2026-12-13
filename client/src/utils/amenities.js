import {
  AirVent, CircleCheck, Coffee, Fan, GlassWater, Headphones, Info, Lamp, LockKeyhole, Plug, PenLine, Timer, Tv,
  Users, UtensilsCrossed, Volume1, VolumeX, Wifi,
} from 'lucide-react'
import { currentPolicy } from '../services/features.js'
import { FACILITIES, RULES, resolveFacility, resolveRule, ruleVars } from '../../../shared/spaceOptions.js'
import { getLang } from '../i18n/index.js'

// Presets live in shared/spaceOptions.js (the API uses the same list). This file adds icons
// and the helpers the web app needs.
export { FACILITIES, RULES }

const FACILITY_ICONS = {
  outlet: Plug, wifi: Wifi, desk: Lamp, group_table: Users, whiteboard: PenLine, tv_hdmi: Tv,
  ac: AirVent, quiet_zone: VolumeX, soundproof_pod: Headphones, lockers: LockKeyhole,
}
const RULE_ICONS = {
  strict_silence: VolumeX, low_volume: Volume1, no_food_drink: UtensilsCrossed, covered_bottles: GlassWater,
  min_group: Users, checkin_grace: Timer,
}
// Custom text an admin typed: a few common words still get a fitting icon.
const CUSTOM_ICONS = [[/กาแฟ|coffee/i, Coffee], [/พัดลม/, Fan], [/โคมไฟ/, Lamp]]

/** A preset's text in the current language; custom text an admin typed stays as typed. */
const localLabel = (item) => (getLang() === 'en' && item.en ? item.en : item.label)

export const facilityIcon = (key) => FACILITY_ICONS[key] ?? CircleCheck
export const ruleIcon = (key) => RULE_ICONS[key] ?? Info

/** A space's facilities → [{ value, key, label, en, Icon }], presets first in catalog order. */
export function spaceFacilities(space) {
  return (space?.amenities ?? []).map((value) => {
    const item = resolveFacility(value)
    const Icon = item.key ? FACILITY_ICONS[item.key] : CUSTOM_ICONS.find(([re]) => re.test(value))?.[1] ?? CircleCheck
    return { ...item, label: localLabel(item), Icon }
  })
}

/** Rule placeholders from the live policy: a room with no minimum of its own shows the default. */
function policyVars(space) {
  const p = currentPolicy()
  return ruleVars({ ...space, minGroupSize: space?.minGroupSize ?? p.defaultGroupMin }, p.checkinGraceMin)
}

/** A space's usage rules → [{ value, key, label, en, Icon }] with {n} and {grace} filled in. */
export function spaceRules(space) {
  const vars = policyVars(space)
  return (space?.rules ?? []).map((value) => {
    const item = resolveRule(value, vars)
    return { ...item, label: localLabel(item), Icon: ruleIcon(item.key) }
  })
}

/** Label for one stored value (admin chips). */
export const facilityLabel = (value) => localLabel(resolveFacility(value))
export const ruleLabel = (value, space) => localLabel(resolveRule(value, policyVars(space)))

/** Filter chips on /book: each matches a facility preset (legacy free text included). */
export const AMENITY_FILTERS = ['outlet', 'wifi', 'ac', 'quiet_zone', 'tv_hdmi', 'group_table'].map((key) => {
  const preset = FACILITIES.find((f) => f.key === key)
  return {
    id: key,
    get label() {
      return getLang() === 'en'
        ? preset.en.replace('High-speed ', '')
        : preset.label.replace(' ความเร็วสูง', '') // i18n-ignore (Thai label trimmed for the chip)
    },
    icon: FACILITY_ICONS[key],
  }
})

export function matchesAmenity(space, filterId) {
  if (!AMENITY_FILTERS.some((f) => f.id === filterId)) return true
  if (spaceFacilities(space).some((f) => f.key === filterId)) return true
  // A quiet zone is also implied by a silence rule.
  return filterId === 'quiet_zone' && spaceRules(space).some((r) => r.key === 'strict_silence')
}

/** Words to search on /book: the readable labels, not the stored keys. */
export const facilitySearchText = (space) => spaceFacilities(space).map((f) => `${f.label} ${f.en}`).join(' ')
