import { describe, expect, it, vi } from 'vitest'
import { cmIds, cmTable, FLAT as FLAT_API, magicIds, pokeIds } from '../../api/_cm'
import wrong from '../../public/data/poke-wrong.json'
import { BOX_GAME, dayOf, euBox, euPrice, FLAT, magicFix, pokeFigs, shinyOnly } from './euPrices'
import { USD_TO_EUR } from './rate'
import { tpFor } from './ygo'
import type { Price } from './types'

const us = (value: number, foil?: number): Price => ({ value, currency: 'USD', source: 'TCGplayer', ...(foil ? { by: { foil } } : {}) })

type EuP = (row: number[] | undefined, usd: number, foil: boolean) => { v: number; cur: string }

describe('prix européens', () => {
  it('prend le prix Cardmarket quand la carte est reliée, sinon le prix américain', () => {
    const p = euPrice([20, 22, 21, 23, 15, 19], us(40))!
    expect([p.value, p.currency, p.source, p.avg7, p.avg30, p.low]).toEqual([21, 'EUR', 'Cardmarket', 23, 22, 15])
    expect(euPrice(undefined, us(40))).toEqual(us(40))
    expect(euPrice([0, 0, 0, 0, 5, 0], us(40))).toEqual(us(40))
  })
  it('une carte qui n’existe qu’en brillante prend les chiffres de la brillante', () => {
    // Spooky Sight (Lorcana, Enchantée) : les chiffres « normaux » viennent d'annonces mal rangées
    const p = euPrice([0, 95, 95, 95, 183, 0, 400, 427, 355.95, 410, 183, 390], us(733.88), true)!
    expect(p.value).toBe(355.95)
    expect(p.by).toBeUndefined()
  })
  it('garde le prix de la brillante à part pour une carte qui a les deux', () => {
    expect(euPrice([1, 1, 1, 1, .5, 1, 4, 4, 4, 4, 2, 4], us(1.2, 5))!.by).toEqual({ foil: 4 })
  })
  it('une fiche Cardmarket beaucoup plus chère que le marché américain n’est pas la même carte', () => {
    expect(euPrice([90, 90, 90, 90, 50, 90], us(10))!.currency).toBe('USD')
  })
  it('le relevé du matin donne le même prix que l’appli', async () => {
    const file = new URL('../../api/alerts.ts', import.meta.url).pathname
    const { euP } = (await import(/* @vite-ignore */ file)) as { euP: EuP }
    for (const [row, usd, foil] of [[[20, 22, 21, 23, 15, 19], 40, false], [[0, 95, 95, 95, 183, 0, 400, 427, 355.95, 410, 183, 390], 733.88, true], [[90, 90, 90, 90, 50, 90], 10, false], [[3, 3.1, 2.9, 3, 1, 3], 60, false], [[.1, .12, .05, .1, .02, .1], .2, false]] as [number[], number, boolean][]) {
      const a = euPrice(row, us(usd), foil)!, b = euP(row, usd, foil)
      expect([b.v, b.cur]).toEqual([a.value, a.currency])
    }
  })
  it('la table des liens est lisible, sans carte en double', () => {
    for (const g of ['onepiece', 'lorcana', 'riftbound', 'digimon', 'gundam', 'fftcg', 'dbfw', 'dbs', 'swu', 'fab', 'yugioh', 'cyberpunk']) {
      const l = cmIds(g)
      expect(l.length).toBeGreaterThan(g === 'cyberpunk' ? 300 : 1000)
      expect(l.every(([a, b]) => a > 1000 && b > 1000)).toBe(true)
      expect(new Set(l.map(x => x[0])).size).toBe(l.length)
    }
    // Les cartes géantes Pokémon : jamais la fiche de la carte normale (Raichu-GX SM90 : 315514)
    const giants = new Map(cmIds('pokemon').map(([a, b]) => [a, b]))
    expect(giants.size).toBeGreaterThan(280)
    expect(new Set(giants.values()).size).toBe(giants.size)
    expect([...giants.values()]).toContain(363943)
    expect([...giants.values()]).not.toContain(315514)
    const [tcg, cm] = cmIds('onepiece')[0]
    expect(cmTable('onepiece', { priceGuides: [{ idProduct: cm, avg: 2, avg30: null, trend: 0, avg7: 3, low: 1, avg1: 2, 'avg-foil': null }] })).toEqual({ [tcg]: [2, 0, 0, 3, 1, 2] })
  })
  it('les jeux sans colonne « brillante » sont les mêmes dans l’appli et dans le relevé', () => {
    expect([...FLAT].sort()).toEqual([...FLAT_API].sort())
    expect([shinyOnly(63, false), shinyOnly(2, false), shinyOnly(79, false), shinyOnly(79, true), shinyOnly(79)]).toEqual([false, false, true, false, false])
  })
  it('Flesh and Blood : la brillante a sa propre fiche Cardmarket, son prix est gardé à part', () => {
    const [tcg, cm, shiny] = cmIds('fab').find(x => x[2])!
    const row = (id: number, v: number) => ({ idProduct: id, avg: v, avg30: v, trend: v, avg7: v, low: v, avg1: v, 'avg-foil': null })
    const t = cmTable('fab', { priceGuides: [row(cm, 2), row(shiny!, 9)] })[tcg]
    expect(euPrice(t, us(2, 9))).toMatchObject({ value: 2, currency: 'EUR', by: { foil: 9 } })
  })
  it('Yu-Gi-Oh! : le relevé du matin retrouve la même carte que l’appli', async () => {
    const file = new URL('../../api/alerts.ts', import.meta.url).pathname
    const { ygoRow } = (await import(/* @vite-ignore */ file)) as { ygoRow: (rows: { id: number; num: string; r?: string }[], n: string, rarity: string) => { id: number } | null }
    const rows = [{ id: 1, num: 'RA04-EN077', r: 'Super Rare' }, { id: 2, num: 'RA04-EN077', r: 'Ultra Rare' }, { id: 3, num: 'RA04-EN078', r: 'Common' }]
    const tp = rows.map(x => ({ num: x.num, r: x.r, price: us(x.id) }))
    for (const [n, r, id] of [['077', 'Ultra Rare', 2], ['077', 'Secret Rare', null], ['078', 'Rare', 3], ['099', 'Rare', null]] as const) {
      expect(ygoRow(rows, n, r)?.id ?? null).toBe(id)
      expect(tpFor(tp, `RA04-EN${n}`, r)?.value ?? null).toBe(id)
    }
  })
})

