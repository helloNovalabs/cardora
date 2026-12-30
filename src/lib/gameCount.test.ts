import { expect, it } from 'vitest'
import html from '../../index.html?raw'
import { GAME_COUNT } from './gameCount'
import { gameInFr, PICK_GAMES } from './games'

it('le nombre de jeux annoncé est le vrai, dans les trois langues', () => {
  expect(GAME_COUNT.fr).toBe(PICK_GAMES.filter(gameInFr).length)
  expect(GAME_COUNT.en).toBe(PICK_GAMES.length)
  expect(GAME_COUNT.es).toBe(PICK_GAMES.length)
})
it('index.html annonce le même nombre', () => {
  const said = [...html.matchAll(/(\d+) (?:autres )?jeux/g)].map(m => Number(m[1]))
  expect(said.length).toBeGreaterThan(0)
  expect(new Set(said)).toEqual(new Set([GAME_COUNT.fr]))
})
