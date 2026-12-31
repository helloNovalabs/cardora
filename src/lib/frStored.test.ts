import { describe, expect, it } from 'vitest'
import { opSetFr, pokeTcgFr, setMons, storedSealedFr } from './frNames'
import { patternKey, patternPics, withoutDear } from './master'
import { parentSet, rarityOf, subOf } from './subSeries'
import type { Card } from './types'

const c = (name: string, number: string, image: string) => ({ key: name, game: 'pokemon', id: name, setId: '1', setName: '', number, name, image }) as Card

describe('noms français de ce qui est déjà rangé', () => {
  it('One Piece : le nom français officiel, seulement quand on le connaît', () => {
    expect(opSetFr("OP14-EB04: The Azure Sea's Seven")).toBe('Les Sept de la Mer d’Azur')
    expect(opSetFr("OP14-EB04: The Azure Sea's Seven Release Event Cards")).toContain('avant-première')
    expect(opSetFr('OP01: Romance Dawn')).toBeUndefined()
  })
  it('scellé : traduit le nom américain, laisse un nom écrit à la main', () => {
    const sets = new Map([['surging sparks', 'Étincelles Déferlantes']])
    expect(storedSealedFr('Surging Sparks Elite Trainer Box', 'Surging Sparks', sets, 'pokemon')).toMatchObject({ setName: 'Étincelles Déferlantes', name: expect.stringContaining('Étincelles Déferlantes') })
    expect(storedSealedFr('Mon coffret de Noël', 'Étincelles Déferlantes', sets, 'pokemon')).toBeNull()
  })
  it('versions à motif : chacune garde sa propre photo', () => {
    const pics = patternPics([c('Exeggcute', '001/131', 'n.jpg'), c('Exeggcute (Poke Ball Pattern)', '001/131', 'p.jpg'), c('Exeggcute (Master Ball Pattern)', '001/131', 'm.jpg')])
    expect(Object.values(pics)).toEqual(['p.jpg', 'm.jpg'])
    // Sans photo à elle, une version à motif ne prend pas celle de la Normale
    const url = 'https://tcgplayer-cdn.tcgplayer.com/product/', own = { ...c('Snivy (Poke Ball Pattern)', '002/086', url + '22_400w.jpg'), id: '22' }, lent = { ...c('Snivy (Master Ball Pattern)', '002/086', url + '22_400w.jpg'), id: '23' }
    expect(patternPics([own, lent])).toEqual({ '2|reverse-pokeball': url + '22_400w.jpg' })
    expect(pics[patternKey(c('Noeunoeuf', '1', ''), 'reverse-pokeball')]).toBe('p.jpg')
  })
  it('cartes Pokémon venues de TCGplayer : nom français, sans le numéro', () => {
    setMons({ Greninja: 'Amphinobi', Exeggcute: 'Noeunoeuf' })
    expect(pokeTcgFr('Mega Greninja ex - 081')).toBe('Méga-Amphinobi-ex')
    expect(pokeTcgFr('Basic Grass Energy - 009 (30th Celebration)')).toBe('Énergie Plante de base (30ᵉ Anniversaire)')
    expect(pokeTcgFr('Exeggcute - 001/131 (Poke Ball Pattern)')).toBe('Noeunoeuf (Reverse Pokéball)')
  })
  it('Collection Classique : comptée avec son extension, et nommée', () => {
    expect(parentSet('cel25cc')).toBe('cel25')
    expect(parentSet('sv08.5')).toBe('sv08.5')
    expect(subOf('30th-c-005')).toBe('30th-c')
    expect(subOf('30th-005')).toBeUndefined()
    expect(rarityOf('30th-c-001', 'Sans Rareté')).toBe('Collection Classique')
    expect(rarityOf('sv01-001', 'Commune')).toBe('Commune')
  })
  it('« sans les plus chères » : seulement quand quelques cartes font le total', () => {
    expect(withoutDear([2166, 2243, 2672, 162, 500, 506])).toEqual({ n: 3, rest: 1168 })
    expect(withoutDear([1, 2, 3])).toBeNull()
    expect(withoutDear([500])).toBeNull()
  })
})
