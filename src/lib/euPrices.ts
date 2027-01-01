import { cachedMap } from './cache'
import { boxPrice, pokePrice } from './priceAvg'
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
/** Produits fermés : catégorie TCGplayer → jeu relié à Cardmarket (scripts/scelle.py). Le même que dans api/alerts.ts. */
export const BOX_GAME: Record<number, string> = { 3: 'pokemon', 68: 'onepiece', 71: 'lorcana', 2: 'yugioh', 1: 'magic', 89: 'riftbound', 63: 'digimon', 86: 'gundam', 80: 'dbfw', 79: 'swu', 62: 'fab', 24: 'fftcg', 85: 'pokemonjp' }
/** Les prix européens des produits fermés d'un jeu, ou null. */
export const boxRows = async (cat: number): Promise<Record<string, Row> | null> => (BOX_GAME[cat] ? cachedMap<Record<string, Row>, Record<string, Row>>(`/api/cm?g=scelle-${BOX_GAME[cat]}`, 6, d => d, false).catch(() => null) : null)
/** Le jour du relevé Cardmarket, écrit dans le tableau (« _d ») : 20261223 → « 2026-12-23 ». */
export const dayOf = (rows?: Record<string, Row> | null) => { const d = rows?._d?.[0]; return d ? String(d).replace(/^(\d{4})(\d\d)(\d\d)$/, '$1-$2-$3') : undefined }
/** Le prix européen d'un produit fermé, sinon le prix américain. */
export function euBox(rows: Record<string, Row> | null, id: number | string, us: Price | null): Price | null {
  const row = rows?.[id], p = row && boxPrice(nz(row[0]), nz(row[2]), us?.value == null || us.est ? null : us.value * USD_TO_EUR)
  return p ? { value: p.v, low: nz(row[4]), currency: 'EUR', source: 'Cardmarket', updated: dayOf(rows), ...(p.shaky ? { shaky: true } : {}) } : us
}
const down = new Set<number>()
/** Vrai si le prix européen de ce jeu n'a pas pu être lu : on garde alors l'ancien prix au lieu de repasser au prix américain. */
export const euDown = (game: string) => [...down].some(c => GAME[c] === game)

export async function euRows(cat: number): Promise<Record<string, Row> | null> {
  if (!GAME[cat]) return null
  try { const r = await cachedMap<Record<string, Row>, Record<string, Row>>(`/api/cm?g=${GAME[cat]}`, 6, d => d, false); down.delete(cat); return r } catch { down.add(cat); return null }
}

/** Les cartes Pokémon que TCGdex relie à une autre fiche : les chiffres de la bonne (scripts/pokemon.py). null : pas de réponse. */
export const pokeFix = () => cachedMap<Record<string, Row>, Record<string, Row>>('/api/cm?g=pokefix&v=2', 6, d => d, false).catch(() => null)
/** Une ligne de ce tableau sous la forme des chiffres de TCGdex. Le même que dans api/alerts.ts. */
export const pokeFigs = (r: Row): Record<string, number> => Object.fromEntries(['avg', 'avg30', 'trend', 'avg7', 'low', 'avg1'].flatMap((k, i) => [[k, r[i] ?? 0], [`${k}-holo`, r[i + 6] ?? 0]]))

/** Les cartes Magic que Scryfall laisse sans prix, mais que Cardmarket vend (Art Series, scripts/magic-reste.py). Un prix de Scryfall passe toujours avant. */
export async function magicFix(cards: { key: string; id: string }[], prices: Record<string, Price>) {
  const left = cards.filter(c => prices[c.key]?.value == null)
  if (!left.length) return
  const rows = await cachedMap<Record<string, Row>, Record<string, Row>>('/api/cm?g=magicfix', 6, d => d, false).catch(() => null)
  for (const c of left) { const p = euPrice(rows?.[c.id.slice(0, 8)], null, false, dayOf(rows)); if (p) prices[c.key] = p }
}

const nz = (x?: number) => x || null
const r2 = (x: number) => Math.round(x * 100) / 100
/** Le prix européen d'une carte, ou le prix américain si Cardmarket n'a rien de sûr. `foil` : la carte n'existe qu'en brillante. */
export function euPrice(row: Row | undefined, us: Price | null, foil = false, day?: string, jp = false): Price | null {
  if (!row) return us
  const usEur = us?.value == null || us.est ? null : us.value * (us.currency === 'USD' ? USD_TO_EUR : 1)
  const figs = (k: number) => ({ avg: nz(row[k]), avg30: nz(row[k + 1]), trend: nz(row[k + 2]), avg7: nz(row[k + 3]), low: nz(row[k + 4]), avg1: nz(row[k + 5]) })
  const at = foil ? 6 : 0, f = figs(at), p = pokePrice(jp ? 'jp' : 'eu', f, usEur, false, jp && us?.low ? us.low * (us.currency === 'USD' ? USD_TO_EUR : 1) : null)
  if (!p || p.us) return us
  const usFoil = us?.by?.foil == null ? null : us.by.foil * USD_TO_EUR
  const shiny = foil ? null : pokePrice('eu', figs(6), usFoil)?.v ?? null
  return {
    value: p.v, avg1: nz(row[at + 5]), avg7: f.avg7, avg30: f.avg30, low: f.low, currency: 'EUR', source: 'Cardmarket', ...(day ? { updated: day } : {}),
    ...(shiny ? { by: { foil: r2(shiny) } } : {}), ...(p.unsure ? { unsure: true } : {}), ...(p.shaky ? { shaky: true } : {}), ...(p.thin ? { thin: true } : {}),
  }
}
