import { describe, expect, it } from 'vitest'
import { salesFor } from './graded'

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
