import { cachedMap } from './cache'
import { pokePrice } from './priceAvg'
import { USD_TO_EUR } from './rate'
import type { Price } from './types'

/** Jeux dont la source donne des prix américains, mais que Cardmarket vend aussi : on affiche le prix européen (api/cm.ts). */
const GAME: Record<number, string> = { 68: 'onepiece', 71: 'lorcana', 89: 'riftbound', 63: 'digimon', 86: 'gundam', 24: 'fftcg', 80: 'dbfw', 27: 'dbs', 79: 'swu', 62: 'fab', 92: 'cyberpunk', 2: 'yugioh', 3: 'pokemon', 85: 'pokemonjp' }
/** Pokémon (3) : seulement les cartes géantes, les autres ont leur prix par TCGdex. Pokémon japonais (85) : scripts/pokemonjp.py. */
/** Jeux sans colonne « brillante » chez Cardmarket : on lit toujours les chiffres principaux. Le même que dans api/_cm.ts. */
export const FLAT = new Set(['onepiece', 'digimon', 'fab', 'yugioh', 'pokemon', 'pokemonjp'])
/** Vrai si on lit la colonne « brillante » : la carte n'existe qu'ainsi, et Cardmarket la compte à part. */
export const shinyOnly = (cat: number, normal?: boolean) => normal === false && !FLAT.has(GAME[cat])
type Row = number[]
const down = new Set<number>()
/** Vrai si le prix européen de ce jeu n'a pas pu être lu : on garde alors l'ancien prix au lieu de repasser au prix américain. */
export const euDown = (game: string) => [...down].some(c => GAME[c] === game)

export async function euRows(cat: number): Promise<Record<string, Row> | null> {
  if (!GAME[cat]) return null
  try { const r = await cachedMap<Record<string, Row>, Record<string, Row>>(`/api/cm?g=${GAME[cat]}`, 6, d => d, false); down.delete(cat); return r } catch { down.add(cat); return null }
}

/** Les cartes Pokémon que TCGdex relie à une autre fiche : les chiffres de la bonne (scripts/pokemon.py). null : pas de réponse. */
export const pokeFix = () => cachedMap<Record<string, Row>, Record<string, Row>>('/api/cm?g=pokefix', 6, d => d, false).catch(() => null)
/** Une ligne de ce tableau sous la forme des chiffres de TCGdex. Le même que dans api/alerts.ts. */
export const pokeFigs = (r: Row): Record<string, number> => Object.fromEntries(['avg', 'avg30', 'trend', 'avg7', 'low', 'avg1'].flatMap((k, i) => [[k, r[i] ?? 0], [`${k}-holo`, r[i + 6] ?? 0]]))

const nz = (x?: number) => x || null
const r2 = (x: number) => Math.round(x * 100) / 100
/** Le prix européen d'une carte, ou le prix américain si Cardmarket n'a rien de sûr. `foil` : la carte n'existe qu'en brillante. */
export function euPrice(row: Row | undefined, us: Price | null, foil = false): Price | null {
  if (!row) return us
  const usEur = us?.value == null ? null : us.value * (us.currency === 'USD' ? USD_TO_EUR : 1)
  const figs = (k: number) => ({ avg: nz(row[k]), avg30: nz(row[k + 1]), trend: nz(row[k + 2]), avg7: nz(row[k + 3]), low: nz(row[k + 4]) })
  const at = foil ? 6 : 0, f = figs(at), p = pokePrice('eu', f, usEur)
  if (!p || p.us) return us
  const usFoil = us?.by?.foil == null ? null : us.by.foil * USD_TO_EUR
  const shiny = foil ? null : pokePrice('eu', figs(6), usFoil)?.v ?? null
  return {
    value: p.v, avg1: nz(row[at + 5]), avg7: f.avg7, avg30: f.avg30, low: f.low, currency: 'EUR', source: 'Cardmarket',
    ...(shiny ? { by: { foil: r2(shiny) } } : {}), ...(p.unsure ? { unsure: true } : {}),
  }
}
