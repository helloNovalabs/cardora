import { describe, expect, it } from 'vitest'
import { sellSignals } from './sellAlerts'
import type { Position } from './portfolio'

const pos = (unit: number | null, sell: number | null, ch30: number | null, value = unit ?? 0): Position => ({
  id: Math.random().toString(36), kind: 'card', name: 'x', sub: '', game: 'pokemon', qty: 1, unit, value, buy: null, cost: null,
  gain: null, pct: null, ch30, addedAt: 0, bought: 0, dated: false, days: 0, annual: null,
  owned: { card: {} as never, qty: 1, price: null, addedAt: 0, sell },
} as Position)

describe('alertes de vente', () => {
  it('prix visé atteint', () => {
    const r = sellSignals([pos(120, 100, null), pos(90, 100, null)])
    expect(r).toHaveLength(1)
    expect(r[0].target).toBe(100)
    expect(r[0].hot).toBeNull()
  })

  it('carte qui flambe, seulement au-dessus de 5 €', () => {
    const r = sellSignals([pos(20, null, 30), pos(3, null, 80), pos(20, null, 10)])
    expect(r).toHaveLength(1)
    expect(r[0].hot).toBe(30)
  })

  it('les deux à la fois, la plus grosse d’abord', () => {
    const r = sellSignals([pos(10, 8, null), pos(200, 150, 40)])
    expect(r.map(x => x.p.value)).toEqual([200, 10])
    expect(r[0].target).toBe(150)
    expect(r[0].hot).toBe(40)
  })

  it('rien sans prix du jour', () => {
    expect(sellSignals([pos(null, 1, 90)])).toHaveLength(0)
  })
})
