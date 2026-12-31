import type { Card, GameId } from './types'
import { byVersion, type MasterInfo } from './master'

/* Les « Mirror » japonaises, leurs sœurs chinoises, et les brillantes des autres jeux : chacune a sa feuille, différente des Reverse occidentales.
   Vérifié sur de vraies photos, extension par extension. Les dessins sont faits par scripts/reverses. */

/** sombre : le fond devient métallique et foncé, sauf le dessin. voile : la carte garde ses couleurs, le dessin est posé dessus et s'efface sur l'illustration. plein : même force partout, illustration comprise. */
export type Tone = 'sombre' | 'voile' | 'plein'
/** Le cadre de l'illustration change avec l'époque : HeartGold SoulSilver, Noir et Blanc, XY / Soleil et Lune, Épée et Bouclier, Écarlate et Violet. */
type Era = 'hgss' | 'bw' | 'xy' | 'sm' | 'swsh' | 'sv'
type Row = [look: string, tone: Tone, era: Era, flat?: 1]
/** Extensions japonaises (numéro TCGplayer) qui ont des Mirror. `flat` : leurs photos sont des images à plat, où le brillant ne se voit pas. */
const JP: Record<string, Row> = {
  24025: ['lisse', 'voile', 'hgss'], 24026: ['lisse', 'voile', 'hgss'], 24021: ['lisse', 'voile', 'hgss'], 24024: ['lisse', 'voile', 'hgss'],
  23912: ['lisse', 'sombre', 'bw'], 23887: ['etoiles', 'sombre', 'xy'], 23880: ['lisse', 'sombre', 'sm', 1], 23708: ['verre', 'sombre', 'sm'], 23709: ['lisse', 'sombre', 'sm'],
  23857: ['lisse', 'sombre', 'swsh'], 23858: ['lisse', 'sombre', 'swsh'], 23860: ['lisse', 'sombre', 'swsh'], 23861: ['lisse', 'sombre', 'swsh'], 23862: ['lisse', 'sombre', 'swsh'],
  23859: ['lisse', 'sombre', 'swsh'], 23852: ['lisse', 'sombre', 'swsh', 1], 23826: ['lisse', 'sombre', 'swsh', 1],
  23643: ['arcs', 'plein', 'swsh'], 23638: ['carres', 'plein', 'swsh'], 23644: ['confettis', 'plein', 'swsh'], 23645: ['bulles', 'plein', 'swsh'],
  23639: ['pokeballs', 'voile', 'swsh'], 23640: ['pokeballs', 'voile', 'swsh'], 23642: ['pokeballs', 'voile', 'swsh'],
  23599: ['pokeballs', 'voile', 'sv'], 23601: ['mosaique', 'plein', 'sv'], 23909: ['terastal', 'voile', 'sv'],
  24349: ['pokeballs', 'voile', 'sv'], 24350: ['pokeballs', 'voile', 'sv'], 24499: ['symbole', 'sombre', 'sv'], 24567: ['lisse', 'sombre', 'sv', 1], 24945: ['lisse', 'sombre', 'sv', 1],
}
/** Les extensions chinoises (Taïwan, Hong Kong) sorties avec les mêmes feuilles que le Japon. Start Deck 100, lui, n'a pas de Mirror en chinois. */
const ZH = new Set(['s4a', 's8a', 's8b', 's9a', 's10a', 's11a', 's12a', 'sv2a', 'sv4a', 'sv8a'])

