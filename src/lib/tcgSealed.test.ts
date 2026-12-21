import { describe, expect, it } from 'vitest'
import { isSealed } from './tcg'

describe('le scellé ne se mélange pas aux cartes', () => {
  it('range les boîtes, boosters, decks et kits dans le scellé, même avec une rareté « None »', () => {
    expect(isSealed({ name: 'Chromatic Ascension Booster Box', r: 'None' })).toBe(true)
    expect(isSealed({ name: 'Chromatic Ascension Booster Pack', r: 'Common' })).toBe(true)
    expect(isSealed({ name: 'Opus XIV Prerelease Kit', r: 'None' })).toBe(true)
    expect(isSealed({ name: 'Challenger Series Deck: Cammy & Juri', r: 'None' })).toBe(true)
    expect(isSealed({ name: 'Tekken 8 Prerelease Player Kit', r: 'None' })).toBe(true)
    expect(isSealed({ name: 'Godzilla Card Game', r: 'None' })).toBe(true)
    expect(isSealed({ name: 'Booster Box' })).toBe(true)
  })

  it('garde les vraies cartes, même sans numéro', () => {
    expect(isSealed({ name: 'Monkey.D.Luffy', num: 'OP18-001', r: 'L' })).toBe(false)
    expect(isSealed({ name: 'DON!! Card (Alternate Art) (Gold)', r: 'DON!!' })).toBe(false)
    expect(isSealed({ name: 'Core Token (Rei Ayanami)', r: 'None' })).toBe(false)
    expect(isSealed({ name: 'Hinukamuy (Ignition of X Box Promotion Pack)', r: 'None' })).toBe(false)
    expect(isSealed({ name: 'Booster Pack', num: 'BT32-001', r: 'Common' })).toBe(false)
  })
})
