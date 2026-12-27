import { expect, test, vi } from 'vitest'
import { frSets, sealedToFr } from './frNames'
import { pokeAfter, pokeBefore } from './pokeBoxFr'
test('les coffrets Pokémon parlent français', () => {
  expect(pokeBefore('Pokemon - Poke Ball Tin - Great Ball')).toBe('Super Ball BallTin')
  expect(pokeBefore('Azure Legends Tin [Kyogre ex]')).toContain('Légendes Azur')
  expect(pokeAfter('Cynthia\'s Carchacrok-ex')).toBe('Carchacrok-ex de Cynthia')
  expect(pokeAfter('(Artikodin Pin)')).toBe('(Artikodin)')
})
test('le nom de l’extension est traduit, même précédé de « SM - » ou « XY - »', async () => {
  const list = (l: string) => [{ id: 'sm3', name: l === 'fr' ? 'Ombres Ardentes' : 'Burning Shadows' }, { id: 'xy2', name: l === 'fr' ? 'Étincelles' : 'Flashfire' }, { id: 'sv08', name: l === 'fr' ? 'Étincelles Déferlantes' : 'Surging Sparks' }]
  vi.stubGlobal('fetch', async (u: string) => new Response(JSON.stringify(list(u.includes('/fr/') ? 'fr' : 'en'))))
  const sets = await frSets('pokemon')
  const fr = (n: string, s: string) => sealedToFr(n, s, sets, 'pokemon').name
  expect(fr('Burning Shadows Elite Trainer Box', 'SM - Burning Shadows')).toBe('Coffret Dresseur d’élite Ombres Ardentes')
  expect(fr('Flashfire Three Pack Blister', 'XY - Flashfire')).toBe('Blister 3 boosters Étincelles')
  expect(fr('Surging Sparks Build & Battle Box', 'SV08: Surging Sparks')).toBe('Kit d’avant-première Étincelles Déferlantes')
  expect(fr('Surging Sparks Build & Battle Stadium', 'SV08: Surging Sparks')).toBe('Kit d’avant-première Stadium Étincelles Déferlantes')
  expect(fr('Legend of Kalos Tin [Xerneas EX]', 'XY Base Set')).toContain('Légendes de Kalos')
  vi.unstubAllGlobals()
})
