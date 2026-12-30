import type { PackType, ScanRead } from './scanTypes'

/** Comment un booster est emballé, d'après son nom TCGplayer. null : autre chose qu'un booster à l'unité (display, lot, carton…). */
export function packOf(name: string): PackType | null {
  const n = name.toLowerCase()
  if (/^code card|\bcase\b|display|bundle|set of|\bart\b|fun pack|\bbox\b|\bdeck\b/.test(n)) return null
  if (/(3|three)[- ]pack blister/.test(n)) return 'tripack'
  if (/(2|two)[- ]pack blister|(\d+)[- ]pack blister/.test(n) && !/\b1[- ]pack/.test(n)) return null
  if (/blister/.test(n)) return 'blister'
  if (/sleeved booster/.test(n)) return 'sleeved'
  return /booster( pack)?\s*([[(].*)?$/.test(n) ? 'loose' : null
}
/** Le numéro du blister français ajouté par frBlister. */
export const FR_BLISTER = -1
export const PACKS: PackType[] = ['loose', 'sleeved', 'blister', 'tripack']

type Named = { id: number; name: string; price: { value: number | null } | null }
/** Les boosters de l'extension, rangés par emballage ; dans chacun, le moins cher d'abord (jamais le prix d'un autre emballage). */
export function byPack<T extends Named>(items: T[]): { pack: PackType; items: T[] }[] {
  const cost = (x: T) => x.price?.value ?? Infinity
  return PACKS.map(pack => ({ pack, items: items.filter(x => packOf(x.name) === pack).sort((a, b) => Number(b.id === FR_BLISTER) - Number(a.id === FR_BLISTER) || cost(a) - cost(b) || 0) })).filter(g => g.items.length)
}
const flat = (t: string) => t.toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g, '')
/** Le booster photographié : le bon emballage, puis la carte promo lue sur le blister. null si l'IA n'a pas vu un booster. */
export function bestPack<T extends Named>(read: ScanRead, items: T[]): { item: T; sure: boolean } | null {
  if (read.productType !== 'booster' && !read.pack) return null
  const all = byPack(items), g = all.find(x => x.pack === (read.pack ?? 'loose')) ?? (read.pack ? null : all[0])
  if (!g) return null
  const promo = read.promo ? flat(read.promo) : ''
  const hit = promo.length > 2 ? g.items.find(x => flat(x.name.match(/[[(](.+?)[\])]/)?.[1] ?? '').includes(promo)) : undefined
  // Pas de carte promo sur la photo (les blisters français) : le blister ordinaire le moins cher, pas le « premium ».
  const plain = g.items.find(x => x.id === FR_BLISTER) ?? g.items.find(x => !/premium/i.test(x.name)) ?? g.items[0]
  return { item: hit ?? plain, sure: !!read.pack && read.confidence >= 0.6 && (!!hit || !promo || g.items.length === 1 || plain.id === FR_BLISTER) }
}
/**
 * Le blister vendu en France : un booster sur un carton blanc, sans carte promo. Ni TCGplayer ni Cardmarket ne l'ont (leurs blisters ont une promo).
 * On l'ajoute avec le prix du plus proche : le booster emballé seul, sinon le booster nu. Son lien (`src`) suit ce prix.
 */
export function frBlister<T extends Named & { src: string }>(items: T[]): T | null {
  const near = items.find(x => packOf(x.name) === 'sleeved' && x.price?.value != null) ?? items.find(x => packOf(x.name) === 'loose' && x.price?.value != null)
  if (!near) return null
  const loose = items.find(x => packOf(x.name) === 'loose') ?? near
  return { ...near, ...('image' in loose ? { image: loose.image } : {}), id: FR_BLISTER, name: near.name.replace(/(sleeved )?booster( pack)?$/i, 'Single Pack Blister') }
}
/** « Blister 1 booster Étincelles Déferlantes (Axoloto) » sans la carte promo, quand la photo n'en montre pas. */
export const noPromo = (label: string) => label.replace(/\s*[[(][^()[\]]*[\])]\s*$/, '')
/** Un blister français déjà rangé (ajouté par frBlister) : pas de carte promo dans son nom, et la photo du booster nu à côté du prix du booster emballé.
 *  Un blister américain a sa propre photo, avec le même numéro que son prix. */
export const isFrBlister = (x: { game: string; name: string; image?: string; src?: string }) => {
  const pic = x.image?.match(/\/product\/(\d+)_/)?.[1]
  return x.game === 'pokemon' && /^Blister 1 booster\b/.test(x.name) && !/[[(]/.test(x.name) && !!x.src?.startsWith('3/') && !!pic && pic !== x.src.split('/')[2]
}
/** Combien de boosters, seulement quand le nom français le dit. */
export function inBox(name: string): number | null {
  const m = name.match(/^Blister (\d+) boosters?\b/i)
  return m ? Number(m[1]) : /^Booster\b/i.test(name) && !/lot|set of|bundle|case|carton/i.test(name) ? 1 : null
}