describe('produits fermés', () => {
  const rows: Record<string, number[]> = { _d: [20261223], 1: [6.7, 0, 6.9, 0, 4.5, 0], 2: [8.68, 0, 18.8, 0, 7, 0], 3: [0, 0, 0, 0, 5, 0] }
  it('prix européen avec sa date, le prix américain départage deux chiffres qui se contredisent', () => {
    expect(euBox(rows, 1, us(9))).toMatchObject({ value: 6.9, currency: 'EUR', updated: '2026-12-23' })
    expect(euBox(rows, 2, us(11.43))).toMatchObject({ value: Math.round(11.43 * USD_TO_EUR * 100) / 100, shaky: true })
    expect([euBox(rows, 3, us(9)), euBox(rows, 9, us(9)), euBox(null, 1, us(9))]).toEqual([us(9), us(9), us(9)])
    expect(dayOf({})).toBeUndefined()
  })
  it('même prix dans le relevé du matin', async () => {
    const file = new URL('../../api/alerts.ts', import.meta.url).pathname
    const { boxP, BOX_GAME: server } = await import(/* @vite-ignore */ file)
    expect(server).toEqual(BOX_GAME)
    for (const id of [1, 2, 3]) { const a = euBox(rows, id, us(11.43))!, b = boxP(rows[id], 11.43); expect(b.cur).toBe(a.currency); expect(b.v).toBeCloseTo(a.value!, 1) }
  })
  it('chaque jeu a ses liens, sans produit en double', () => {
    for (const g of Object.values(BOX_GAME)) { const l = cmIds(`scelle-${g}`); expect(l.length, g).toBeGreaterThan(1); expect(new Set(l.map(x => x[0])).size).toBe(l.length) }
    expect(new Map(cmIds('scelle-pokemon').map(([a, b]) => [a, b])).get(565604)).toBe(784945)
  })
})

