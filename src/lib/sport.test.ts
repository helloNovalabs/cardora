import { describe, expect, it } from 'vitest'
// @ts-expect-error node n'a pas ses types dans l'appli
import { existsSync, readFileSync } from 'node:fs'
import { SPORT_ALBUMS } from '../data/sportAlbums'
import { GAMES } from './games'
import { SPORT_SETS, isSport, sportPhoto, sportSet } from './sport'

describe('les sports', () => {
  it('chaque sport a sa tuile, son visuel, son logo et au moins une collection', () => {
    const tiles = GAMES.filter(g => g.shelf === 'sport').map(g => g.id)
    expect(tiles.sort()).toEqual(Object.keys(SPORT_SETS).sort())
    for (const g of tiles) {
      expect(isSport(g)).toBe(true)
      expect(SPORT_SETS[g].length).toBeGreaterThan(0)
      expect(existsSync(`public/arts/${g}.webp`), g).toBe(true)
      expect(existsSync(`public/logos/${g}.webp`), g).toBe(true)
    }
  })
  it('chaque collection a son fichier, des numéros uniques et le bon compte de photos', () => {
    for (const a of SPORT_ALBUMS) {
      const rows = JSON.parse(readFileSync(`src/data/albums/${a.id}.json`, 'utf8')) as string[][]
      expect(rows.length, a.name).toBe(a.total)
      expect(new Set(rows.map(r => r[0].replace(/\s+/g, '-'))).size, a.name).toBe(a.total)
      expect(rows.filter(r => r[4] !== '-').length, a.name).toBe(a.photos)
    }
  })
  it('une carte prend sa vraie photo, ou aucune quand le site ne l’a pas', async () => {
    const { cards } = await sportSet('basket', 'ls-topps-chrome-basketball-2025-2026')
    expect(sportPhoto(cards.find(c => c.name === 'Victor Wembanyama')!)).toBe('https://www.laststicker.com/i/cards/11778/221.jpg')
    const nfl = await sportSet('nfl', 'ls-panini-prizm-nfl-2025')
    expect(sportPhoto(nfl.cards[0])).toBe('')
  })
  it('un identifiant ne sert qu’à une collection', () => {
    const ids = Object.values(SPORT_SETS).flat().map(s => s.id)
    expect(new Set(ids).size).toBe(ids.length)
  })
})

it('chaque jeu de cartes a son illustration, en petit et en grand', () => {
  for (const g of GAMES) if (g.art) for (const d of ['', 'grand/']) expect(existsSync(`public/arts/${d}${g.id}.webp`), d + g.id).toBe(true)
})