const TAGS: [RegExp, string][] = [
  [/poke ?ball|pok[eé] ?ball/i, 'reverse-pokeball'], [/master ?ball/i, 'reverse-masterball'], [/energy/i, 'reverse-energie'], [/love ?ball/i, 'reverse-love-ball'], [/friend ?ball/i, 'reverse-copain-ball'],
  [/quick ?ball/i, 'reverse-rapide-ball'], [/dusk ?ball/i, 'reverse-sombre-ball'], [/team rocket/i, 'reverse-team-rocket'], [/mirror|reverse/i, 'reverse'],
]
const tagOf = (name: string) => name.match(/\((?=[^()]*(?:mirror|pattern))([^()]*)\)/i)?.[1]
/** La version d'une carte japonaise, d'après son nom chez TCGplayer (« Exeggcute (Poke Ball Pattern) »). */
export const jpVersion = (name: string): string => { const t = tagOf(name); return t ? TAGS.find(([re]) => re.test(t))?.[1] ?? 'normal' : 'normal' }
/** Le nom sans la version : « Exeggcute ». */
export const jpBase = (name: string) => { const t = tagOf(name); return (t ? name.replace(`(${t})`, '') : name).replace(/\s+/g, ' ').trim() }

const TYPES: Record<string, string> = { grass: 'plante', fire: 'feu', water: 'eau', lightning: 'electrique', psychic: 'psy', fighting: 'combat', darkness: 'obscurite', metal: 'metal', fairy: 'fee', dragon: 'dragon', colorless: 'incolore' }
/** Le brillant d'une carte, écrit court pour voyager avec elle : « dessin ton époque genre ». */
export function jpFoil(group: string, name: string, type = ''): string | undefined {
  const row = JP[group], v = jpVersion(name)
  if (!row || v === 'normal') return undefined
  let [look, tone] = row
  const kind = /energy/i.test(type) ? 'e' : /trainer/i.test(type) ? 't' : 'p'
  if (v === 'reverse-masterball') [look, tone] = group === '23909' ? ['terastal-master', 'voile'] : ['masterballs', 'sombre']
  if (look === 'symbole') { const t = v === 'reverse-energie' ? TYPES[type.toLowerCase()] : v.slice(8); if (!t) look = 'lisse'; else look = `symbole-${t}` }
  return `${look} ${tone} ${row[2]} ${kind}`
}
/** La photo de cette carte ne montre pas son brillant : c'est une image à plat. */
export const jpFlat = (group: string) => !!JP[group]?.[3]

type Box = [number, number, number, number]
const ART: Record<Era, Record<string, Box>> = {
  hgss: { p: [7, 9.5, 93, 51.5], t: [8, 15, 92, 52], e: [8, 15, 92, 52] }, bw: { p: [7, 9.5, 93, 51.5], t: [8, 17, 92, 52], e: [8, 17, 92, 52] }, xy: { p: [7, 9.5, 93, 51.5], t: [8, 17, 92, 52], e: [8, 17, 92, 52] },
  sm: { p: [7, 9.7, 93, 50.5], t: [7, 14, 93, 53], e: [4, 14.5, 96, 95] }, swsh: { p: [8, 9.7, 92, 50.5], t: [8, 14, 92, 53], e: [4, 14.5, 96, 95] }, sv: { p: [8, 9.7, 92, 50.5], t: [8, 14, 92, 53], e: [4, 14, 96, 95] },
}
export interface Foil { cls: string; img?: string; clip: string; art: string }
/** De quoi dessiner ce brillant : classes CSS, image, zone hors de l'illustration, et zone de l'illustration. */
export function foilStyle(foil: string): Foil {
  const [look, tone, era, kind] = foil.split(' ')
  const [l, t, r, b] = ART[era as Era]?.[kind] ?? [4, 3, 96, 58], art = `${l}% ${t}%, ${r}% ${t}%, ${r}% ${b}%, ${l}% ${b}%`
  return {
    cls: `${tone} f-${look.replace(/-.*/, '')}${era === 'art' ? ' in' : ''}`,
    img: ['lisse', 'arc', 'argent'].includes(look) ? undefined : `/reverses/jp-${look}.webp`,
    clip: kind === 'e' ? 'inset(3% 4% round 2%)' : `polygon(evenodd, 4.2% 3.1%, 95.8% 3.1%, 95.8% 96.9%, 4.2% 96.9%, 4.2% 3.1%, ${art}, ${l}% ${t}%)`,
    art: `polygon(${art})`,
  }
}

