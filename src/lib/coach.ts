import { toEur, type Owned } from './store'
import type { Card, Price } from './types'

export interface PlanCard { card: Card; eur: number }
export interface SetPlan { buy: PlanCard[]; spent: number; from: number; to: number; missing: number; unpriced: number; rest: number }

/** Le plus loin possible dans un classeur avec un budget : les cartes manquantes les moins chères d'abord. */
export function planSet(cards: Card[], prices: Record<string, Price>, have: Set<string>, total: number, budget: number): SetPlan {
  const miss = cards.filter(c => !have.has(c.key))
  const priced = miss.map(card => ({ card, eur: toEur(prices[card.key]) })).filter((x): x is PlanCard => x.eur != null && x.eur > 0).sort((a, b) => a.eur - b.eur)
  const buy: PlanCard[] = []
  let spent = 0
  for (const x of priced) { if (spent + x.eur > budget + 0.001) break; buy.push(x); spent += x.eur }
  const got = have.size
  const goal = total || cards.length || 1
  const pct = (n: number) => Math.min(100, (n / goal) * 100)
  return { buy, spent: Math.round(spent * 100) / 100, from: pct(got), to: pct(got + buy.length), missing: miss.length, unpriced: miss.length - priced.length, rest: priced.slice(buy.length).reduce((n, x) => n + x.eur, 0) }
}

/** Les cartes qui comptent pour finir le classeur : numéro jusqu'au total. Numéros illisibles (promos, codes) : toutes. */
export function mainCards(cards: Card[], total: number): Card[] {
  const l = cards.filter(c => /^\d+/.test(c.number) && parseInt(c.number, 10) <= total)
  return total > 0 && l.length >= total * 0.8 ? l : cards
}

/** Les doubles à vendre : tout ce qui dépasse un exemplaire (les cartes gradées restent). */
export function spares(owned: Owned[]) {
  const list = owned.filter(o => o.qty > 1 && !o.grade).map(o => ({ o, n: o.qty - 1, eur: (toEur(o.price) ?? 0) * (o.qty - 1) })).filter(x => x.eur > 0).sort((a, b) => b.eur - a.eur)
  return { list, n: list.reduce((k, x) => k + x.n, 0), eur: Math.round(list.reduce((k, x) => k + x.eur, 0) * 100) / 100 }
}
