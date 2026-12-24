import { describe, expect, it } from 'vitest'
import { gainOf, sellSignals, tagsOf } from './sellAlerts'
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

  it('pas de hausse annoncée sur un prix peu sûr, ni rien sur un ancien prix', () => {
    const w = (price: object, sell: number | null = null) => { const p = pos(130, sell, 30); p.owned!.price = { value: 130, currency: 'EUR', source: 'Cardmarket', ...price } as never; return p }
    expect(sellSignals([w({})])).toHaveLength(1)
    for (const x of [{ shaky: true }, { unsure: true }, { thin: true }, { source: 'Ventes eBay' }, { est: 'sale' }]) expect(sellSignals([w(x)])).toHaveLength(0)
    expect(sellSignals([w({ shaky: true }, 100)])[0]).toMatchObject({ target: 100, hot: null })
    expect(sellSignals([w({ est: 'sale' }, 100)])).toHaveLength(0)
  })

  it('le gain en euros et les raisons', () => {
    const [x] = sellSignals([pos(130, 100, 30)])
    expect(gainOf(x)).toBeCloseTo(30)
    expect(tagsOf([x])).toEqual([`vente:${x.p.id}:100`, `hausse:${x.p.id}`])
  })

  it('rien sans prix du jour', () => {
    expect(sellSignals([pos(null, 1, 90)])).toHaveLength(0)
  })
})
