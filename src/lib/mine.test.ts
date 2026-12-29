import { expect, it } from 'vitest'
import { sportWords } from '../components/PriceMore'
import { mergeStates } from './merge'
import { noted, parseEuro, totals, unitValue, type Owned, type State } from './store'
import type { Price } from './types'

const card = { key: 'foot:a', game: 'foot', id: 'a', setId: 's', number: '1', name: 'x', image: '' }
const price = (value: number | null, est?: Price['est']): Price => ({ value, currency: 'EUR', source: 'x', ...(est ? { est } : {}) })
const own = (o: Partial<Owned>): Owned => ({ card, qty: 2, price: null, addedAt: 1, copies: [{ v: 'normal', lang: 'fr', qty: 2 }], ...o })
const mine = { v: 12, at: 5 }

it('mon prix compte quand aucun prix n’est connu', () => {
  for (const p of [null, price(null), price(3, 'shop'), price(3, 'ask')]) expect(unitValue(own({ price: p, mine }))).toBe(12)
  expect(totals({ owned: { a: own({ mine }) }, followed: [] }).total).toBe(24)
  expect(unitValue(own({}))).toBeNull()
})
it('un vrai prix passe devant', () => {
  const o = own({ price: price(4), mine })
  expect(noted(o)).toBeNull()
  expect(unitValue(o)).toBe(4)
})
it('la valeur gradée reste la première', () => {
  expect(unitValue(own({ mine, grade: { by: 'PSA', g: '10', value: 90 } }))).toBe(90)
  expect(unitValue(own({ mine, grade: { by: 'PSA', g: '10', value: 90, n: 1 } }))).toBe(51)
})
it('entre deux appareils, le prix noté le plus récent est gardé', () => {
  const s = (o: Owned): State => ({ owned: { [card.key]: o }, followed: [] })
  const a = s(own({ mine })), b = s(own({ qty: 3, copies: undefined, mine: { v: 15, at: 9 } }))
  expect(mergeStates(a, b).owned[card.key].mine).toEqual({ v: 15, at: 9 })
  expect(mergeStates(b, a).owned[card.key].mine).toEqual({ v: 15, at: 9 })
  expect(mergeStates(a, s(own({ qty: 3 }))).owned[card.key].mine).toEqual(mine)
})
it('lit un montant écrit à la française, et refuse le reste', () => {
  expect(['12', '12,5', '1 200,50 €', '0.99'].map(parseEuro)).toEqual([12, 12.5, 1200.5, .99])
  expect(['', '0', '-3', 'abc', '1,2,3', '99999999'].map(parseEuro)).toEqual([null, null, null, null, null, null])
})
it('sport : la recherche eBay donne la marque et la saison', () => {
  expect(sportWords('Topps Paris Saint-Germain 2024-2025 Team Set')).toBe('Topps 2024-2025')
  expect(sportWords('Adrenalyn')).toBe('Adrenalyn')
})
