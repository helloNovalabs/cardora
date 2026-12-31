import { existsSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { foilOf, lookOf, reverseOf } from '../src/lib/reverse'

const TYPES = ['plante', 'feu', 'eau', 'electrique', 'psy', 'combat', 'obscurite', 'metal', 'fee', 'dragon', 'incolore', 'energie', 'ball']
describe('reflet des Reverse', () => {
  it('reconnaît le type dans les six langues', () => {
    expect(['Plante', 'Grass', 'Planta', 'Erba', 'Pflanze'].map(t => foilOf({ types: [t] }))).toEqual(Array(5).fill('plante'))
    expect(['Obscurité', 'Darkness', 'Oscura', 'Oscurità', 'Unlicht', 'Sombrio'].map(t => foilOf({ types: [t] }))).toEqual(Array(6).fill('obscurite'))
    expect(['Combat', 'Dragon', 'Eau', 'Feu', 'Fée', 'Incolore', 'Métal', 'Psy', 'Électrique'].map(t => foilOf({ types: [t] }))).toEqual(['combat', 'dragon', 'eau', 'feu', 'fee', 'incolore', 'metal', 'psy', 'electrique'])
  })
  it('met une Poké Ball sur les Dresseurs, et rien quand le type manque', () => {
    expect(foilOf({ category: 'Dresseur' })).toBe('ball'); expect(foilOf({ category: 'Trainer' })).toBe('ball')
    expect(foilOf({ category: 'Énergie' })).toBe('energie'); expect(foilOf({ category: 'Pokémon' })).toBeUndefined(); expect(foilOf({})).toBeUndefined()
    expect(reverseOf('sv02').img).toBeUndefined()
  })
  it('suit les époques', () => {
    const by = { lc: 'feux', ecard1: 'uni', ex3: 'uni', ex5: 'semis', ex8: 'moulinets', ex9: 'balls', ex10: 'relief', ex13: 'uni', dp3: 'uni', hgss1: 'uni', bw1: 'uni', bw2: 'contours', bw11: 'contours', xy1: 'contours', xy11: 'contours', xy12: 'uni', dc1: 'uni', sm1: 'geant', sm12: 'geant', 'sm3.5': 'geant', swsh1: 'tuiles', 'swsh12.5': 'tuiles', sv01: 'eclats', 'sv08.5': 'eclats', 'sv10.5b': 'eclats', me01: 'uni' }
    for (const [id, look] of Object.entries(by)) expect(lookOf(id), id).toBe(look)
  })
  it('brille dans l’illustration pour les extensions EX de 2004 à 2007, autour pour les autres', () => {
    expect(reverseOf('ex8', 'eau').clip).not.toContain('evenodd'); expect(reverseOf('ex8').logo).toContain('/ex8/logo'); expect(reverseOf('ex5').logo).toBeUndefined()
    expect(reverseOf('ex2', 'eau').clip).toContain('evenodd'); expect(reverseOf('swsh5', 'eau').clip).toContain('evenodd')
  })
  it('a une image pour chaque époque et chaque type', () => {
    for (const s of ['lc', 'ex5', 'ex8', 'ex9', 'ex10', 'bw2', 'sm1', 'swsh1', 'sv01']) for (const t of TYPES) { const i = reverseOf(s, t).img!; expect(existsSync('public' + i), i).toBe(true) }
  })
})
