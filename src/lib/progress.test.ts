import { expect, it } from 'vitest'
import { readFriendCards, readGroupSets } from './friendData'
import { byProgress, friendSets, groupSetList, pctOf, ranking, swapSet } from './progress'
import type { Card } from './types'

const c = (id: string, setId = 'sv1', game = 'pokemon', setName = 'Nom ' + setId): Card => ({ key: `${game}:${id}`, game: game as Card['game'], id, setId, number: '1', name: id, image: '', setName })
const o = (id: string, qty = 1, setId = 'sv1') => ({ card: c(id, setId), qty })
const U = (n: number) => `00000000-0000-4000-8000-00000000000${n}`

it('ne dit 100 % que pour une extension finie, et jamais 0 % quand on a une carte', () => {
  expect([pctOf(0, 200), pctOf(1, 300), pctOf(142, 207), pctOf(206, 207), pctOf(207, 207), pctOf(210, 207), pctOf(3, 0)]).toEqual([0, 1, 68, 99, 100, 100, 0])
})

it('compte ses extensions à côté des miennes, séries spéciales comprises', () => {
  const rows = friendSets([o('a'), o('b'), o('g', 1, 'swsh12.5gg'), o('h', 1, 'swsh12.5')], [o('a'), o('z', 1, 'sv2')])
  expect(rows.map(r => [r.key, r.his, r.mine, r.name])).toEqual([['pokemon:sv1', 2, 1, 'Nom sv1'], ['pokemon:swsh12.5', 2, 0, 'Nom swsh12.5']])
  expect(byProgress(rows, k => (k === 'pokemon:sv1' ? 200 : 20)).map(r => r.setId)).toEqual(['swsh12.5', 'sv1'])
  expect(byProgress(rows, k => (k === 'pokemon:sv1' ? 200 : 0)).map(r => r.setId)).toEqual(['sv1', 'swsh12.5'])
})

it('trouve ce que chacun peut donner, les doubles d’abord', () => {
  const worth = (x: { card: Card }) => ({ b: 9, d: 50, e: 1 }[x.card.id as 'b'] ?? 0)
  const s = swapSet('pokemon:sv1', [o('a'), o('b', 2), o('d'), o('e', 3), o('x', 5, 'sv2')], [o('a', 4), o('f'), o('y', 1, 'sv2')], worth)
  expect(s.get.map(x => x.card.id)).toEqual(['b', 'e', 'd'])
  expect(s.give.map(x => x.card.id)).toEqual(['f'])
  expect([s.his.length, s.mine.length]).toEqual([4, 2])
})

it('classe les membres d’un groupe, à égalité la même place', () => {
  const counts = readGroupSets([
    { who: U(1), game: 'pokemon', set: 'swsh12.5gg', name: 'Galerie', n: 5 }, { who: U(1), game: 'pokemon', set: 'swsh12.5', name: 'Zénith Suprême', n: 10 },
    { who: U(2), game: 'pokemon', set: 'swsh12.5', name: '', n: 15 }, { who: U(2), game: 'pokemon', set: 'sv1', name: 'X', n: 90 },
    { who: 'x', game: 'pokemon', set: 'sv1', n: 3 }, { who: U(1), game: 'inconnu', set: 'sv1', n: 3 }, { who: U(1), game: 'pokemon', set: '../x', n: 3 }, { who: U(1), game: 'pokemon', set: 'sv1', n: 'beaucoup' },
  ])
  expect(counts).toHaveLength(4)
  const l = groupSetList(counts, [o('h', 1, 'swsh12.5')], 'moi')
  expect(l.map(x => [x.setId, x.name, x.who.size])).toEqual([['swsh12.5', 'Zénith Suprême', 3], ['sv1', 'X', 1]])
  expect(ranking([{ id: 'moi' }, { id: U(1) }, { id: U(2) }, { id: U(3) }], l[0].who).map(x => [x.p.id, x.n, x.place])).toEqual([[U(1), 15, 1], [U(2), 15, 1], ['moi', 1, 3], [U(3), 0, 4]])
})

it('lit les versions d’un ami, et rien de faux', () => {
  const card = { ...c('a'), image: '' }, read = (more: object, all = {}) => readFriendCards({ cards: [{ card, qty: 2, ...more }], wish: [], ...all })!
  expect(read({ copies: [{ v: 'reverse-pokeball', lang: 'fr', qty: 1, cond: 'PO' }, { v: '<b>', lang: 'fr', qty: 1 }, { v: 'normal', lang: 'x y', qty: 1 }, { v: 'holo', qty: -1 }, null] }, { versions: true })).toEqual({
    versions: true, wish: [], cards: [{ card, qty: 2, price: null, copies: [{ v: 'reverse-pokeball', lang: 'fr', qty: 1 }, { v: 'normal', lang: '', qty: 1 }] }],
  })
  expect('versions' in read({})).toBe(false)
  expect(read({ copies: 'faux' }).cards[0].copies).toBeUndefined()
})
