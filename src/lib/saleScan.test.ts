import { beforeEach, describe, expect, it } from 'vitest'
import { addCard, cancelSale, getState, isScanned, replaceState, sellCard } from './store'
import type { Card } from './types'

const c: Card = { key: 'pokemon:y', game: 'pokemon', id: 'y', setId: 's', number: '2', name: 'Test', image: '' }
const own = () => getState().owned[c.key]

describe('annuler une vente entière', () => {
  beforeEach(() => replaceState({ owned: {}, followed: [] }))

  it('garde le badge Scannée', () => {
    addCard(c, null, undefined, { scanned: true })
    sellCard(c.key, 1, 5, 0)
    expect(own()).toBeUndefined()
    cancelSale(getState().sales![0].id)
    expect(own().qty).toBe(1)
    expect(isScanned(own())).toBe(true)
  })

  it('garde le badge sur 2 scannées vendues ensemble', () => {
    addCard(c, null, undefined, { scanned: true })
    addCard(c, null, undefined, { scanned: true })
    sellCard(c.key, 2, 5, 0)
    cancelSale(getState().sales![0].id)
    expect(own().scanned).toBe(2)
  })
})

describe('import du fichier exporté', () => {
  it('relit les versions Reverse Pokéball / Masterball', async () => {
    const { versionFromText } = await import('./versions')
    expect(versionFromText('Reverse Pokéball')).toBe('reverse-pokeball')
    expect(versionFromText('Reverse Masterball')).toBe('reverse-masterball')
    expect(versionFromText('Reverse')).toBe('reverse')
  })
})
