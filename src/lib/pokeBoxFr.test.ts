import { expect, test } from 'vitest'
import { pokeAfter, pokeBefore } from './pokeBoxFr'
test('les coffrets Pokémon parlent français', () => {
  expect(pokeBefore('Pokemon - Poke Ball Tin - Great Ball')).toBe('Super Ball BallTin')
  expect(pokeBefore('Azure Legends Tin [Kyogre ex]')).toContain('Légendes Azur')
  expect(pokeAfter('Cynthia\'s Carchacrok-ex')).toBe('Carchacrok-ex de Cynthia')
  expect(pokeAfter('(Artikodin Pin)')).toBe('(Artikodin)')
})
