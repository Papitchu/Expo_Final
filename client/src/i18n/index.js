// Thai / English UI language.
//
// Thai is the source language: every piece of copy is written in Thai in the components and
// wrapped in t(), and the Thai text itself is the lookup key into the English dictionary
// (./en.js). That keeps the components readable and makes a missing translation fall back to
// Thai instead of showing a raw key.
//
//   t('ยกเลิก')                          plain text
//   t`จองได้สูงสุดวันละ ${cap} ชั่วโมง`   tagged template: key 'จองได้สูงสุดวันละ {0} ชั่วโมง'
//   t('ต้องมี {0} คน', n)                explicit placeholders
//   t(serverMessage)                     runtime text (API errors, shared/hours.js labels) is
//                                        matched against the dictionary's templates
//
// The language lives in localStorage ('seatsense-lang', default 'th') and in <html lang>.
// Changing it re-renders the app from the root (App subscribes), so nothing remounts and
// form state is kept. tests/i18n.test.js fails when a Thai string is not wrapped or has no
// English entry.
import { createElement, Fragment, useSyncExternalStore } from 'react'
import EN from './en.js'

export const LANGS = ['th', 'en']
const STORAGE_KEY = 'seatsense-lang'
const THAI = /[฀-๿]/

function initialLang() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (LANGS.includes(saved)) return saved
  } catch {
    // Storage blocked: use the default.
  }
  return 'th'
}

let lang = typeof window === 'undefined' ? 'th' : initialLang()
const listeners = new Set()
if (typeof document !== 'undefined') document.documentElement.lang = lang

export const getLang = () => lang

export function setLang(next) {
  if (!LANGS.includes(next) || next === lang) return
  lang = next
  try {
    localStorage.setItem(STORAGE_KEY, next)
  } catch {
    // Not persisted; still switches for this visit.
  }
  if (typeof document !== 'undefined') document.documentElement.lang = next
  for (const fn of listeners) fn()
}

const subscribe = (fn) => {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

/** BCP 47 locale for Intl (dates, numbers). Times stay in Asia/Bangkok wherever they are formatted. */
export const locale = (l = lang) => (l === 'en' ? 'en-GB' : 'th-TH')

/** { lang, setLang, t, locale } — subscribing re-renders the component when the language changes. */
export function useLanguage() {
  const current = useSyncExternalStore(subscribe, getLang, () => 'th')
  return { lang: current, setLang, t, locale: locale(current) }
}

// ---------- lookup ----------

const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

// Dictionary keys with placeholders, as regexes, for translating text built at runtime
// (server messages, shared/ labels). Most literal text first, so the most specific wins.
let templates = null
function templateList() {
  templates ??= Object.keys(EN)
    .filter((k) => /\{\d+\}/.test(k))
    .map((key) => {
      const order = []
      const source = key.split(/(\{\d+\})/).map((part) => {
        const m = /^\{(\d+)\}$/.exec(part)
        if (!m) return escapeRe(part)
        order.push(Number(m[1]))
        return '([\\s\\S]+?)'
      }).join('')
      return { key, re: new RegExp(`^${source}$`), order, weight: key.replace(/\{\d+\}/g, '').length }
    })
    .sort((a, b) => b.weight - a.weight)
  return templates
}

const cache = new Map()
function matchTemplate(text) {
  if (cache.has(text)) return cache.get(text)
  let out = null
  for (const { key, re, order } of templateList()) {
    const m = re.exec(text)
    if (!m) continue
    const values = []
    order.forEach((index, i) => { values[index] = translateText(m[i + 1]) })
    out = fill(EN[key], values)
    break
  }
  if (cache.size > 2000) cache.clear()
  cache.set(text, out)
  return out
}

/** English for one Thai string (exact entry, else a template match), or the text unchanged. */
function translateText(text) {
  if (lang !== 'en' || typeof text !== 'string' || !THAI.test(text)) return text
  const exact = EN[text]
  if (exact != null) return exact
  const trimmed = text.trim()
  if (trimmed !== text && EN[trimmed] != null) return text.replace(trimmed, EN[trimmed])
  return matchTemplate(text) ?? text
}

function fill(template, values) {
  if (!values.length) return template
  // English plurals: {0|seat|seats} picks a word by the count in value 0.
  const plain = template.replace(/\{(\d+)\|([^|}]*)\|([^}]*)\}/g, (_, i, one, many) => (Number(values[Number(i)]) === 1 ? one : many))
  const parts = plain.split(/\{(\d+)\}/)
  const hasNode = values.some((v) => v != null && typeof v === 'object')
  const out = parts.map((part, i) => (i % 2 ? values[Number(part)] ?? '' : part))
  // React elements as values (e.g. <strong>) → a fragment instead of "[object Object]".
  return hasNode ? createElement(Fragment, null, ...out) : out.join('')
}

/**
 * Marks Thai text kept in a module-level constant as a dictionary key without translating it
 * (it is read at import time). Translate where it is shown: t(STEPS[i]).
 */
export const tk = (text) => text

/**
 * Translate. Call as t('ข้อความ'), t('มี {0} คน', n) or as a tagged template t`มี ${n} คน`.
 * Thai is returned as-is while the language is Thai.
 */
export function t(first, ...values) {
  if (Array.isArray(first) && Object.prototype.hasOwnProperty.call(first, 'raw')) {
    const key = first.reduce((acc, part, i) => acc + (i ? `{${i - 1}}` : '') + part, '')
    return fill(lang === 'en' ? EN[key] ?? key : key, values)
  }
  if (!values.length) return translateText(first)
  return fill(lang === 'en' ? EN[first] ?? first : first, values)
}
