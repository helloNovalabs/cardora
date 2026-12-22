import { describe, expect, it } from 'vitest'
import { opSetFr, storedSealedFr } from './frNames'
import { patternKey, patternPics } from './master'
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
    expect(pics[patternKey(c('Noeunoeuf', '1', ''), 'reverse-pokeball')]).toBe('p.jpg')
  })
})