describe('cartes Pokémon que la source relie à une autre carte', () => {
  const links = new Map(pokeIds())
  it('chacune a sa propre fiche, jamais celle d’une carte géante', () => {
    expect(links.size).toBeGreaterThan(1000)
    expect(new Set(links.values()).size).toBe(links.size)
    const giants = new Set(cmIds('pokemon').map(x => x[1]))
    expect([...links.values()].filter(x => giants.has(x))).toEqual([])
  })
  it('sont toutes signalées : sans leur bon prix, l’appli prend le prix américain', () => {
    const l = new Set(wrong as string[])
    expect([...links.keys()].filter(x => !l.has(x))).toEqual([])
  })
  it('Noctali de Skyridge : la holo et la simple ne sont plus inversées', () => {
    expect([links.get('ecard3-32'), links.get('ecard3-H30')]).toEqual([275290, 275255])
  })
  it('même lecture des chiffres dans l’appli et dans le relevé du matin', async () => {
    const id = links.get('ecard3-32')!
    const row = cmTable('pokefix', { priceGuides: [{ idProduct: id, avg: 90, avg30: 80, trend: 85, avg7: 84, low: 20, avg1: 70, 'avg-holo': 200, 'trend-holo': 210 }] })['ecard3-32']
    expect(row).toEqual([90, 80, 85, 84, 20, 70, 200, 0, 210, 0, 0, 0])
    const file = new URL('../../api/alerts.ts', import.meta.url).pathname
    const { pokeFigs: server } = await import(/* @vite-ignore */ file)
    expect(pokeFigs(row)).toEqual(server(row))
    expect(pokeFigs(row)).toMatchObject({ avg: 90, low: 20, 'avg-holo': 200, 'trend-holo': 210 })
  })
})

describe('cartes Magic que Scryfall laisse sans prix (Art Series)', () => {
  const links = magicIds()
  it('chaque carte a sa propre fiche Cardmarket', () => {
    expect(links.length).toBeGreaterThan(2000)
    expect(links.every(([k, id]) => /^[0-9a-f]{8}$/.test(k) && id > 0)).toBe(true)
    expect(new Set(links.map(x => x[0])).size).toBe(links.length)
    expect(new Set(links.map(x => x[1])).size).toBe(links.length)
  })
  it('prix du jour, sans jamais remplacer un prix de Scryfall ni inventer', async () => {
    const [k, id] = links[0], rows = cmTable('magicfix', { priceGuides: [{ idProduct: id, avg: .2, avg30: .2, trend: .2, avg7: .2, low: .05, avg1: .2, 'avg-foil': null }] })
    vi.stubGlobal('fetch', async () => Response.json({ ...rows, _d: [20261229] }))
    const card = (x: string) => ({ key: `magic:${x}`, id: x }), a = card(`${k}-aaaa`), b = card(`${k}-bbbb`), c = card('zzzzzzzz-cccc')
    const prices: Record<string, Price> = { [b.key]: { value: 7, currency: 'EUR' } as Price }
    await magicFix([a, b, c], prices)
    expect(prices[a.key]).toMatchObject({ value: .2, currency: 'EUR', source: 'Cardmarket', updated: '2026-12-29' })
    expect(prices[b.key].value).toBe(7)
    expect(prices[c.key]).toBeUndefined()
    vi.unstubAllGlobals()
  })
})
