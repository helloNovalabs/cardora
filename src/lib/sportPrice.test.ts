import { expect, it } from 'vitest'
import { loadSet } from './games'
import { CHECKED, ELSEWHERE, PANINI, sportPrice, UK } from './sportPrice'
import { SPORT_SETS, sportSet } from './sport'
import { counted } from './store'

const at = async (game: 'foot' | 'nfl', set: string, type: string) => { const d = await loadSet(game, set); return d.prices[d.cards.find(c => c.rarity === type)!.key]?.value }
it('chaque ligne de prix sert à au moins une carte d’une vraie collection', async () => {
  for (const [id, rows] of Object.entries({ ...PANINI, ...ELSEWHERE, ...CHECKED, ...UK })) {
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
it('les albums du 27/12/2026 : seulement les numéros que Panini vend à l’unité', async () => {
  const of = async (id: string) => { const g = Object.keys(SPORT_SETS).find(x => SPORT_SETS[x].some(y => y.id === id))!; return (await sportSet(g as 'foot', id)).cards }
  const count = async (id: string) => (await of(id)).filter(c => sportPrice(c)).length
  // Le nombre de numéros de chaque page Panini
  for (const [id, n] of [['liga-2526', 626], ['ls-panini-jannik-sinner', 217], ['ls-panini-italia-in-pista-milano-cortina-2026', 232], ['ls-panini-calciatrici-2025-2026', 351], ['ls-panini-3-liga-2026-2027', 423], ['ls-panini-england-lionesses-2025', 160], ['ls-panini-barclays-womens-super-league-2025-axl', 360], ['ls-panini-fff-bleu-collectif-2025', 243], ['ls-panini-efl-2025-2026', 788]] as const) expect(await count(id), id).toBe(n)
  const uk = sportPrice((await of('ls-panini-efl-2025-2026'))[0])
  expect(uk).toMatchObject({ value: 0.43, currency: 'EUR', est: 'shop', updated: '2026-12-27' })
  // Les anciens albums ne changent pas : C1 de la Liga F reste sans prix
  expect(sportPrice((await of('ls-panini-liga-f-2025-2026')).find(c => c.number === 'C1')!)).toBeNull()
})
it('LaLiga 2026-2027 : seuls les autocollants numérotés ont le prix de la boutique', async () => {
  const { cards } = await sportSet('foot', 'ls-este-liga-2026-2027')
  const p = (n: string) => { const c = cards.find(x => x.number === n); if (!c) throw new Error(n); return sportPrice(c)?.value ?? null }
  expect([p('1'), p('653')]).toEqual([.4, .4])
  expect([p('631k'), p('EX-LY-o'), p('E1'), p('CC1'), p('UF40')]).toEqual([null, null, null, null, null])
})
