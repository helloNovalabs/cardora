import { expect, test } from 'vitest'
import { lorcanaGroups, magicGroups, pokeGroups, sortSealed, ygoGroups } from './setSealed'
import type { TcgSealed } from './tcg'
const g = (id: string, name: string, code = '') => ({ id, name, code, total: 0 })

test('Pokémon : la même extension, jamais sa galerie ni une autre', () => {
  const l = [g('3040', 'SWSH10: Astral Radiance'), g('3068', 'SWSH10: Astral Radiance Trainer Gallery'), g('1842', 'XY - Evolutions'), g('23821', 'SV: Prismatic Evolutions'), g('1404', 'EX Deoxys'), g('3064', 'Pokemon GO')]
  expect(pokeGroups('swsh10', 'Astral Radiance', l)).toEqual(['3040'])
  expect(pokeGroups('xy12', 'Evolutions', l)).toEqual(['1842'])
  expect(pokeGroups('ex8', 'Deoxys', l)).toEqual(['1404'])
  expect(pokeGroups('swsh10.5', 'Pokémon GO', l)).toEqual(['3064'])
  expect(pokeGroups('sv03.5', '151', l)).toEqual(['23237'])
  expect(pokeGroups('zz', undefined, l)).toEqual([])
})
test('Magic : l’extension et ses decks Commander', () => {
  const s = (code: string, set_type: string, tcgplayer_id?: number, parent_set_code?: string, digital = false) => ({ code, set_type, tcgplayer_id, parent_set_code, digital })
  expect(magicGroups('dsk', [s('dsk', 'expansion', 1), s('dsc', 'commander', 2, 'dsk'), s('pdsk', 'promo', 3, 'dsk'), s('ydsk', 'alchemy', undefined, 'dsk', true)])).toEqual(['1', '2'])
})
test('Yu-Gi-Oh! : le nom, puis la table, jamais un groupe fourre-tout', () => {
  const l = [g('9', 'Legend of Blue Eyes White Dragon'), g('5', 'Circuit Break')]
  const a = { 'Circuit Break Special Edition': [5], a: [7], b: [7], c: [7], d: [7] }
  expect(ygoGroups('The Legend of Blue Eyes White Dragon', l, a)).toEqual(['9'])
  expect(ygoGroups('Circuit Break Special Edition', l, a)).toEqual(['5'])
  expect(ygoGroups('a', l, a)).toEqual([])
})
test('Lorcana : le chapitre, pas les promos', () => {
  const l = [g('1', 'Archazia\'s Island', '7'), g('2', 'D23 Promos', 'D23')]
  expect(lorcanaGroups(g('7', 'Archazia’s Island'), l)).toEqual(['1'])
  expect(lorcanaGroups(g('D23', 'D23 Collection'), l)).toEqual([])
})
test('les coffrets d’abord, les cartons entiers à la fin', () => {
  const x = (id: number, name: string, v: number) => ({ id, name, image: 'x', price: { value: v, currency: 'EUR', source: '' }, src: '' }) as TcgSealed
  expect(sortSealed([x(1, '151 Elite Trainer Box Case', 900), x(2, '151 Booster Pack', 9), x(3, '151 Mini Tin [A]', 20), x(4, '151 Ultra-Premium Collection', 300)]).map(i => i.id)).toEqual([4, 3, 2, 1])
})
