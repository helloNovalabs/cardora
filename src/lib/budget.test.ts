import { USD_TO_EUR } from './rate'
import { describe, expect, it } from 'vitest'
import { planBudget } from './budget'
import { mergeStates } from './merge'
import type { State, Wish } from './store'
import type { Card } from './types'

const w = (id: string, v: number | null, target: number | null = null): Wish => ({
  card: { key: 'g:' + id, game: 'onepiece', id, setId: 's', number: id, name: id, image: '' } as Card,
  price: v == null ? null : { value: v, currency: 'EUR', source: '' }, target, addedAt: 1,
})
const ids = (l: Wish[]) => l.map(x => x.card.id)

describe('liste à acheter', () => {
  it('sans budget', () => {
    const r = planBudget([w('a', 30), w('b', 25), w('n', null)], null)
    expect(ids(r.inside)).toEqual(['b', 'a', 'n'])
    expect(r.outside).toEqual([])
    expect(r.total).toBe(55)
    expect(r.left).toBeNull()
    expect(planBudget([w('a', 30)], 0).outside).toEqual([])
  })
  it('budget 50 : 30 et 10 rentrent, 25 dépasse', () => {
    const r = planBudget([w('a', 30, 40), w('b', 25), w('c', 10)], 50)
    // 30 est à ton prix (cible 40) : il passe d'abord ; puis les moins chères
    expect(ids(r.inside)).toEqual(['a', 'c'])
    expect(ids(r.outside)).toEqual(['b'])
    expect(r.total).toBe(40)
    expect(r.left).toBe(10)
  })
  it('sans prix : hors budget', () => {
    expect(ids(planBudget([w('n', null), w('c', 10)], 50).outside)).toEqual(['n'])
  })
  it('dollars convertis', () => {
    expect(planBudget([{ ...w('u', null), price: { value: 100, currency: 'USD', source: '' } }], 95).total).toBeCloseTo(100 * USD_TO_EUR)
  })
})

describe('fusion', () => {
  const base: State = { owned: {}, followed: [] }
  it('fusion garde le budget', () => {
    expect(mergeStates({ ...base, budget: 80 }, base).budget).toBe(80)
    expect(mergeStates(base, { ...base, budget: 60 }).budget).toBe(60)
    expect(mergeStates({ ...base, budget: 80 }, { ...base, budget: 60 }).budget).toBe(80)
    expect('budget' in mergeStates(base, base)).toBe(false)
  })
})
