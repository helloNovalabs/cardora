import { expect, it } from 'vitest'
import { loadSet } from './games'
import { ELSEWHERE, PANINI } from './sportPrice'
import { SPORT_SETS, sportSet } from './sport'
import { counted } from './store'

const at = async (game: 'foot' | 'nfl', set: string, type: string) => { const d = await loadSet(game, set); return d.prices[d.cards.find(c => c.rarity === type)!.key]?.value }
it('chaque ligne de prix sert à au moins une carte d’une vraie collection', async () => {
  for (const [id, rows] of Object.entries({ ...PANINI, ...ELSEWHERE })) {
    const game = Object.keys(SPORT_SETS).find(g => SPORT_SETS[g].some(s => s.id === id))
    expect(game, id).toBeTruthy()
    const { cards } = await sportSet(game as 'foot', id)
    for (const [, re] of rows) expect(cards.some(c => re.test(c.rarity === 'Normale' || c.rarity === 'Base' ? '' : c.rarity ?? '')), id + re).toBe(true)
  }
})
it('le prix suit le type de la carte, et une édition limitée n’en a pas', async () => {
  expect(await at('foot', 'axl-l1-2627', 'Normale')).toBe(0.5)
  expect(await at('foot', 'axl-l1-2627', 'Crack')).toBe(2.5)
  expect(await at('foot', 'axl-wc26', 'RARE / Golden Baller')).toBe(10)
  expect(await at('foot', 'axl-l1-2627', 'Édition Limitée')).toBeUndefined()
  expect(await at('foot', 'axl-l1-2627', 'Autographe Authentique Premium')).toBeUndefined()
})
it('un prix de boutique ne compte pas dans la valeur de la collection', () => {
  expect(counted({ value: 0.4, currency: 'EUR', source: 'x', est: 'shop' })).toBeNull()
})
it('les autres boutiques Panini : le logo d’un club, le « c » cyrillique, et pas les cartes promo', async () => {
  const it = await loadSet('foot', 'ls-panini-calciatori-2025-2026-adrenalyn-xl'), v = (d: typeof it, n: string) => d.prices[d.cards.find(c => c.number === n)!.key]?.value
  expect([v(it, '1'), v(it, '2')]).toEqual([1, 0.5])
  const es = await loadSet('foot', 'ls-panini-liga-2024-2025-adrenalyn-xl')
  expect(es.prices[es.cards.find(c => /Capit/.test(c.rarity ?? ''))!.key]?.value).toBe(1)
  expect(v(await loadSet('foot', 'ls-panini-liga-2025-2026-adrenalyn-xl'), 'PPC')).toBeUndefined()
})