/** Le nom à montrer : sans la version ni le numéro, écrits ailleurs sur la fiche. */
export const cardTitle = (c: Card) => (c.game === 'pokemonjp' && jpVersion(c.name) !== 'normal' ? jpBase(c.name).replace(/\s*-\s*\d+\/\d+$/, '') : c.name)

/** Les cartes d'une même extension japonaise qui sont la même carte dans une autre version (Normale, Poké Ball, Masterball…), la Normale d'abord. */
export function jpTwins(card: Card, all: Card[]): Card[] {
  const id = (c: Card) => `${parseInt(c.number, 10)}|${jpBase(c.name).replace(/\s*-\s*\d+\/\d+$/, '').toLowerCase()}`
  const k = id(card), order = ['normal', 'reverse', 'reverse-pokeball', 'reverse-masterball']
  const at = (c: Card) => { const i = order.indexOf(jpVersion(c.name)); return i < 0 ? order.length : i }
  return /\d/.test(card.number) ? all.filter(c => c.number === card.number && id(c) === k).sort((a, b) => at(a) - at(b)) : []
}

/** Les versions des cartes chinoises : celles de la même carte japonaise, dans les extensions sorties avec ces feuilles. */
export function zhInfos(setId: string, cards: Card[], jp: Card[], prices: Record<string, MasterInfo['prices'][string]>): Record<string, MasterInfo> {
  if (!ZH.has(setId.toLowerCase())) return {}
  const by = new Map<number, Card[]>(), plain = new Map<number, string>()
  for (const c of jp) { const n = parseInt(c.number, 10); if (n && c.image && !c.extra?.v && !plain.has(n)) plain.set(n, c.image); if (n && c.extra?.v) by.set(n, [...(by.get(n) ?? []), c]) }
  const out: Record<string, MasterInfo> = {}
  for (const c of cards) {
    const mine = by.get(parseInt(c.number, 10))
    if (!mine) continue
    const info: MasterInfo = { versions: ['normal'], prices: prices[c.key] ? { normal: prices[c.key] } : {}, foils: {} }
    for (const m of mine) {
      const v = jpVersion(m.name), p = prices[m.key]
      if (info.versions.includes(v)) continue
      info.versions.push(v); info.foils![v] = m.extra!.v!
      if (p?.value != null && p.est !== 'ask') info.prices[v] = { value: p.value, currency: p.currency, updated: p.updated, source: 'Même carte en japonais', est: 'jp' }
    }
    // Terastal Fest : les photos chinoises montrent toutes la Reverse. Elles vont à la Reverse, et la Normale prend l'image japonaise, sans motif
    const own = plain.get(parseInt(c.number, 10))
    if (setId.toLowerCase() === 'sv8a' && info.versions.includes('reverse') && c.image.includes('tcgdex') && own) { info.pics = { reverse: c.image }; c.image = own }
    info.versions.sort(byVersion); out[c.key] = info
  }
  return out
}

/** Les autres jeux : la version brillante. Final Fantasy a de fines paillettes, Flesh and Blood et Lorcana brillent dans l'illustration ; les autres, un arc-en-ciel lisse sur toute la carte. */
const GAME: Record<GameId, string> = { fftcg: 'paillettes plein', lorcana: 'argent plein art', fab: 'arc plein art' }
export const gameFoil = (game: GameId) => GAME[game] ?? 'arc plein'
/** Normale et brillante, quand une même carte a les deux (le prix de la brillante est alors donné à part). */
export function foilInfo(card: Card, price: MasterInfo['prices'][string] | null): MasterInfo | undefined {
  const f = price?.by?.foil
  if (f == null || !price || card.game.startsWith('pokemon') || card.game === 'yugioh') return undefined
  return { versions: ['normal', 'foil'], prices: { normal: price, foil: { value: f, currency: price.currency, source: price.source, updated: price.updated } }, foils: { foil: gameFoil(card.game) } }
}
