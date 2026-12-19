import { toEur, type Wish } from './store'

/**
 * La liste « À acheter » : d'abord les envies à ton prix, puis les moins chères.
 * Avec un budget, on remplit jusqu'à lui (une carte qui dépasse est sautée, les suivantes peuvent encore rentrer) ;
 * les envies sans prix connu vont dans « Plus tard ». Sans budget (vide ou 0), tout est dans la liste.
 */
export function planBudget(wishes: Wish[], budget: number | null): { inside: Wish[]; outside: Wish[]; total: number; left: number | null } {
  const price = (w: Wish) => toEur(w.price)
  const hit = (w: Wish) => { const p = price(w); return w.target != null && p != null && p <= w.target }
  const order = [...wishes].sort((a, b) =>
    (price(a) == null ? 1 : 0) - (price(b) == null ? 1 : 0) || (hit(a) ? 0 : 1) - (hit(b) ? 0 : 1) || (price(a) ?? 0) - (price(b) ?? 0) || b.addedAt - a.addedAt)
  const round = (n: number) => Math.round(n * 100) / 100
  if (!budget || budget <= 0) return { inside: order, outside: [], total: round(order.reduce((n, w) => n + (price(w) ?? 0), 0)), left: null }
  const inside: Wish[] = [], outside: Wish[] = []
  let total = 0
  for (const w of order) {
    const p = price(w)
    if (p != null && total + p <= budget + 1e-9) { inside.push(w); total += p } else outside.push(w)
  }
  return { inside, outside, total: round(total), left: round(budget - total) }
}
