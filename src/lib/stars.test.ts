import { expect, it, vi } from 'vitest'
import { gameInFr, gameMeta } from './games'
import { setAppLang } from './i18n'
import { stars } from './stars'

it('en français, les cartes de l’accueil viennent de jeux proposés en français', async () => {
  vi.stubGlobal('document', { documentElement: {} })
  await setAppLang('fr')
  expect(stars().filter(s => !gameInFr(gameMeta(s.game as never)!))).toEqual([])
  expect(stars().map(s => s.name)).toContain('Dark Vador')
  await setAppLang('en')
  expect(stars().map(s => s.name)).toContain('Son Goku')
  await setAppLang('fr')
})
