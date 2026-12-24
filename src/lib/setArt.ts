import { cachedJson } from './cache'
import type { GameId, SetInfo } from './types'

/** L'illustration d'une extension sans logo : le dessin de son booster (ou sa boîte), chez TCGplayer.
 *  La liste est préparée par scripts/couvertures.py : « catégorie/groupe » → produit, en négatif quand on montre la boîte entière. */
/** `card` : l'image d'une carte vedette, recadrée sur son dessin (promos, kits, petits decks sans emballage : scripts/illustrations.mjs) */
export interface SetArt { src: string; whole: boolean; card?: boolean }
const wait = new Map<string, Promise<SetArt | null>>(), known = new Map<string, SetArt | null>()
const keyOf = (game: GameId, set: SetInfo) => game + '|' + set.id
export const readArt = (n: number | undefined): SetArt | null => (n ? { src: `https://tcgplayer-cdn.tcgplayer.com/product/${Math.abs(n)}_400w.jpg`, whole: n < 0 } : null)

/** Déjà trouvée pendant cette visite : affichée tout de suite. */
export const setArtNow = (game: GameId, set: SetInfo) => known.get(keyOf(game, set)) ?? null
export function setArt(game: GameId, set: SetInfo): Promise<SetArt | null> {
  const k = keyOf(game, set)
  if (!wait.has(k)) wait.set(k, (async () => {
    const [{ catOf, groupFor }, list] = await Promise.all([import('../components/SetCover'), cachedJson<Record<string, number>>('/data/covers.json', 24)])
    const cat = catOf(game), group = cat ? await groupFor(game, set) : null, box = group ? readArt(list[`${cat}/${group}`]) : null
    const star = box ? undefined : (await cachedJson<Record<string, string>>('/data/set-art.json', 24).catch(() => ({} as Record<string, string>)))[k], art: SetArt | null = box ?? (star ? { src: star, whole: false, card: true } : null)
    known.set(k, art)
    return art
  })().catch(() => { wait.delete(k); return null }))
  return wait.get(k)!
}
