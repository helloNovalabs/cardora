import { expect, it } from 'vitest'
import { moves, totals } from './journal'
import type { State } from './store'

const card = (key: string) => ({ key, game: 'pokemon', id: key, setId: 's', name: key })
const d = (x: string) => new Date(x + 'T12:00').getTime()
const state = {
  followed: [], history: [],
  owned: { a: { card: card('a'), qty: 1, buy: 10, price: null, addedAt: d('2026-03-02'), boughtAt: d('2026-03-02') } },
  sales: [
    { id: '1', card: card('b'), qty: 1, price: 50, fees: 5, buy: 20, at: d('2026-06-01'), boughtAt: d('2026-01-10') },
    { id: '2', card: card('a'), qty: 2, price: 15, fees: 0, buy: 10, at: d('2026-07-01'), boughtAt: d('2026-03-02') },
    { id: '3', card: card('c'), qty: 1, price: 8, fees: 0, buy: null, at: d('2026-08-01') },
  ],
} as unknown as State

it('une carte vendue garde sa ligne d’achat', () => {
  const m = moves(state)
  expect(m.filter(x => x.type === 'buy').map(x => [x.card!.key, x.qty, x.amount])).toEqual([['a', 3, 30], ['b', 1, 20]])
})
it('les totaux comptent les frais, et le bénéfice seulement quand le prix payé est connu', () => {
  expect(totals(moves(state))).toEqual({ bought: 50, sold: 83, fees: 5, gain: 35, sales: 3, known: 2 })
})
