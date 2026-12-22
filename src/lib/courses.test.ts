import { expect, it, vi } from 'vitest'
vi.mock('./supabase', () => ({ supabase: {} }))
import { courseOf, moveOf } from './courses'
import type { Position } from './portfolio'
import { USD_TO_EUR } from './store'

const pos = (price: object, o: Partial<Position> = {}) => ({ id: 'a', kind: 'card', qty: 2, unit: 12, value: 24, gain: 4, pct: 20, card: { key: 'pokemon:a' }, owned: { price: { value: 12, currency: 'EUR', source: '', ...price } }, ...o }) as unknown as Position
const row = (d: string, v: number, cur = 'EUR') => ({ card_key: 'pokemon:a', d, v, cur })

it('les relevés du matin, dans l’ordre, puis le prix du jour', () => {
  expect(courseOf(pos({}), ['05', '01', '03', '02', '04'].map(d => row(`2026-12-${d}`, Number(d))))).toEqual([1, 2, 3, 4, 5, 12])
})
it('trop peu de relevés : les moyennes du marché, sinon rien', () => {
  expect(courseOf(pos({ avg30: 10, avg7: 11 }), [row('2026-12-01', 3)])).toEqual([10, 11, 12])
  expect(courseOf(pos({}))).toBeNull()
})
it('une autre monnaie n’est jamais mélangée, et les dollars sont convertis', () => {
  const usd = [1, 2, 3, 4, 5].map(n => row(`2026-12-0${n}`, 10, 'USD'))
  expect(courseOf(pos({}), usd)).toBeNull()
  expect(courseOf(pos({ currency: 'USD', value: 20 }), usd)).toEqual([...Array(5).fill(10 * USD_TO_EUR), 20 * USD_TO_EUR])
})
it('la variation vaut pour tous les exemplaires, et rien pour une carte gradée', () => {
  const m = moveOf(pos({ avg30: 10, avg7: null }), '30')!
  expect(m.pct).toBeCloseTo(20); expect(m.eur).toBeCloseTo(4)
  expect(moveOf(pos({ avg30: 10, avg7: null }), '7')).toBeNull()
  expect(moveOf(pos({ avg30: 10 }, { kind: 'graded' }), '30')).toBeNull()
  expect(moveOf(pos({}), 'achat')).toEqual({ pct: 20, eur: 4 })
})
