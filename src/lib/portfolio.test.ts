import { expect, it, vi } from 'vitest'
vi.hoisted(() => { const m = new Map<string, string>(); vi.stubGlobal('localStorage', { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => m.set(k, v), removeItem: (k: string) => m.delete(k) }) })
import { paidAt, perf, positions } from './portfolio'
import { sealedDue } from './refresh'
import type { Sealed, State } from './store'

const D = 864e5, now = Date.now(), iso = (n: number) => new Date(now - n * D).toLocaleDateString('sv-SE')
const box = (id: string, value: number, buy: number | null, added: number, bought = added): Sealed =>
  ({ id, game: 'pokemon', kind: 'display', name: id, qty: 1, buy, value, valueAt: now, addedAt: now - added * D, boughtAt: now - bought * D })
const st = (sealed: Sealed[], x: Partial<State> = {}): State => ({ owned: {}, followed: [], sealed, history: [{ d: iso(10), v: 100, cards: 0, sealed: 100 }], ...x })
const ch = (s: State) => perf(s, positions(s), 7)

it('un objet déjà là qui monte est un gain', () => { expect(ch(st([box('a', 120, 80, 40)]))!.ch).toBeCloseTo(20) })
it('ajouter un objet acheté avant ne fait pas de gain', () => { expect(ch(st([box('a', 100, 80, 40), box('b', 500, 50, 2, 300)]))!.ch).toBeCloseTo(0) })
it('un achat récent compte seulement ce qu’il a pris depuis', () => { expect(ch(st([box('a', 100, 80, 40), box('b', 60, 50, 2)]))!.ch).toBeCloseTo(10) })
it('vendre au prix du marché ne fait pas de perte', () => {
  const sale = { id: 'v', card: { key: 'k', game: 'pokemon', id: 'x', setId: 'y', name: 'z' }, qty: 1, price: 100, fees: 0, buy: 80, at: now - D, boughtAt: now - 40 * D }
  expect(ch(st([], { sales: [sale] as unknown as State['sales'] }))!.ch).toBeCloseTo(0)
})
it('l’argent mis suit les ajouts', () => {
  const s = st([box('a', 100, 80, 40), box('b', 60, 50, 2)]), p = positions(s)
  expect([paidAt(s, p, iso(10)), paidAt(s, p, iso(0))]).toEqual([80, 130])
})
it('seul le scellé suivi dont le prix est vieux est relu', () => {
  expect(sealedDue([{ ...box('a', 1, 1, 1), src: '3/1/1', valueAt: now - 2 * D }, { ...box('b', 1, 1, 1), src: '3/1/2' }, box('c', 1, 1, 1)]).map(x => x.id)).toEqual(['a'])
})
