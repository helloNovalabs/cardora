import { expect, it } from 'vitest'
import { newYear, offerPrice } from './fete'

it('la fête dure du 1er au 10 janvier inclus', () => {
  expect(newYear(new Date(2026, 11, 31, 23, 59))).toBeNull()
  expect(newYear(new Date(2027, 0, 1, 0, 0))).toBe(2027)
  expect(newYear(new Date(2027, 0, 10, 23, 59))).toBe(2027)
  expect(newYear(new Date(2027, 0, 11, 0, 0))).toBeNull()
  expect(newYear(new Date(2027, 1, 5))).toBeNull()
})
it('le premier mois est à moitié prix', () => {
  expect(offerPrice('plus')).toBe(199)
  expect(offerPrice('ultra')).toBe(399)
})
