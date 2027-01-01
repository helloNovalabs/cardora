import { cachedMap } from './cache'
import { plain } from './cardSearch'
import { esNamer } from './esNames'
import { getAppLang } from './i18n'
import { langPics, picLang } from './photosLangues'
import { tcgImage } from './tcg'
import type { GameId } from './types'

/** Les grandes catégories de la page « Produits », dans l'ordre où on les montre. */
export type CatId = 'booster' | 'display' | 'lot' | 'etb' | 'tripack' | 'duopack' | 'blister' | 'coffret' | 'pokebox' | 'minitin' | 'deck' | 'kit' | 'divers'
export const CATS: [CatId, string][] = [
  ['booster', 'Boosters'], ['display', 'Displays'], ['etb', 'Coffrets Dresseur d’élite'], ['coffret', 'Coffrets'], ['tripack', 'Tripacks'], ['duopack', 'Duopacks'], ['blister', 'Blisters'],
  ['pokebox', 'Pokébox'], ['minitin', 'Mini-boîtes'], ['lot', 'Lots de boosters'], ['deck', 'Decks'], ['kit', 'Kits d’avant-première'], ['divers', 'Divers'],
]
/** Hors Pokémon, une boîte en métal n'est pas une Pokébox. */
export const catLabel = (c: CatId, game: GameId) => (c === 'pokebox' && !game.startsWith('pokemon') ? 'Boîtes en métal' : CATS.find(x => x[0] === c)![1])

const RULES: [RegExp, CatId][] = [
  [/^(?!.*blister).*\b(winner|participation|judge|bonus) pack|collection.* booster pack\b/i, 'booster'],
  [/^extra booster:.*\bbox$/i, 'display'],
  [/primal origin -plus-/i, 'booster'], [/^secret lair|clue edition/i, 'coffret'], [/^disney lorcana: gateway$|land station|turtle team-up|web-slinger's kit|paradise resort|battle academy|card game classic|neo premium file|bulk runes/i, 'coffret'],
  [/mega[- ]pack(?!.*\b(tin|box|display|bundle|blister|special edition))/i, 'booster'], [/^(?!.*two-player).*\bstarter set\b/i, 'deck'],
  [/pre-rift|learn to play kit/i, 'kit'], [/two-player starter|2-player starter|deluxe edition|^illumineer's quest|gang briefcase/i, 'coffret'],
  [/elite trainer box|dresseur d.élite/i, 'etb'],
  [/build (&|and) battle|pre-?release|avant-première/i, 'kit'],
  [/\b(3|three|triple)[- ]?(booster )?(pack )?(pin )?blister|\b3[- ]pack\b|\btripack/i, 'tripack'],
  [/\b(2|two|double)[- ]?(booster )?(pack )?(pin )?blister|\b2[- ]pack\b(?=.*blister)|\bduopack/i, 'duopack'],
  [/^2 booster packs & .*pin/i, 'duopack'],
  [/blister|checklane/i, 'blister'],
  [/sleeved booster( pack)?$/i, 'booster'],
  [/battle decks?\b|trainer kit|let's play/i, 'deck'],
  [/collector'?s? (chest|bundle)|showcase/i, 'coffret'],
  [/mini[- ]?tins?\b|mini-boîte/i, 'minitin'],
  [/\btins?\b|pokébox|^boîte (poké|empilable)/i, 'pokebox'],
  [/booster bundle|lot de (\d+ )?boosters/i, 'lot'],
  [/booster (box|display)|\bdisplay\b/i, 'display'],
  [/collection pack$/i, 'booster'],
  [/\bdecks?\b|toolkit|(commander|starter|guild|challenger|trainer) kits?\b|\bintro pack|^commander \d{4}/i, 'deck'],
  [/launch kit|\bfat pack|special edition|collector'?s edition|draft night|battle kit/i, 'coffret'],
  [/box|collection|bundle|coffret|chest|calendar|trove|portfolio|\bset\b|\bcase\b|\bcube\b/i, 'coffret'],
  [/booster|\bpack\b/i, 'booster'],
]
/** La catégorie d'un produit, lue dans son nom TCGplayer (ou français, pour ceux sortis seulement en France). */
export const catOf = (name: string): CatId => RULES.find(([re]) => re.test(name))?.[1] ?? 'divers'

/** Un produit du catalogue : une seule case par produit différent. `en` : son nom TCGplayer, pour le chercher en anglais aussi. */
export interface Product { id: number; set: string; name: string; cat: CatId; image: string; date: string; ids: number[]; en: string }
/** Le fichier fait par scripts/produits.mjs. Photo : 1 = celle de TCGplayer, 0 = aucune, sinon son adresse. */
export type Row = [id: number, set: string, name: string, cat: CatId, image: string | 0 | 1, date: string, en?: string, others?: number[]]
export const fromRow = ([id, set, name, cat, img, date, en, others]: Row): Product =>
  ({ id, set, name, cat, image: img === 1 ? tcgImage(id) : img || '', date, en: en || name, ids: [id, ...(others ?? [])] })

export async function loadProducts(game: GameId): Promise<Product[]> {
  const file = getAppLang() === 'fr' ? 'fr' : 'en'
  const [raw, es] = await Promise.all([cachedMap<Row[], Product[]>(`/data/produits/${file}/${game}.json`, 24, l => l.map(fromRow), false), esNamer(game)])
  const list = es ? raw.map(p => ({ ...p, name: es(p.name) })) : raw
  // Les listes française et anglaise ont déjà leurs photos ; Pokémon montre celles de la langue choisie pour ses cartes, comme la fiche
  const pics = picLang(game)
  if (pics === file) return list
  const inLang = await langPics(pics)
  return list.map(p => ({ ...p, image: p.ids.map(inLang).find(Boolean) ?? p.image }))
}

/** Ce que les autres jeux ont pour les mêmes mots, jeu par jeu, dès que chaque liste est lue. */
export async function findElsewhere(games: GameId[], q: string, each: (game: GameId, list: Product[]) => void): Promise<void> {
  await Promise.all(games.map(g => loadProducts(g).then(l => { const list = findProducts(l, q); if (list.length) each(g, list) }, () => { /* ce jeu manque, les autres restent */ })))
}

const split = (s: string) => plain(s).split(/[^\p{L}\p{N}]+/u).filter(Boolean)
/** Tous les mots tapés sont dans le nom (français ou anglais), au singulier comme au pluriel. */
export function findProducts(list: Product[], q: string): Product[] {
  const words = split(q).filter(w => !['de', 'du', 'la', 'le', 'les', 'd', 'l'].includes(w)).map(w => (w.length > 4 ? w.replace(/s$/, '') : w)).map(w => (w === 'etb' ? 'elite' : /^pokebox/.test(w) ? 'tin' : w))
  if (!words.length) return list
  return list.filter(p => { const hay = split(`${p.name} ${p.en}`); return words.every(w => hay.some(h => h.startsWith(w))) })
}
