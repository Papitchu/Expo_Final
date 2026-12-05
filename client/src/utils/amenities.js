import { AirVent, Coffee, Fan, Lamp, Monitor, PenLine, Plug, VolumeX, Wifi } from 'lucide-react'

/** Filter chips on /book. `match` is tested against amenities and rules (sample data is free text). */
export const AMENITY_FILTERS = [
  { id: 'outlet', label: 'ปลั๊กไฟ', icon: Plug, match: /ปลั๊ก/ },
  { id: 'wifi', label: 'Wi-Fi', icon: Wifi, match: /wi-?fi/i },
  { id: 'ac', label: 'แอร์', icon: AirVent, match: /ปรับอากาศ/ },
  { id: 'quiet', label: 'โซนเงียบ', icon: VolumeX, match: /งดใช้เสียง|เงียบ/ },
  { id: 'screen', label: 'จอแสดงผล', icon: Monitor, match: /จอ/ },
]

const ICONS = [
  [/ปลั๊ก/, Plug],
  [/wi-?fi/i, Wifi],
  [/ปรับอากาศ/, AirVent],
  [/กาแฟ/, Coffee],
  [/พัดลม/, Fan],
  [/โคมไฟ/, Lamp],
  [/จอ/, Monitor],
  [/ไวท์บอร์ด/, PenLine],
]

export function amenityIcon(text) {
  return ICONS.find(([re]) => re.test(text))?.[1] ?? null
}

export function matchesAmenity(space, filterId) {
  const f = AMENITY_FILTERS.find((x) => x.id === filterId)
  if (!f) return true
  return [...(space.amenities ?? []), ...(space.rules ?? []), space.name].some((t) => f.match.test(t))
}
