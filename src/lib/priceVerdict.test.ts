import { USD_TO_EUR } from './rate'
import { describe, expect, it } from 'vitest'
import { priceVerdict } from './priceVerdict'

describe('jauge Bon prix ?', () => {
  it('bon, moyen, cher selon la moyenne du mois', () => {
    expect(priceVerdict({ value: 90, avg30: 100, low: 80, currency: 'EUR', source: '' })).toMatchObject({ level: 'bon', gap: -10, now: 90, avg30: 100, low: 80 })
    expect(priceVerdict({ value: 105, avg30: 100, currency: 'EUR', source: '' })?.level).toBe('moyen')
    expect(priceVerdict({ value: 112, avg30: 100, currency: 'EUR', source: '' })?.level).toBe('cher')
  })
  it('seuils à 8 %', () => {
    expect(priceVerdict({ value: 92, avg30: 100, currency: 'EUR', source: '' })?.level).toBe('bon')
    expect(priceVerdict({ value: 108, avg30: 100, currency: 'EUR', source: '' })?.level).toBe('cher')
    expect(priceVerdict({ value: 93, avg30: 100, currency: 'EUR', source: '' })?.level).toBe('moyen')
  })
  it('sans moyenne : null', () => {
    expect(priceVerdict({ value: 50, currency: 'USD', source: '' })).toBeNull()
    expect(priceVerdict({ value: 50, avg30: 0, currency: 'EUR', source: '' })).toBeNull()
    expect(priceVerdict({ value: null, avg30: 50, currency: 'EUR', source: '' })).toBeNull()
    expect(priceVerdict(null)).toBeNull()
  })
  it('dollars convertis en euros', () => {
    const v = priceVerdict({ value: 100, avg30: 100, low: 50, currency: 'USD', source: '' })
    expect(v?.now).toBeCloseTo(100 * USD_TO_EUR)
    expect(v?.avg30).toBeCloseTo(100 * USD_TO_EUR)
    expect(v?.low).toBeCloseTo(50 * USD_TO_EUR)
    expect(v?.gap).toBe(0)
  })
})
