import { describe, expect, it } from 'vitest'
import type { Owned, State } from './store'
import { baseOf, mergeSince, sameState } from './syncMerge'

const o = (id: string, x: Partial<Owned> = {}): Owned => ({ card: { key: 'pokemon:' + id, game: 'pokemon', id, setId: 's', number: id, name: id, image: '' }, qty: 1, price: { value: 5, currency: 'EUR', source: '' }, addedAt: 1, ...x })
const st = (l: Owned[], x: Partial<State> = {}): State => ({ owned: Object.fromEntries(l.map(c => [c.card.key, c])), followed: [], ...x })
const ids = (s: State) => Object.values(s.owned).map(c => c.card.id).sort()

describe('réunir un appareil et le compte', () => {
  const was = st([o('a'), o('b')]), base = baseOf(was)
  it('garde ce que chacun a ajouté', () => {
    expect(ids(mergeSince(st([o('a'), o('b'), o('tel')]), st([o('a'), o('b'), o('ordi')]), base))).toEqual(['a', 'b', 'ordi', 'tel'])
  })
  it('une carte supprimée ne revient pas, des deux côtés', () => {
    expect(ids(mergeSince(st([o('a')]), was, base))).toEqual(['a'])
    expect(ids(mergeSince(was, st([o('a')]), base))).toEqual(['a'])
  })
  it('supprimée ici mais changée ailleurs : gardée', () => {
    expect(ids(mergeSince(st([o('a')]), st([o('a'), o('b', { qty: 3 })]), base))).toEqual(['a', 'b'])
  })
  it('une quantité baissée ailleurs est suivie, un prix rafraîchi ici ne compte pas comme un changement', () => {
    const b3 = baseOf(st([o('a', { qty: 3 })]))
    const m = mergeSince(st([o('a', { qty: 3, price: { value: 9, currency: 'EUR', source: '' } })]), st([o('a', { qty: 1 })]), b3)
    expect([m.owned['pokemon:a'].qty, m.owned['pokemon:a'].price?.value]).toEqual([1, 9])
    expect(mergeSince(st([o('a', { qty: 1 })]), st([o('a', { qty: 3 })]), b3).owned['pokemon:a'].qty).toBe(1)
  })
  it('un appareil ou un compte vidé n’efface rien', () => {
    expect(ids(mergeSince(st([]), was, base))).toEqual(['a', 'b'])
    expect(ids(mergeSince(was, st([]), base))).toEqual(['a', 'b'])
  })
  it('première connexion : tout est réuni', () => { expect(ids(mergeSince(st([o('x')]), was, null))).toEqual(['a', 'b', 'x']) })
  it('envies, scellé, ventes, classeurs et budget suivent aussi', () => {
    const w = (id: string) => ({ card: o(id).card, price: null, target: null, addedAt: 1 })
    const box = (id: string) => ({ id, game: 'pokemon' as const, kind: 'etb' as const, name: id, qty: 1, buy: null, value: 5, valueAt: 1, addedAt: 1 })
    const f = (setId: string) => ({ game: 'pokemon' as const, setId, name: setId, total: 1 })
    const all = st([o('a')], { wish: { p: w('p'), q: w('q') }, sealed: [box('x'), box('y')], followed: [f('1'), f('2')], budget: 50 })
    const less = st([o('a')], { wish: { p: w('p') }, sealed: [box('x')], followed: [f('1')] })
    for (const m of [mergeSince(all, less, baseOf(all)), mergeSince(less, all, baseOf(all))]) {
      expect([Object.keys(m.wish!), m.sealed!.map(x => x.id), m.followed.map(x => x.setId), m.budget]).toEqual([['p'], ['x'], ['1'], undefined])
    }
  })
  it('l’ordre des champs rendu par la base ne compte pas', () => {
    const { addedAt, card, ...rest } = o('a')
    const shuffled = st([{ card, ...rest, addedAt } as Owned])
    expect(sameState(shuffled, st([o('a')]))).toBe(true)
    expect(baseOf(shuffled)).toEqual(baseOf(st([o('a')])))
  })
})
