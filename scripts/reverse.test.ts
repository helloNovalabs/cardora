import { existsSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { foilStyle, jpBase, jpFoil, jpTwins, jpVersion, zhInfos } from '../src/lib/mirror'
import type { Card } from '../src/lib/types'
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

describe('Mirror japonaises et chinoises', () => {
  const c = (id: string, name: string, number: string, v?: string) => ({ key: 'pokemonjp:' + id, game: 'pokemonjp', id, setId: '23599', number, name, image: 'x', ...(v ? { extra: { v } } : {}) }) as Card
  it('lit la version dans le nom', () => {
    expect(['Oddish (Mirror Holofoil)', 'Pikachu - 025/165 (Master Ball Pattern)', 'Pinsir (Energy Symbol Pattern)', 'Wurmple (Love Ball Pattern)', 'Spidops (Team Rocket Pattern)', 'Unown (A)', 'Eevee'].map(jpVersion))
      .toEqual(['reverse', 'reverse-masterball', 'reverse-energie', 'reverse-love-ball', 'reverse-team-rocket', 'normal', 'normal'])
    expect(jpBase('Pikachu - 025/165 (Poke Ball Pattern)')).toBe('Pikachu - 025/165')
  })
  it('donne à chaque extension sa feuille, et une image qui existe', () => {
    const all = [['23708', 'A (Mirror Holofoil)', 'Water', 'verre'], ['23643', 'A (Mirror Holofoil)', 'Water', 'arcs'], ['23638', 'A (MIrror Holofoil)', 'Water', 'carres'], ['23644', 'A (Mirror Holofoil)', '', 'confettis'], ['23645', 'A (Mirror Holofoil)', '', 'bulles'], ['23601', 'A (Mirror Holofoil)', '', 'mosaique'], ['23887', 'A (Mirror Holofoil)', '', 'etoiles'], ['23599', 'A (Poke Ball Pattern)', '', 'pokeballs'], ['23599', 'A (Master Ball Pattern)', '', 'masterballs'], ['23909', 'A (Mirror Foil)', '', 'terastal'], ['23909', 'A (Master Ball Pattern)', '', 'terastal-master'],
      ...['Grass', 'Fire', 'Water', 'Lightning', 'Psychic', 'Fighting', 'Darkness', 'Metal', 'Fairy', 'Dragon', 'Colorless'].map(t => ['24499', 'A (Energy Symbol Pattern)', t, 'symbole']), ...['Poke', 'Love', 'Friend', 'Quick', 'Dusk'].map(b => ['24499', `A (${b} Ball Pattern)`, 'Grass', 'symbole']), ['24499', 'A (Team Rocket Pattern)', 'Grass', 'symbole-team-rocket']]
    for (const [g, n, t, look] of all) { const f = jpFoil(g, n, t)!; expect(f, n).toContain(look); const i = foilStyle(f).img!; expect(existsSync('public' + i), i).toBe(true) }
    expect(foilStyle(jpFoil('24021', 'A (Mirror Holo)', 'Trainer')!).img).toBeUndefined(); expect(jpFoil('23599', 'Pikachu')).toBeUndefined(); expect(jpFoil('1', 'A (Mirror Holofoil)')).toBeUndefined()
  })
  it('regroupe les versions d’une carte, la Normale d’abord', () => {
    const l = [c('3', 'Pikachu - 025/165 (Master Ball Pattern)', '025/165'), c('2', 'Pikachu - 025/165 (Poke Ball Pattern)', '025/165'), c('1', 'Pikachu', '025/165'), c('4', 'Pikachu', '173/165')]
    expect(jpTwins(l[0], l).map(x => x.id)).toEqual(['1', '2', '3'])
  })
  it('donne aux cartes chinoises les versions et le prix de la carte japonaise', () => {
    const zh = { key: 'pokemonzh:SV2a-025', game: 'pokemonzh', id: 'SV2a-025', setId: 'SV2a', number: '025', name: '皮卡丘', image: '' } as Card
    const jp = [c('1', 'Pikachu', '025/165'), c('2', 'Pikachu (Poke Ball Pattern)', '025/165', 'pokeballs voile sv p')], prices = { 'pokemonjp:2': { value: 9, currency: 'USD' as const, source: 'TCGplayer' } }
    expect(zhInfos('SV2a', [zh], jp, prices)['pokemonzh:SV2a-025']).toMatchObject({ versions: ['normal', 'reverse-pokeball'], prices: { 'reverse-pokeball': { value: 9, est: 'jp' } } })
    const fest = { ...zh, image: 'https://assets.tcgdex.net/zh-tw/x/low.webp' }, r = zhInfos('SV8a', [fest], [c('1', 'Pikachu', '025/187'), c('2', 'Pikachu (Mirror Foil)', '025/187', 'terastal voile sv p')], {})
    expect(r[fest.key].pics!.reverse).toContain('tcgdex'); expect(fest.image).toBe('x')
    expect(zhInfos('SI', [zh], jp, prices)).toEqual({})
  })
})
