import { describe, expect, it } from 'vitest'
import { mainCards, planSet, spares } from './coach'
import { adLinks, byDeal, judge, type Deal } from './deals'
import type { Card, Price } from './types'
import type { Owned } from './store'

const c = (n: number): Card => ({ key: 'x:' + n, game: 'x', id: String(n), setId: 's', number: String(n), name: 'C' + n, image: '' })
const p = (v: number, currency: 'EUR' | 'USD' = 'EUR'): Price => ({ value: v, currency, source: 'test' })
describe('plan d’un classeur', () => {
  const cards = [1, 2, 3, 4, 5].map(c)
  it('prend les moins chères d’abord sans dépasser le budget', () => {
    const r = planSet(cards, { 'x:2': p(3), 'x:3': p(1), 'x:4': p(50) }, new Set(['x:1']), 5, 5)
    expect(r.buy.map(x => x.card.id)).toEqual(['3', '2'])
    expect(r).toMatchObject({ spent: 4, from: 20, to: 60, missing: 4, unpriced: 1, rest: 50 })
  })
  it('laisse les secrètes hors du plan', () => {
    expect(mainCards(cards, 4).map(x => x.id)).toEqual(['1', '2', '3', '4'])
    expect(mainCards(cards.map(x => ({ ...x, number: 'OP-' + x.number })), 4)).toHaveLength(5)
  })
  it('compte les doubles, pas les cartes gradées', () => {
    const o = (n: number, qty: number, v: number, grade = null as unknown) => ({ card: c(n), qty, price: p(v), addedAt: 0, grade }) as unknown as Owned
    expect(spares([o(1, 3, 2), o(2, 1, 9), o(3, 2, 5, { by: 'PSA', g: '10' })])).toMatchObject({ n: 2, eur: 4 })
  })
})
describe('annonces', () => {
  it('juge le prix', () => {
    expect(judge(70, 100, true)).toEqual({ verdict: 'super', off: -30 })
    expect(judge(90, 100, true).verdict).toBe('bon')
    expect(judge(100, 100, true).verdict).toBe('normal')
    expect(judge(130, 100, true).verdict).toBe('cher')
    expect(judge(10, 100, true).verdict).toBe('louche')
    expect(judge(1, 5, true).verdict).toBe('super')
    expect(judge(10, null, true).verdict).toBe('inconnu')
    expect(judge(10, 100, false).verdict).toBe('inconnu')
  })
  it('range les meilleures en premier', () => {
    const d = (price: number, market: number) => ({ ad: { title: '', price, read: null }, market, ...judge(price, market, true) }) as Deal
    expect([d(100, 100), d(70, 100), d(5, 10), d(200, 100)].sort(byDeal).map(x => x.ad.price)).toEqual([70, 5, 100, 200])
  })
  it('prépare les recherches', () => {
    expect(adLinks('Dracaufeu ex', 40)[0].url).toBe('https://www.leboncoin.fr/recherche?text=Dracaufeu%20ex&price=min-40')
    expect(adLinks('Mew')[1].url).toBe('https://www.vinted.fr/catalog?search_text=Mew')
  })
})
