// Display names for buildings and spaces. Admins may give each an English name (`nameEn`,
// `buildingEn`); in English mode it is shown when set, otherwise the Thai name, so a name
// never renders blank. Keys, grouping and URLs keep using the Thai name and ids.
import { getLang } from './index.js'

const filled = (v) => typeof v === 'string' && v.trim() !== ''

/** `th` in Thai mode; `en` in English mode when set; never blank if either is set. */
export const localName = (th, en) => (getLang() === 'en' && filled(en) ? en : filled(th) ? th : en ?? '')

/** A space or building record: { name, nameEn }. */
export const placeName = (x) => localName(x?.name, x?.nameEn)

/** The building a space or booking belongs to: { building, buildingEn }. */
export const buildingName = (x) => localName(x?.building, x?.buildingEn)

/** Lower-cased text holding both languages, for search that works whichever one is showing. */
export const nameSearchText = (x) =>
  [x?.name, x?.nameEn, x?.building, x?.buildingEn].filter(filled).join(' ').toLocaleLowerCase()
