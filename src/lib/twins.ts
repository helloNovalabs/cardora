import type { Card } from './types'

/**
 * Cartes dont la source n'a pas la photo, mais dont on a retrouvé l'image ailleurs (relevé du 22/12/2026, src/data/twins/<jeu>.json) :
 * un numéro = le produit TCGplayer de la même carte dans une autre édition ; « tw:… » = la photo officielle de cette carte (Pokémon Taïwan) ; « jpo:… » = celle du site officiel japonais ;
 * sinon une adresse. Un « = » devant : c'est bien cette carte-là ; un « ~ » : la même carte dans une autre langue ou une autre édition.
 */
type Row = number | string
const FILES = import.meta.glob<{ default: Record<string, Row> }>('../data/twins/*.json')
const mem = new Map<string, Record<string, Row>>()
const at = (game: string) => `../data/twins/${game}.json`
const url = (v: Row): string => (typeof v === 'number' ? `https://tcgplayer-cdn.tcgplayer.com/product/${v}_400w.jpg`
  : /^[=~]/.test(v) ? url(v.slice(1))
  : v.startsWith('tw:') ? `https://asia.pokemon-card.com/tw/card-img/tw${v.slice(3)}.png`
  : v.startsWith('jpo:') ? `https://www.pokemon-card.com/assets/images/card_images/large/${v.slice(4)}` : v)

/** Lit une fois le fichier d'un jeu (vide si le jeu n'en a pas besoin, ou sans réseau). */
export async function loadTwins(game: string) {
  const f = FILES[at(game)]
  if (f && !mem.has(game)) await f().then(m => { mem.set(game, m.default) }).catch(() => {})
}
export const hasTwins = (game: string) => at(game) in FILES
const rowOf = (c: Card) => mem.get(c.game)?.[c.key.slice(c.game.length + 1)]
/** L'image retrouvée ('' si aucune). Il faut avoir appelé loadTwins avant. */
export const twinPic = (c: Card) => { const v = rowOf(c); return v == null ? '' : url(v) }
/** La carte est-elle montrée avec l'image d'une autre édition (ou d'une autre collection, pour le sport) ? */
export function fromTwin(c: Card) {
  if (c.extra?.tw) return true
  const v = rowOf(c)
  return v != null && !(typeof v === 'string' && /^(tw:|jpo:|=)/.test(v)) && c.image.replace('_in_1000x1000', '_400w').replace('/high.', '/low.') === url(v)
}
/** Complète les cartes sans image. Renvoie combien montrent une autre édition. */
export async function fillPics(game: string, cards: Card[]) {
  if (!hasTwins(game) || cards.every(c => c.image)) return 0
  await loadTwins(game)
  let n = 0
  for (const c of cards) if (!c.image && (c.image = twinPic(c)) && fromTwin(c)) n++
  return n
}
