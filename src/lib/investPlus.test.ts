import { describe, expect, it } from 'vitest'
import { bestWorst, groupReturns, portfolio30, sellAll } from './investPlus'
import type { Position } from './portfolio'

const pos = (o: Partial<Position> & { game: string; setId?: string; setName?: string }): Position => {
  const { setId = 's', setName = 'Série', ...rest } = o
  return {
    id: Math.random().toString(36), kind: 'card', name: 'x', sub: '', qty: 1, unit: 10, value: 10, buy: null, cost: null,
    gain: null, pct: null, ch30: null, addedAt: 0, bought: 0, dated: false, days: 0, annual: null,
    card: { key: 'k', game: o.game as never, id: 'i', setId, setName, name: 'x', image: '' },
    ...rest,
  } as Position
}

describe('rendement par jeu et par extension', () => {
  const list = [
    pos({ game: 'pokemon', setId: 'a', setName: 'A', value: 30, unit: 30, cost: 10, ch30: 10 }),
    pos({ game: 'pokemon', setId: 'a', setName: 'A', value: 10, unit: 10, ch30: -10 }),
    pos({ game: 'pokemon', setId: 'b', setName: 'B', value: 5, unit: 5, cost: 10 }),
    pos({ game: 'onepiece', setId: 'op1', setName: 'OP1', value: 20, unit: 20, cost: 20 }),
  ]

  it('par jeu', () => {
    const g = groupReturns(list, 'game')
    expect(g.map(x => x.game)).toEqual(['pokemon', 'onepiece'])
    expect(g[0].value).toBe(45)
    expect(g[0].paid).toBe(20)
    expect(g[0].gain).toBe(15)
    expect(g[0].pct).toBe(75)
    expect(g[0].ch30).toBeCloseTo(5) // (30×10 + 10×−10) / 40
  })

  it('par extension', () => {
    const g = groupReturns(list, 'set')
    expect(g.map(x => x.label)).toEqual(['A', 'OP1', 'B'])
    expect(g.find(x => x.label === 'B')!.pct).toBe(-50)
  })

  it('le scellé rejoint l’extension de mêmes cartes', () => {
    const box = { ...pos({ game: 'pokemon', value: 90, unit: 45, qty: 2, cost: 60 }), kind: 'sealed' as const, card: undefined, sealed: { setName: '151', name: 'Coffret' } as never }
    const g = groupReturns([pos({ game: 'pokemon', setId: 'sv3pt5', setName: '151', value: 10, unit: 10 }), box], 'set')
    expect(g).toHaveLength(1)
    expect(g[0].value).toBe(100)
    expect(g[0].n).toBe(3)
  })

  it('meilleures et pires, sans les petites mises', () => {
    const g = groupReturns([...list, pos({ game: 'pokemon', setId: 'c', setName: 'C', value: 4, unit: 4, cost: 1 })], 'set')
    const r = bestWorst(g)
    expect(r.best.map(x => x.label)).toEqual(['A'])
    expect(r.worst.map(x => x.label)).toEqual(['B'])
  })

  it('variation du portefeuille et part suivie', () => {
    const r = portfolio30(list)
    expect(r.ch30).toBeCloseTo(5)
    expect(r.share).toBeCloseTo((40 / 65) * 100)
  })
})

describe('si je vends tout', () => {
  it('frais, envoi et bénéfice', () => {
    const r = sellAll([
      pos({ game: 'pokemon', value: 100, unit: 50, qty: 2, cost: 60 }),
      pos({ game: 'pokemon', value: 0, unit: null }),
      pos({ game: 'pokemon', value: 50, unit: 50 }),
    ], 5, 1)
    expect(r.gross).toBe(150)
    expect(r.fees).toBe(7.5)
    expect(r.ship).toBe(3)
    expect(r.net).toBeCloseTo(139.5)
    expect(r.gain).toBeCloseTo(100 - 5 - 2 - 60)
    expect(r.noBuy).toBe(1)
    expect(r.noPrice).toBe(1)
  })

  it('pas de bénéfice sans prix payé', () => {
    expect(sellAll([pos({ game: 'pokemon' })], 0).gain).toBeNull()
  })
})
