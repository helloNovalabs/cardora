import { mainPic } from './subSeries'
import type { Card } from './types'

/** Les cartes géantes Pokémon (XXL). TCGplayer ne donne que leur nom et leur photo en anglais ; public/data/jumbos.json (scripts/jumbo.py)
 *  relie chacune à la même carte en taille normale : son nom et sa photo dans la langue de la collection. Le prix, lui, reste celui de la géante. */
export const JUMBO_SET = 'tcg-1528'
export const isJumbo = (c: Card) => c.game === 'pokemon' && /^\d+$/.test(c.id) && (c.setId === JUMBO_SET || c.setId === '1528')

type Pic = 0 | 1 | 2 // rien, TCGdex, site officiel
/** i : la carte TCGdex ; at : le chemin de sa photo ; en : sa photo anglaise ; puis, par langue, son nom et sa photo. */
export type JumboRow = { i: string; at?: string; en: Pic } & Partial<Record<'fr' | 'es' | 'de' | 'it' | 'pt', [name: string, pic: Pic]>>

/** Le nom sans ce que TCGplayer ajoute : « Raichu GX - SM90 (SM Black Star Promo) » → « Raichu GX ». Les 25 ans restent : c'est une autre carte. */
export const jumboName = (n: string) => n.replace(/\s+-\s*(?:Jumbo Card|[A-Z]*\d+[a-z]?(?:\/\w+)?(?:\s*[+&]\s*\d+\/\d+)?)(?=\s|$)/gi, '').replace(/\s+\d+\/\d+$/, '')
  .replace(/\s*[([](?!25th)[^)\]]*[)\]]/g, '').trim()

/** Une géante sans carte jumelle (série de Pokémon, promo de film…) : ce qu'il reste à traduire une fois les Pokémon en français. */
const wordsFr = (n: string) => n.replace(/,? and Legendary Pok[eé]mon/i, ' et Pokémon légendaires').replace(/ & Friends$/, ' et ses amis').replace(/,? (?:and|&) /g, ' et ').replace(/ Legends?$/, ' LÉGENDE').replace('Ho-oh', 'Ho-Oh')
  .replace(/^Rocket['’]s (.+)$/, '$1 de la Team Rocket')
  .replace(/^(_+)['’]s (.+)$/, '$2 de $1').replace(/^Shadow (.+)$/, '$1 obscur').replace(/^Dark (.+)$/, '$1 obscur').replace(/ at the Museum$/, ' au musée')
  .replace('(25th Anniversary)', '(25ᵉ anniversaire)')

/** Une carte géante dans la langue de la collection. `toFr` : les Pokémon en français, pour celles qui n'ont pas de carte jumelle. */
export function jumboIn(c: Card, row: JumboRow | undefined, lang: string, toFr: (n: string) => string, gx: (n: string) => string): Card {
  const en = c.en ?? c.name, l = lang as 'fr', mine = lang === 'en' || lang === 'ja' ? undefined : row?.[l]
  const dex = (x: string) => `https://assets.tcgdex.net/${x}/${row!.at}/low.webp`
  const own = mine?.[1] === 1 ? dex(lang) : mine?.[1] === 2 ? mainPic(row!.i, lang) : undefined
  const image = own ?? (row?.en ? dex('en') : c.image)
  const tail = /\(25th Anniversary\)/.test(en) ? ' (25th Anniversary)' : ''
  const name = mine ? mine[0] + tail : lang === 'fr' ? toFr(jumboName(en)) : jumboName(en)
  // Reliée, mais sans nom dans cette langue : elle n'y a jamais été imprimée
  const only = row && !mine && lang !== 'en' && lang !== 'ja'
  return { ...c, en, name: gx(lang === 'fr' ? wordsFr(name) : name), image, ...(only ? { langs: ['en'] } : {}) }
}

let table: Promise<Record<string, JumboRow>> | null = null
const rows = () => (table ??= fetch('/data/jumbos.json').then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json() as Promise<Record<string, JumboRow>> }).catch(e => { table = null; throw e }))

export async function jumboCards(cards: Card[], lang: string): Promise<Card[]> {
  const [t, { gx, loadMons, monsToFr }] = await Promise.all([rows(), import('./frNames')])
  if (lang === 'fr') await loadMons()
  return cards.map(c => jumboIn(c, t[c.id], lang, monsToFr, gx))
}
/** La photo est-elle anglaise ? (géante sans photo dans la langue choisie) */
export const jumboEnPic = (c: Card) => c.image.includes('tcgplayer') || c.image.includes('tcgdex.net/en/')
