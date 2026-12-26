import { expect, it } from 'vitest'
import { packShow, packTrade, readShow, readTrade } from './share'
import { fairness, fromSealed, hidePaid, toBalance, toLink, type Item } from './trade'
import type { Owned, Sealed } from './store'

const it1 = (key: string, market: number | null, qty = 1, own?: number): Item => ({ key, qty, market, own })
const own = (id: string, value: number, qty = 1) => ({ card: { key: id }, qty, price: { value, currency: 'EUR', source: '' } }) as unknown as Owned

it('juge un échange, argent compris', () => {
  expect(fairness([], [], 0).fair).toBe('vide')
  expect(fairness([], [], 50)).toMatchObject({ fair: 'vide', a: 50 })
  expect(fairness([it1('a', 100)], [], -100).fair).toBe('juste')
  expect(fairness([it1('a', 100)], [it1('b', 100)], 0).fair).toBe('juste')
  expect(fairness([it1('a', 100)], [it1('b', 60)], 0)).toMatchObject({ fair: 'perd', diff: -40 })
  expect(fairness([it1('a', 100)], [it1('b', 60)], -40).fair).toBe('juste')
  expect(fairness([it1('a', 60)], [it1('b', 100)], 40).fair).toBe('juste')
  expect(fairness([it1('a', 90)], [it1('b', 100)], 0).fair).toBe('presque')
})
it('ne donne pas de verdict quand un prix manque, et suit le prix changé à la main', () => {
  expect(fairness([it1('a', null)], [it1('b', 60)], 0).fair).toBe('inconnu')
  expect(fairness([it1('a', null, 2, 30)], [it1('b', 60)], 0).fair).toBe('juste')
})
it('propose les cartes au plus près de l’écart, les doubles d’abord', () => {
  const l = [own('loin', 5), own('pile', 40), own('double', 36, 2), own('trop', 90), own('prise', 40)]
  expect(toBalance(l, new Set(['prise']), 40).map(o => o.card.key)).toEqual(['double', 'pile'])
  expect(toBalance(l, new Set(), 0)).toEqual([])
})
it('un lien d’échange se lit de l’autre côté', () => {
  const h = packTrade({ give: [{ game: 'pokemon', set: 'sv03.5', id: 'sv03.5-199', qty: 2, tag: 'PSA 10', price: 1270 }], get: [{ game: 'pokemon', name: 'Coffret d’élite é', kind: 'etb', qty: 1, price: 60 }], cash: 15 })
  expect(h).toMatch(/^#e=[\w-]+$/)
  const t = readTrade(h)!
  expect(t.get[0]).toEqual({ game: 'pokemon', set: 'sv03.5', id: 'sv03.5-199', qty: 2, tag: 'PSA 10', price: 1270 })
  expect(t.give[0]).toMatchObject({ name: 'Coffret d’élite é', kind: 'etb' })
  expect(t.cash).toBe(-15)
})
it('un lien abîmé ou trafiqué ne casse rien', () => {
  expect(readTrade('#e=pasbon')).toBeNull()
  expect(readShow('')).toBeNull()
  const bad = (v: unknown) => '#e=' + btoa(JSON.stringify(v))
  expect(readTrade(bad([[[0, 'jeu-inconnu', 'a', 'b', 1]], [], 0]))).toBeNull()
  expect(readTrade(bad([[[0, 'pokemon', '../x', 'b', 1]], [], 0]))).toBeNull()
  expect(readTrade(bad([[[0, 'pokemon', 'a', 'b', 1e9, -5]], [], 1e99]))).toEqual({ give: [], get: [{ game: 'pokemon', set: 'a', id: 'b', qty: 99, price: undefined, tag: undefined }], cash: 0 })
})
it('une vitrine garde son titre et 9 cartes au plus', () => {
  const cards = Array.from({ length: 12 }, (_, i) => ({ game: 'pokemon', set: 'sv03.5', id: 'c' + i, qty: 1 }))
  const s = readShow(packShow({ title: 'Mes trésors', prices: true, cards }))!
  expect(s.title).toBe('Mes trésors'); expect(s.prices).toBe(true); expect(s.cards).toHaveLength(9)
})
it('un produit scellé ne montre jamais ce qu’on a payé', () => {
  const box = { id: 's1', game: 'pokemon', kind: 'display', name: 'Display 151', qty: 1, buy: 123.45, value: null } as unknown as Sealed
  expect(JSON.stringify(fromSealed(box))).not.toContain('123.45')
  expect(readTrade(packTrade({ give: [toLink(fromSealed(box))], get: [], cash: 0 }))!.get[0].price).toBeUndefined()
  expect(fromSealed({ ...box, value: 200 }).market).toBe(200)
  const old: Item = { ...fromSealed(box), market: 123.45 }
  expect(hidePaid([old], [box])[0].market).toBeNull()
  expect(hidePaid([{ ...old, own: 150 }], [box])[0].own).toBe(150)
})
