import { boughtOn, saleGain, saleNet, type Grade, type Sealed, type State } from './store'
import type { Card } from './types'

/** Un mouvement du journal : un achat ou une vente. `dated` = la date d'achat a été notée (sinon c'est la date d'ajout). */
export interface Move {
  id: string; type: 'buy' | 'sell'; at: number; qty: number; amount: number; dated: boolean
  fees: number; gain: number | null; paid: number | null; held: number | null
  card?: Card; grade?: Grade | null; sealed?: Sealed; saleId?: string
}
const NONE = { fees: 0, gain: null, paid: null, held: null }
const dayOf = (t: number) => new Date(t).toLocaleDateString('sv-SE')

/** Tous les mouvements, du plus récent au plus ancien. Une carte vendue garde sa ligne d'achat :
 *  sans ça, l'argent dépensé disparaîtrait du total le jour où on la vend. */
export function moves(s: State): Move[] {
  const out: Move[] = []
  for (const o of Object.values(s.owned)) if (o.buy != null) out.push({ ...NONE, id: 'b' + o.card.key, type: 'buy', at: boughtOn(o), dated: o.boughtAt != null, qty: o.qty, amount: o.buy * o.qty, card: o.card, grade: o.grade })
  for (const x of s.sealed ?? []) if (x.buy != null) out.push({ ...NONE, id: 'b' + x.id, type: 'buy', at: boughtOn(x), dated: x.boughtAt != null, qty: x.qty, amount: x.buy * x.qty, sealed: x })
  for (const x of s.sales ?? []) {
    out.push({ id: 's' + x.id, type: 'sell', at: x.at, dated: true, qty: x.qty, amount: saleNet(x), fees: x.fees, gain: saleGain(x), paid: x.buy != null ? x.buy * x.qty : null, held: x.boughtAt ? Math.max(0, Math.floor((x.at - x.boughtAt) / 864e5)) : null, card: x.card, grade: x.grade, saleId: x.id })
    if (x.buy == null) continue
    const at = x.boughtAt ?? x.at, cost = x.buy * x.qty
    // Une partie seulement a été vendue : on complète la ligne d'achat du même jour au lieu d'en faire deux
    const same = out.find(m => m.type === 'buy' && m.card?.key === x.card.key && dayOf(m.at) === dayOf(at))
    if (same) { same.qty += x.qty; same.amount += cost }
    else out.push({ ...NONE, id: 'bs' + x.id, type: 'buy', at, dated: x.boughtAt != null, qty: x.qty, amount: cost, card: x.card, grade: x.grade })
  }
  return out.sort((a, b) => b.at - a.at)
}

export interface Totals { bought: number; sold: number; fees: number; gain: number; sales: number; known: number }
export const totals = (ms: Move[]): Totals => ms.reduce((t, m) => {
  if (m.type === 'buy') t.bought += m.amount
  else { t.sold += m.amount; t.fees += m.fees; t.sales++; if (m.gain != null) { t.gain += m.gain; t.known++ } }
  return t
}, { bought: 0, sold: 0, fees: 0, gain: 0, sales: 0, known: 0 })
