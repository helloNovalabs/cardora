import { estimateGraded, type GradedEstimate } from './graded'
import { gradedSales } from '../components/PriceMore'
import { pokemonDetail } from './games'
import { toEur, USD_TO_EUR, type Grade } from './store'
import type { Card, Price } from './types'

/** Ce que vaut une carte gradée : ses ventes eBay (Pokémon), sinon une estimation à partir de son prix brut. */
export async function gradeValue(card: Card, price: Price | null | undefined, grade: Pick<Grade, 'by' | 'g'>): Promise<GradedEstimate | null> {
  const tp = card.game === 'pokemonjp' ? Number(card.id) : card.game === 'pokemon' ? (await pokemonDetail(card.id).catch(() => null))?.tp : undefined
  const sales = tp ? (await gradedSales(tp)).grades : null
  return estimateGraded(toEur(price ?? null), grade, sales, USD_TO_EUR)
}
/** La note prête à ranger, avec sa valeur du jour. */
export const withValue = (g: Grade, e: GradedEstimate | null): Grade => (e ? { ...g, value: e.eur, auto: true, est: e.from !== 'sales' } : g)
