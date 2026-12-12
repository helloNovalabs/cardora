import { describe, expect, it } from 'vitest'
import { versionFromText, versionLabel, versionsForGame, versionsOf } from './versions'

describe('versions d’une carte', () => {
  it('lit le détail de TCGdex (Évolutions Prismatiques 001)', () => {
    const d = { variants_detailed: [{ type: 'Normal' }, { type: 'Reverse' }, { type: 'Reverse', foil: 'Pokéball' }, { type: 'Reverse', foil: 'Masterball' }] }
    expect(versionsOf(d)).toEqual(['normal', 'reverse', 'reverse-pokeball', 'reverse-masterball'])
  })
  it('lit l’ancienne forme de TCGdex', () => {
    expect(versionsOf({ variants: { normal: true, reverse: true, holo: false, firstEdition: false } })).toEqual(['normal', 'reverse'])
    expect(versionsOf({ variants: { holo: true, firstEdition: true } })).toEqual(['holo', 'first'])
  })
  it('sans donnée : rien', () => {
    expect(versionsOf({})).toEqual([])
  })
  it('les noms en français', () => {
    expect(versionLabel('reverse-masterball')).toBe('Reverse Masterball')
    expect(versionLabel('reverse-energy')).toBe('Reverse Energy')
    expect(versionLabel('first')).toBe('1re édition')
  })
  it('les versions proposées selon le jeu', () => {
    expect(versionsForGame('magic')).toEqual(['normal', 'foil'])
    expect(versionsForGame('pokemon')).toEqual(['normal', 'reverse', 'holo'])
    expect(versionsForGame('pokemon', ['normal', 'reverse-pokeball'])).toEqual(['normal', 'reverse-pokeball'])
  })
  it('la version écrite dans un fichier importé', () => {
    expect(versionFromText('Reverse Holofoil')).toBe('reverse')
    expect(versionFromText('1st Edition Holofoil')).toBe('first')
    expect(versionFromText('Holofoil')).toBe('holo')
    expect(versionFromText('Normal')).toBe('normal')
    expect(versionFromText('Foil')).toBe('foil')
    expect(versionFromText('Non-Foil')).toBe('normal')
    expect(versionFromText('')).toBeUndefined()
  })
})
