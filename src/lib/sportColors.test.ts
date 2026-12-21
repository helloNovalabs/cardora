import { expect, it } from 'vitest'
import { sportColors, sportCover, SPORT_SETS } from './sport'
import type { Card } from './types'

const c = (game: string, team: string): Card => ({ key: game + ':x', game, id: 'x', setId: 's', number: '1', name: 'X', image: '', extra: { team } })
it('les vraies couleurs de l’équipe, sinon un gris neutre', () => {
  expect(sportColors(c('nfl', 'Cincinnati Bengals'))[0]).toBe('#FB4F14')
  expect(sportColors(c('hockey', 'Florida Panthers'))[0]).toBe('#C8102E')
  expect(sportColors(c('nfl', 'Carolina Panthers'))[0]).toBe('#0085CA')
  expect(sportColors(c('baseball', 'Chicago White Sox'))[0]).toBe('#27251F')
  expect(sportColors(c('foot', 'Paris Saint-Germain'))[0]).toBe('#004170')
  expect(sportColors(c('rugby', 'Équipe inconnue'))[0]).toBe('#6B7280')
})
it('chaque collection de sport a sa photo pour les cartes qui n’en ont pas', () => {
  for (const [game, l] of Object.entries(SPORT_SETS)) for (const s of l) expect(sportCover({ ...c(game, ''), setId: s.id }), s.id).toMatch(/^https:\/\/www\.laststicker\.com\/i\/album\/\d+\.jpg$/)
})
