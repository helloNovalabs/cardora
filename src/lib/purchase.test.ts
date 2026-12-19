import { beforeEach, describe, expect, it } from 'vitest'
import { mergeBuy, recordPurchase } from './purchase'
import { getState, replaceState } from './store'
import type { Card } from './types'

const card: Card = { key: 'onepiece:1', game: 'onepiece', id: '1', setId: 's', number: '1', name: 'Luffy', image: '' }
const DAY = Date.UTC(2026, 11, 19)

describe('prix payé', () => {
  it('premier achat : le prix payé', () => {
    expect(mergeBuy(null, 0, 20, 1)).toBe(20)
  })
  it('moyenne pondérée', () => {
    expect(mergeBuy(10, 2, 40, 1)).toBe(20)
    expect(mergeBuy(10, 1, 15, 2)).toBeCloseTo(13.33)
  })
})

describe('Je l\'ai achetée', () => {
  beforeEach(() => replaceState({ owned: {}, followed: [] }))
  it('range la carte avec le prix payé, la date et la langue, et la retire des envies', () => {
    replaceState({ owned: {}, followed: [], wish: { [card.key]: { card, price: null, target: 15, addedAt: 1 } } })
    recordPurchase(card, null, { paid: 12.5, qty: 2, lang: 'ja', at: DAY })
    const o = getState().owned[card.key]
    expect(o.qty).toBe(2)
    expect(o.buy).toBe(12.5)
    expect(o.boughtAt).toBe(DAY)
    expect(o.copies?.every(c => c.lang === 'ja')).toBe(true)
    expect(getState().wish?.[card.key]).toBeUndefined()
  })
  it('carte déjà possédée : moyenne pondérée, date d\'avant gardée', () => {
    recordPurchase(card, null, { paid: 10, qty: 2, at: DAY })
    recordPurchase(card, null, { paid: 40, qty: 1, at: DAY + 86400_000 })
    const o = getState().owned[card.key]
    expect(o.qty).toBe(3)
    expect(o.buy).toBe(20)
    expect(o.boughtAt).toBe(DAY)
  })
})
