import { describe, expect, it } from 'vitest'
import { ownValue, sellHitsOf } from '../api/alerts'
import { unitValue, type Owned } from '../src/lib/store'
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
