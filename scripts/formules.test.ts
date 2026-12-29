import { beforeEach, describe, expect, it } from 'vitest'
import { cleanGrade } from '../api/scan'
import { keepAlerts } from '../api/alerts'
import { byTongue, wanted } from '../src/lib/eyeClient'
import { rightsIn, tierIn } from '../src/lib/plus'
import { addCard, addGraded, getState, gradedQty, replaceState, unitValue } from '../src/lib/store'
import type { Card, Price } from '../src/lib/types'

const card = (id: string): Card => ({ key: `pokemon:${id}`, game: 'pokemon', id, setId: 's', name: id, number: '1' }) as Card
const price = { value: 10, currency: 'EUR' } as Price

describe('les formules', () => {
  const until = new Date(Date.now() + 1e8).toISOString(), plus = (tier: 'plus' | 'ultra', u = until) => ({ open: true, plus: { tier, until: u, cancel: false, period: 'month' as const } })
  it('suivent le tableau, et ne limitent rien avant l’ouverture', () => {
    expect(rightsIn({ open: false, plus: null })).toMatchObject({ graded: true, csv: true, pages: Infinity })
    expect(rightsIn(null).profit).toBe(true)
    expect(rightsIn({ open: true, plus: null })).toEqual({ reads: 20, pages: 0, history: 30, graded: false, alerts: 0, csv: false, profit: false })
    expect(rightsIn(plus('plus'))).toEqual({ reads: 150, pages: 5, history: 183, graded: true, alerts: 5, csv: false, profit: false })
    expect(rightsIn(plus('ultra'))).toMatchObject({ history: Infinity, alerts: Infinity, csv: true, profit: true })
    expect(tierIn(plus('ultra', '2020-01-01'))).toBe('free')
  })
  it('gardent les alertes les plus anciennes, sans rien effacer d’autre', () => {
    const w = (n: number) => ({ card: card('w' + n), target: 5, addedAt: n }), d = { wish: { a: w(3), b: w(1) }, owned: { x: { card: card('x'), sell: 9 }, y: { card: card('y') } } }
    expect(keepAlerts(d, Infinity)).toBe(d)
    expect(keepAlerts(d, 0)).toMatchObject({ wish: {}, owned: {} })
    expect(Object.keys(keepAlerts(d, 1).wish!)).toEqual(['b'])
    expect(keepAlerts(d, 2).owned!.x.sell).toBeNull()
    expect(keepAlerts(d, 3).owned!.x.sell).toBe(9)
  })
})
describe('les cartes gradées', () => {
  beforeEach(() => replaceState({ owned: {}, followed: [] }))
  it('lisent l’étiquette sans rien inventer', () => {
    expect(cleanGrade({ grade_company: 'PSA', grade_note: 'GEM MT 10', cert: '8123 4567' })).toEqual({ gradeBy: 'PSA', grade: '10', cert: '81234567' })
    expect(cleanGrade({ grade_company: 'Beckett', grade_note: '9,5' })).toEqual({ gradeBy: 'BGS', grade: '9.5' })
    expect(cleanGrade({ grade_company: 'PSA', grade_note: '45' })).toEqual({ gradeBy: 'PSA' })
    expect(cleanGrade({ grade_company: 'CGC', grade_note: 10, grade_label: 'PRISTINE' })).toEqual({ gradeBy: 'CGC', grade: '10', gradeTop: true })
    expect(cleanGrade({ grade_company: 'CGC', grade_note: 10, grade_label: 'GEM MINT' })).toEqual({ gradeBy: 'CGC', grade: '10' })
    // Un BGS 10 doré porte aussi le mot « Pristine » : ce n'est pas un Black Label
    expect(cleanGrade({ grade_company: 'BGS', grade_note: 10, grade_label: 'PRISTINE', sub_grades: [10, 10, 9.5, 10] })).toEqual({ gradeBy: 'BGS', grade: '10', subs: ['10', '10', '9.5', '10'] })
    expect(cleanGrade({ grade_company: 'Beckett', grade_note: 10, sub_grades: [10, 10, 10, 10] })).toMatchObject({ gradeTop: true })
    expect(cleanGrade({ grade_company: 'PCA', grade_note: '10+' })).toEqual({ gradeBy: 'PCA', grade: '10', gradeTop: true })
    expect(cleanGrade({ grade_company: 'BGS', grade_note: 9, sub_grades: [9, 9, '', 9] })).toEqual({ gradeBy: 'BGS', grade: '9' })
    expect(cleanGrade({ grade_company: 'Panini', grade_note: '10' })).toEqual({})
  })
  it('laissent leur prix aux exemplaires non gradés', () => {
    const c = { ...card('p'), game: 'magic' }, of = () => getState().owned[c.key]
    addCard(c, price)
    expect(addGraded(c, price, { by: 'PSA', g: '9', value: 100 })).toBe(true)
    expect([of().qty, gradedQty(of()), unitValue(of())! * of().qty]).toEqual([2, 1, 110])
    addCard(c, price); expect(gradedQty(of())).toBe(1)
    expect(addGraded(c, price, { by: 'PSA', g: '9', value: 100 })).toBe(true); expect(gradedQty(of())).toBe(2)
    expect(addGraded(c, price, { by: 'PSA', g: '7', value: 40 })).toBe(false); expect(of().grade!.g).toBe('9')
  })
})
describe('l’œil', () => {
  it('ne charge que les jeux utiles', () => {
    expect(wanted(['pokemon', 'vanguard', 'weiss'], ['pokemon'], [])).toEqual(['pokemon'])
    expect(wanted(['pokemon', 'vanguard', 'weiss'], ['weiss', 'pokemon'], ['vanguard'])).toEqual(['weiss', 'pokemon', 'vanguard'])
  })
  it('garde la carte française plutôt que sa jumelle japonaise', () => {
    const h = (game: string, score: number) => ({ game, i: 1, score })
    expect(byTongue([h('pokemonjp', 0.86), h('pokemon', 0.85)])).toEqual({ main: [h('pokemon', 0.85)], other: [h('pokemonjp', 0.86)] })
    expect(byTongue([h('pokemonjp', 0.9), h('pokemon', 0.8)]).main[0].game).toBe('pokemonjp')
  })
})
