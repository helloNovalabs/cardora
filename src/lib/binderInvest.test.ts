import { describe, expect, it } from 'vitest'
import { binderMoney, change30 } from './binderInvest'
import type { Owned } from './store'
import type { Price } from './types'

const P = (value: number | null, avg30?: number): Price => ({ value, currency: 'EUR', source: 't', avg30 })
const own = (n: string, price: Price | null, qty = 1, buy?: number): Owned => ({
  card: { key: `pokemon:a-${n}`, game: 'pokemon', id: `a-${n}`, setId: 'a', number: n, name: n, image: '' },
  qty, price, addedAt: 0, buy,
})

describe('investissement dans un classeur', () => {
  it('variation 30 jours', () => {
    expect(change30(P(12, 10))).toBeCloseTo(20)
    expect(change30(P(8, 10))).toBeCloseTo(-20)
    expect(change30(P(8))).toBeNull()
    expect(change30(null)).toBeNull()
  })

  it('valeur de tout, gain seulement sur les cartes avec prix payé', () => {
    const m = binderMoney([own('1', P(10), 2, 4), own('2', P(5)), own('3', null)])
    expect(m.value).toBe(25)
    expect(m.paid).toBe(8)
    expect(m.gain).toBe(12)
    expect(m.pct).toBe(150)
    expect(m.noBuy).toBe(2)
  })

  it('pas de gain sans aucun prix payé', () => {
    const m = binderMoney([own('1', P(10))])
    expect(m.gain).toBeNull()
    expect(m.pct).toBeNull()
  })

  it('les cartes qui montent, la plus forte d abord, sans les baisses', () => {
    const m = binderMoney([own('1', P(11, 10)), own('2', P(20, 10)), own('3', P(9, 10)), own('4', P(10.05, 10))])
    expect(m.risers.map(r => r.o.card.number)).toEqual(['2', '1'])
  })

  it('une gradée avec sa valeur notée n a pas de variation', () => {
    const g = { ...own('1', P(20, 10)), grade: { by: 'PSA', g: '10', value: 100 } }
    expect(binderMoney([g]).risers).toHaveLength(0)
  })
})
