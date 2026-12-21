import { describe, expect, it } from 'vitest'
import { goodPrice, isOldPoke, midPrice, saneMarket } from './priceAvg'

describe('prix en bon état', () => {
  it('prend le chiffre du milieu : un prix fou isolé ne compte pas', () => {
    expect(midPrice([213.4, 405.11, 47.71, 220.49])).toBe(216.95)
    expect(midPrice([3.26, 3.25, 3.25])).toBe(3.25)
    expect(midPrice([null, 2, undefined, 0, -1])).toBe(2)
    expect(midPrice([])).toBeNull()
  })
  it('écarte un prix TCGplayer impossible', () => {
    expect(saneMarket(105, 650, 1750)).toBe(650)
    expect(saneMarket(299, 240, 334)).toBe(299)
    expect(saneMarket(null, 1, 4)).toBe(4)
    expect(saneMarket()).toBeNull()
  })
  it('carte récente : Cardmarket, même si TCGplayer est plus cher', () => {
    expect(goodPrice('sv03.5-199', [312, 311, 302, 300], 500)).toEqual({ v: 306.5, k: 1 })
  })
  it('carte ancienne tirée vers le bas par les cartes usées : moyenne des deux marchés', () => {
    const r = goodPrice('base1-4', [375, 334, 353, 472], 920)!
    expect(r.v).toBe(642)
    expect(r.k).toBeCloseTo(642 / 364)
  })
  it('carte ancienne aux prix proches, ou à quelques centimes : rien ne bouge', () => {
    expect(goodPrice('base1-58', [7.71, 7.53, 6.08, 9.19], 4.26)?.k).toBe(1)
    expect(goodPrice('bw1-1', [0.15, 0.16, 0.12], 0.32)?.k).toBe(1)
    expect(goodPrice('base1-4', [], 920)).toBeNull()
  })
  it('sait ce qui est ancien', () => {
    for (const x of ['base1-4', 'ex3-100', 'hgss1-1', 'xy12-11']) expect(isOldPoke(x), x).toBe(true)
    for (const x of ['sm115-68', 'swsh7-215', 'sv08-238', 'me01-1', 'cel25-1', 'exu-1']) expect(isOldPoke(x), x).toBe(false)
  })
})
