import { describe, expect, it } from 'vitest'
import { avgPrice } from './priceAvg'

describe('prix moyen', () => {
  it('moyenne des chiffres connus, au centime', () => {
    expect(avgPrice([3.26, 3.25, 3.25])).toBe(3.25)
    expect(avgPrice([155.02, 161.99, 154.72])).toBe(157.24)
  })
  it('ignore les chiffres absents ou nuls', () => {
    expect(avgPrice([null, 2, undefined])).toBe(2)
    expect(avgPrice([])).toBeNull()
    expect(avgPrice([0, -1])).toBeNull()
  })
})
