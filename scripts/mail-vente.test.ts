import { describe, expect, it } from 'vitest'
import { euP, ownValue, pokeEur, sellHitsOf } from '../api/alerts'
import { unitValue, type Owned } from '../src/lib/store'
import { pokePrice } from '../src/lib/priceAvg'
import type { Card } from '../src/lib/types'

const card = { key: 'pokemon:base1-4', game: 'pokemon', id: 'base1-4', setId: 'base1', name: 'Dracaufeu', image: '' } as Card
const own = (x: Partial<Owned>): Owned => ({ card, qty: 1, price: { value: 100, currency: 'EUR', source: 'Cardmarket', by: { reverse: 150 } } as Owned['price'], addedAt: 0, ...x })
const cas: [string, Partial<Owned>][] = [
  ['sans détail', {}],
  ['française', { lang: 'fr' }],
  ['abîmée', { copies: [{ v: 'normal', lang: 'fr', qty: 1, cond: 'PL' }] }],
  ['reverse anglaise', { copies: [{ v: 'reverse', lang: 'en', qty: 1 }] }],
  ['deux différentes', { qty: 2, copies: [{ v: 'normal', lang: 'fr', qty: 1 }, { v: 'reverse', lang: 'de', qty: 1, cond: 'EX' }] }],
  ['gradée', { grade: { value: 400 } as Owned['grade'] }],
  ['une gradée sur deux', { qty: 2, grade: { value: 400, n: 1 } as Owned['grade'] }],
]

describe('e-mail « bonne à vendre »', () => {
  it.each(cas)('même valeur que dans l’appli : %s', (_, x) => {
    const o = own(x)
    expect(ownValue(o as never, 100)).toBeCloseTo(unitValue(o)!, 6)
  })
  it('une carte abîmée n’atteint pas le prix visé pour une neuve', () => {
    const o = own({ sell: 90, copies: [{ v: 'normal', lang: 'fr', qty: 1, cond: 'PL' }] })
    expect(sellHitsOf([o as never], () => 100, new Map())).toHaveLength(0)
    expect(sellHitsOf([own({ sell: 90 }) as never], () => 100, new Map())).toHaveLength(1)
  })
  it('la hausse ne dépend pas de l’état de l’exemplaire', () => {
    const o = own({ copies: [{ v: 'normal', lang: 'fr', qty: 1, cond: 'PL' }] })
    expect(sellHitsOf([o as never], () => 130, new Map([[card.key, 100]]))[0].hot).toBeCloseTo(30)
  })
})

describe('un prix peu sûr n’annonce pas de hausse : les mêmes repères que dans l’appli', () => {
  const f = (avg1: number, avg7: number, avg30: number, trend: number, low = 1) => ({ avg: avg30, avg1, avg7, avg30, trend, low })
  const figs = [f(20, 20, 20, 20), f(9, 9, 9, 30), f(50, 60, 20, 55), f(21, 22, 20, 21), f(2, 2, 2, 2), f(3, 1, 3, 4), f(30, 31, 29, 30, 200), f(1, 1.2, 1.1, 1)]
  it.each(['sv1-1', 'base1-4', 'jp', 'eu'])('%s', id => {
    let yes = 0, no = 0
    for (const x of figs) for (const usd of [null, 1, 10, 25, 45, 150, 900]) {
      const a = pokePrice(id, x, usd == null ? null : Math.round(usd * .934 * 100) / 100), b = pokeEur(id, x, usd == null ? undefined : { marketPrice: usd })
      const want = !!a?.shaky || (id !== 'eu' && (!!a?.unsure || !!a?.thin))
      expect(!!b?.doubt, JSON.stringify([x, usd])).toBe(want)
      if (want) yes++; else no++
    }
    expect(yes).toBeGreaterThan(0); expect(no).toBeGreaterThan(0)
  })
  it('le repère suit le prix européen des autres jeux', () => {
    expect(euP([20, 20, 60, 50, 1, 20] as never, 40, false).doubt).toBe(true)
    expect(euP([20, 20, 21, 22, 1, 20] as never, 22, false).doubt).toBeUndefined()
  })
})
