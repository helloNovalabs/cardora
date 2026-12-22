import { cachedJson } from './cache'
import { USD_TO_EUR } from './store'
import { getAppLang } from './i18n'
import type { GameId } from './types'

/* Les accessoires (sleeves, deck box, tapis, classeurs…), rangés d'avance dans public/data/accessoires.json
   par scripts/accessoires.py. */

export type AccType = 'sleeves' | 'boxes' | 'binders' | 'pages' | 'loaders' | 'mats'
export interface Acc { id: number; type: AccType; brand: string; game: GameId | ''; name: string; note: string; count: number; en: string; eur: number; img: string }
type Row = [number, AccType, string, GameId | '', string, string, number, string, number]

export const ACC_TYPES: [AccType, string, string][] = [
  ['sleeves', 'Sleeves', 'Pour glisser une carte'], ['boxes', 'Deck box', 'Pour ranger un deck'], ['binders', 'Classeurs', 'Pour ranger la collection'],
  ['pages', 'Feuilles de classeur', 'À mettre dans un classeur à anneaux'], ['loaders', 'Toploaders et étuis', 'Pour protéger une carte chère'], ['mats', 'Tapis de jeu', 'Pour jouer'],
]
const pic = (id: number) => `https://tcgplayer-cdn.tcgplayer.com/product/${id}_400w.jpg`

/** Le nom anglais sans ce qui gêne une recherche : jeu, taille de paquet, « Standard ». */
export const plainEn = (s: string) => s.replace(/&amp;/g, '&').replace(/\s*[[(][^\])]*[\])]/g, ' ')
  .replace(/^(pok[eé]mon tcg|magic: the gathering|yu-gi-oh!?|disney lorcana|one piece card game|digimon card game)\s*:?\s*/i, '').replace(/\bfor (magic(: the gathering)?|pok[eé]mon|yu-gi-oh!?)/i, '')
  .replace(/\b(standard( size| gaming)?|official)\b/gi, '').replace(/\s+/g, ' ').replace(/\s+([-:,])\s*$/, '').trim()

export function toAcc(r: Row): Acc {
  const [id, type, brand, game, fr, note, count, en, usd] = r
  const isFrench = getAppLang() === 'fr'
  return { id, type, brand, game, name: isFrench ? fr : plainEn(en), note: isFrench ? note : '', count, en, eur: Math.round(usd * USD_TO_EUR * 100) / 100, img: pic(id) }
}
export const loadAccessories = () => cachedJson<{ date: string; items: Row[] }>('/data/accessoires.json', 24).then(d => d.items.map(toAcc))

/** Ce qu'on tape chez les vendeurs : la marque et le nom anglais, imprimé tel quel sur le paquet. */
export const accQuery = (a: Acc) => { const n = plainEn(a.en); return new RegExp(a.brand.replace('é', '[eé]'), 'i').test(n) || a.brand === 'Bandai' || a.brand === 'Konami' ? n : `${a.brand} ${n}` }

/** Une image de chaque genre à tour de rôle, pour une bande variée. */
export function mixed(list: Acc[], n: number): Acc[] {
  const by = new Map<string, Acc[]>()
  for (const a of list) { const k = `${a.type}|${a.game}|${a.brand}`; by.set(k, [...(by.get(k) ?? []), a]) }
  const rows = [...by.values()], out: Acc[] = []
  for (let i = 0; out.length < n && rows.some(r => r[i]); i++) for (const r of rows) if (r[i] && out.length < n) out.push(r[i])
  return out
}
