/** Les coffrets Pokémon vendus en France : la galerie officielle de pokemon.com/fr (relevée le 21/12/2026, public/data/coffrets-fr.json). */
export interface FrBox { u: string; n: string; i: string; d: string; b: number; src: string }
export type BoxKind = 'etb' | 'collection' | 'boite' | 'lot' | 'deck'

let job: Promise<FrBox[]> | null = null
export const frBoxes = () => (job ??= fetch('/data/coffrets-fr.json').then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json() as Promise<FrBox[]> }).catch(e => { job = null; throw e }))

/** L'image officielle (l'emballage français, en 16/9). */
export const boxPic = (b: FrBox) => 'https://www.pokemon.com/static-assets/content-assets/' + b.i.replace('~', '/img/trading-card-game/series/incrementals/')
export const boxPage = (b: FrBox) => `https://www.pokemon.com/fr/jcc-pokemon/galerie-produits/${b.u}`

export function boxKind(n: string): BoxKind {
  if (/dresseur d.élite/i.test(n)) return 'etb'
  if (/^lots? de boosters/i.test(n)) return 'lot'
  if (/deck|académie|nécessaire/i.test(n) && !/création/i.test(n)) return 'deck'
  if (/^(mini.)?bo[iî]tes?\b/i.test(n) && !/surprise/i.test(n)) return 'boite'
  return 'collection'
}
/** « 1er trimestre 2027 » : pas encore sorti ? (le trimestre commence après aujourd'hui) */
export function boxSoon(d: string, now = new Date()): boolean {
  const m = d.match(/^(\d)\S* trimestre (\d{4})/)
  return !!m && new Date(Number(m[2]), (Number(m[1]) - 1) * 3, 1) > now
}

let bySrc: Map<string, FrBox> | null = null
/** L'emballage français d'un produit suivi chez TCGplayer (« 3/groupe/produit »), quand pokemon.com le montre. */
export async function frPicOf(src: string): Promise<string> {
  bySrc ??= new Map((await frBoxes()).filter(b => b.src).map(b => [b.src, b]))
  const b = bySrc.get(src)
  return b ? boxPic(b) : ''
}
