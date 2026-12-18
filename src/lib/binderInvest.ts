import { unitValue, type Owned } from './store'
import type { Price } from './types'

/** Variation sur 30 jours d'un prix (prix du jour comparé à la moyenne 30 jours), en %. */
export function change30(p: Price | null | undefined): number | null {
  if (p?.value == null || !p.avg30) return null
  return ((p.value - p.avg30) / p.avg30) * 100
}

/** Une carte possédée et sa variation sur 30 jours (les gradées notées à la main n'en ont pas). */
export const ownedChange = (o: Owned) => (o.grade?.value ? null : change30(o.price))

export interface BinderMoney {
  /** Ce que valent mes cartes de ce classeur (toutes) */
  value: number
  /** Ce que j'ai payé, seulement pour les cartes dont le prix d'achat est noté */
  paid: number
  /** Gain sur ces mêmes cartes (valeur du jour moins prix payé) */
  gain: number | null
  pct: number | null
  /** Cartes (fiches) sans prix d'achat noté */
  noBuy: number
  /** Mes cartes qui montent le plus sur 30 jours (au moins +1 %), les plus fortes d'abord */
  risers: { o: Owned; ch: number }[]
}

export function binderMoney(mine: Owned[], max = 8): BinderMoney {
  let value = 0, paid = 0, paidValue = 0, noBuy = 0
  for (const o of mine) {
    const u = unitValue(o) ?? 0
    value += u * o.qty
    if (o.buy != null) { paid += o.buy * o.qty; paidValue += u * o.qty } else noBuy++
  }
  const gain = paid > 0 ? paidValue - paid : null
  const risers = mine
    .map(o => ({ o, ch: ownedChange(o) }))
    .filter((x): x is { o: Owned; ch: number } => x.ch != null && x.ch >= 1)
    .sort((a, b) => b.ch - a.ch)
    .slice(0, max)
  return { value, paid, gain, pct: gain != null ? (gain / paid) * 100 : null, noBuy, risers }
}
