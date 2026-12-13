import { describe, expect, it } from 'vitest'
import { estimateGraded, salesFor } from './graded'

const g = { 'PSA 10': { median: 100, count: 12, last: '2026-12-01' }, 'BGS 9.5': { median: 50, count: 1 } }

describe('ventes d’une note', () => {
  it('donne la médiane en euros, le nombre de ventes et la date', () => {
    expect(salesFor(g, { by: 'PSA', g: '10' }, 0.9)).toEqual({ eur: 90, count: 12, last: '2026-12-01' })
  })
  it('rien pour une note sans ventes connues', () => {
    expect(salesFor(g, { by: 'PSA', g: '9' }, 0.9)).toBeNull()
    expect(salesFor(g, { by: 'CollectAura', g: '10' }, 0.9)).toBeNull()
    expect(salesFor(null, { by: 'PSA', g: '10' }, 0.9)).toBeNull()
  })
  it('arrondit au centime', () => {
    expect(salesFor({ 'PSA 10': { median: 10.006, count: 2 } }, { by: 'PSA', g: '10' }, 1)?.eur).toBe(10.01)
  })
})

describe('estimation de la valeur gradée', () => {
  it('vraies ventes de la note : on les prend telles quelles', () => {
    const e = estimateGraded(50, { by: 'PSA', g: '10' }, { 'PSA 10': { median: 100, count: 12 } }, 0.9)
    expect(e).toMatchObject({ eur: 90, from: 'sales' })
  })
  it('pas de vente en PSA 10 mais en PSA 9 : on part des ventes de la carte', () => {
    const e = estimateGraded(50, { by: 'PSA', g: '10' }, { 'PSA 9': { median: 100, count: 5 } }, 1)!
    expect(e.from).toBe('card')
    expect(e.eur).toBeGreaterThan(100)
    expect(e.low).toBeLessThan(e.eur); expect(e.high).toBeGreaterThan(e.eur)
  })
  it('aucune vente : d’après le prix brut, PSA 10 vaut plus que le brut et plus que PSA 9', () => {
    const p10 = estimateGraded(100, { by: 'PSA', g: '10' }, null, 1)!
    const p9 = estimateGraded(100, { by: 'PSA', g: '9' }, null, 1)!
    expect(p10.from).toBe('raw')
    expect(p10.eur).toBeGreaterThan(p9.eur); expect(p9.eur).toBeGreaterThan(100 * 0.9)
  })
  it('une carte à 1 € gradée PSA 10 ne vaut pas 3 € : il y a un plancher', () => {
    expect(estimateGraded(1, { by: 'PSA', g: '10' }, null, 1)!.eur).toBeGreaterThanOrEqual(20)
  })
  it('CGC 10 vaut moins que PSA 10 ; note basse vaut moins que le brut', () => {
    expect(estimateGraded(200, { by: 'CGC', g: '10' }, null, 1)!.eur).toBeLessThan(estimateGraded(200, { by: 'PSA', g: '10' }, null, 1)!.eur)
    expect(estimateGraded(200, { by: 'PSA', g: '6' }, null, 1)!.eur).toBeLessThan(200)
  })
  it('sans prix brut ni ventes : rien', () => {
    expect(estimateGraded(null, { by: 'PSA', g: '10' }, null, 1)).toBeNull()
  })
})
