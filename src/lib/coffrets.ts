import { cachedJson } from './cache'
import { tcgSealed, type TcgSealed } from './tcg'
import type { GameId } from './types'

/** Les coffrets que TCGplayer laisse sans collection, rangés par scripts/coffrets-series.py (public/data/coffrets-series.json) :
 *  extension → [« groupe/produit »]. Et ceux sortis dans une seule langue, que TCGplayer n'a pas (« seuls », par langue). */
export interface Solo { id: number; n: string; s: string[]; /** Sa carte promo (id TCGdex) */ c?: string; /** Date de sortie */ d?: string; /** Magasin */ m?: string }
type Series = Partial<Record<GameId, Record<string, string[]>>> & { seuls?: Record<string, Solo[]> }
const CATS: Partial<Record<GameId, number>> = { pokemon: 3, magic: 1, yugioh: 2, lorcana: 71 }
/** La page des coffrets sans aucune collection (Magic, Yu-Gi-Oh!, Lorcana) */
export const LEFT = 'coffrets'

const file = () => cachedJson<Series>('/data/coffrets-series.json', 24).catch((): Series => ({}))

/** Les coffrets rangés dans cette extension (plusieurs noms possibles pour la même page). */
export async function seriesSealed(game: GameId, ids: string[]): Promise<TcgSealed[]> {
  const cat = CATS[game], by = cat ? (await file())[game] : undefined
  const want = new Set(ids.flatMap(id => (by && Object.hasOwn(by, id) ? by[id] : [])))
  if (!want.size) return []
  const groups = [...new Set([...want].map(x => x.split('/')[0]))]
  return (await Promise.all(groups.map(g => tcgSealed(cat!, g).catch(() => [] as TcgSealed[])))).flat().filter(x => want.has(x.src.slice(x.src.indexOf('/') + 1))).map(x => ({ ...x }))
}
/** Les coffrets sortis seulement dans cette langue. */
export const soloSealed = async (lang: string, ids: string[]) => ((await file()).seuls?.[lang] ?? []).filter(x => x.s.some(s => ids.includes(s)))
export const hasLeft = async (game: GameId) => !!(await file())[game]?.[LEFT]?.length

const LANGS: Record<string, string> = { japanese: 'ja', korean: 'ko', chinese: 'zh', french: 'fr', german: 'de', italian: 'it', spanish: 'es', portuguese: 'pt', english: 'en' }
/** Dans quelle langue, ou pour quel pays, ce produit existe seulement : d'après son nom TCGplayer. `us` : une chaîne de magasins américaine ; `eu` : la version européenne. */
export function soldIn(name: string): string | undefined {
  if (/\b(costco|walmart|target exclusive|gamestop|sam's club|best buy|barnes (and|&) noble|five below|dollar general|walgreens)\b/i.test(name)) return 'us'
  if (/\bJP Pok[eé]mon Center\b/i.test(name)) return 'ja'
  // La boutique en ligne Pokémon Center ne vend ses coffrets que dans des pays anglophones
  if (/pok[eé]mon center.*(\(exclusive\)|elite trainer box)/i.test(name)) return 'en'
  if (/\(EU Exclusive\)|[([]International\b/i.test(name)) return 'eu'
  // Yu-Gi-Oh! 2002-2004 : le lieu d'impression, pas un produit à part (les boosters français sont les mêmes)
  const m = name.replace(/\b(north american|worldwide) english\b/i, '').match(/\b(japanese|korean|chinese|french|german|italian|spanish|portuguese|english)\b/i)
  return m ? LANGS[m[1].toLowerCase()] : undefined
}
const BADGE: Record<string, string> = { us: 'États-Unis seulement', eu: 'Version Europe', ja: 'En japonais', ko: 'En coréen', zh: 'En chinois', fr: 'En français', de: 'En allemand', it: 'En italien', es: 'En espagnol', pt: 'En portugais', en: 'En anglais' }
const SOLO: Record<string, string> = { fr: 'Exclusivité française', de: 'Exclusivité allemande', it: 'Exclusivité italienne', pt: 'Exclusivité du Brésil', zh: 'Exclusivité chinoise' }
export const soldBadge = (tag: string) => BADGE[tag]
export const soloBadge = (lang: string) => SOLO[lang]
