import { CM_IDS } from './_cmIds.js'
import { MAGIC_IDS } from './_magicIds.js'
import { POKE_IDS } from './_pokeIds.js'
import { SCELLE_IDS } from './_scelleIds.js'

/** Les prix européens (Cardmarket) des jeux dont la source habituelle est américaine. Cardmarket publie ces fichiers chaque nuit. */
const GUIDE: Record<string, number> = { onepiece: 18, lorcana: 19, riftbound: 22, digimon: 17, gundam: 24, fftcg: 9, dbfw: 13, dbs: 13, swu: 21, fab: 16, cyberpunk: 23, yugioh: 3, pokemon: 6, pokemonjp: 6, pokefix: 6 }
/** Les produits fermés d'un jeu (« scelle-pokemon ») ont leurs prix dans le même fichier que ses cartes. */
const boxGame = (g: string) => (g.startsWith('scelle-') ? g.slice(7) : null)
GUIDE.magic = 1
/** Les cartes Magic que Scryfall ne relie pas (scripts/magic-reste.py) */
GUIDE.magicfix = 1
/** Jeux où Cardmarket n'a pas de colonne « brillante » : chaque version a sa fiche, ou la brillante n'est pas une version à part. Le même que FLAT dans src/lib/euPrices.ts. */
export const FLAT = new Set(['onepiece', 'digimon', 'fab', 'yugioh', 'pokemon', 'pokemonjp'])
const FIGS = ['avg', 'avg30', 'trend', 'avg7', 'low', 'avg1']
/** Une carte : [moyenne, 30 jours, tendance, 7 jours, moins chère, 1 jour], puis les mêmes pour la brillante. 0 : pas de chiffre. */
export type CmRow = number[]
type Guide = { createdAt?: string; priceGuides: ({ idProduct: number } & Record<string, number | null>)[] }

/** « numéro TCGplayer » → « numéro Cardmarket », puis celui de la brillante quand elle a sa propre fiche (Flesh and Blood). */
export const cmIds = (game: string) => ((boxGame(game) ? SCELLE_IDS[boxGame(game)!] : CM_IDS[game]) ?? '').split(',').filter(Boolean).map(x => x.split(':').map(y => parseInt(y, 36)) as [number, number, number?])

/** « carte TCGdex » → bonne fiche Cardmarket, pour les cartes Pokémon que TCGdex relie à une autre (scripts/pokemon.py). */
export const pokeIds = () => POKE_IDS.split(',').filter(Boolean).map((x): [string, number] => { const k = x.lastIndexOf(':'); return [x.slice(0, k), parseInt(x.slice(k + 1), 36)] })

/** « début du numéro Scryfall » → fiche Cardmarket (scripts/magic-reste.py) */
export const magicIds = () => MAGIC_IDS.split(',').filter(Boolean).map((x): [string, number] => [x.slice(0, 8), parseInt(x.slice(9), 36)])

export function cmTable(game: string, g: Guide): Record<string, CmRow> {
  const by = new Map(g.priceGuides.map(x => [x.idProduct, x])), out: Record<string, CmRow> = {}
  const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : 0)
  const links: [string | number, number, number?][] = game === 'pokefix' ? pokeIds() : game === 'magicfix' ? magicIds() : cmIds(game)
  for (const [tcg, cm, shiny] of links) {
    const x = by.get(cm), s = shiny ? by.get(shiny) : undefined
    if (!x) continue
    const n = FIGS.map(k => num(x[k])), f = FIGS.map(k => (FLAT.has(game) || boxGame(game) ? num(s?.[k]) : num(x[k + (game === 'pokefix' ? '-holo' : '-foil')])))
    if (f.some(Boolean)) out[tcg] = [...n, ...f]
    else if (n.some(Boolean)) out[tcg] = n
  }
  return out
}

/** Le tableau du jour d'un jeu, ou null (jeu sans prix européen, ou Cardmarket en panne). */
export async function cmPrices(game: string): Promise<Record<string, CmRow> | null> {
  const guide = boxGame(game) ?? game
  if (!Object.hasOwn(GUIDE, guide) || (guide === game && game === 'magic')) return null
  try {
    const r = await fetch(`https://downloads.s3.cardmarket.com/productCatalog/priceGuide/price_guide_${GUIDE[guide]}.json`, { signal: AbortSignal.timeout(20_000) })
    if (!r.ok) return null
    const g = (await r.json()) as Guide, t = cmTable(game, g)
    if (!Object.keys(t).length) return null
    // Le jour où Cardmarket a relevé ces prix : 20261223
    const day = Number((g.createdAt ?? '').slice(0, 10).replace(/-/g, ''))
    return day ? { ...t, _d: [day] } : t
  } catch { return null }
}
