import { useSyncExternalStore } from 'react'

/** Langue de l'appli. Le texte français sert de clé : t('Ma collection') → « My collection » en anglais. */
export const APP_LANGS = [
  { code: 'fr', tag: 'FR', name: 'Français' },
  { code: 'en', tag: 'EN', name: 'English' },
  { code: 'es', tag: 'ES', name: 'Español' },
] as const
export type AppLang = (typeof APP_LANGS)[number]['code']

/** L'anglais et l'espagnol pèsent lourd : ils ne sont chargés que si on s'en sert (en français, rien à télécharger). */
const DICT: Record<string, Record<string, string>> = {}
const LOAD: Record<string, () => Promise<{ default: Record<string, string> }>> = { en: () => import('../i18n/en'), es: () => import('../i18n/es') }
const load = async (l: string) => { if (LOAD[l] && !DICT[l]) DICT[l] = (await LOAD[l]()).default }
const KEY = 'cardora-langue'

function first(): AppLang {
  try {
    const s = localStorage.getItem(KEY)
    if (s === 'fr' || s === 'en' || s === 'es') return s
  } catch { /* rien */ }
  const n = (typeof navigator !== 'undefined' ? navigator.language : 'fr').slice(0, 2)
  return n === 'en' || n === 'es' ? n : 'fr'
}
let lang: AppLang = first()
if (typeof document !== 'undefined') document.documentElement.lang = lang
const subs = new Set<() => void>()
/** À attendre avant le premier affichage : la langue de l'appareil est chargée (sans réseau, on affiche en français). */
export const langReady = load(lang).catch(() => {})

export async function setAppLang(l: AppLang) {
  try { await load(l) } catch { return }
  lang = l
  try { localStorage.setItem(KEY, l) } catch { /* rien */ }
  document.documentElement.lang = l
  subs.forEach(f => f())
}
export const getAppLang = () => lang
/** Format des dates selon la langue de l'appli (« 13 déc. », « Dec 13 », « 13 dic »). */
export const loc = () => (lang === 'en' ? 'en-US' : lang === 'es' ? 'es-ES' : 'fr-FR')
/** Le mois en court dans la langue de l'appli, de 1 à 12 (« févr. », « Feb », « feb »). */
export const monthName = (m: number) => new Date(2026, m - 1, 15).toLocaleDateString(loc(), { month: 'short' })
/** Le jour et le mois, dans l'ordre de la langue (« 6 nov. », « Nov 6 », « 6 nov »). */
export const dayMonth = (d: string) => (lang === 'en' ? `${monthName(Number(d.slice(5, 7)))} ${Number(d.slice(8, 10))}` : `${Number(d.slice(8, 10))} ${monthName(Number(d.slice(5, 7)))}`)
export function useAppLang() {
  return useSyncExternalStore(f => { subs.add(f); return () => { subs.delete(f) } }, () => lang)
}

/** Traduit une phrase. Les {mots} entre accolades sont remplacés par les valeurs. */
export function t(s: string, v?: Record<string, string | number>) {
  let r = (lang !== 'fr' && DICT[lang]?.[s]) || s
  if (v) for (const k in v) r = r.split(`{${k}}`).join(String(v[k]))
  return r
}
/** Pluriel simple : t1(n, '{n} carte', '{n} cartes'). */
export const tn = (n: number, one: string, many: string, v?: Record<string, string | number>) => t(n > 1 ? many : one, { n, ...v })
