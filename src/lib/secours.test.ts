// @ts-expect-error node:fs sans ses types : le test tourne dans Node
import { readFileSync } from 'node:fs'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { fillSecours, readSecours, type Secours } from './secours'
import { copyValue, counted, livePrice, wishHits, type State } from './store'
import { magicPrice } from './games'
import { sameRarity, tpFor } from './ygo'
import type { Card, Price } from './types'

const DATA = JSON.parse(readFileSync('public/data/prix-secours.json', 'utf8')) as Record<string, Secours>
const card = (key: string): Card => ({ key, game: 'magic', id: key, setId: 's', number: '1', name: key, image: '' })
afterEach(() => vi.unstubAllGlobals())

describe('cartes que personne ne vend aujourd’hui', () => {
  it('la liste ne contient que de vrais chiffres, jamais zéro', () => {
    const all = Object.entries(DATA)
    expect(all.length).toBeGreaterThan(500)
    for (const [k, x] of all) {
      expect(x[1], k).toBeGreaterThan(0)
      if (x[0] === 'l') expect(x, k).toHaveLength(4)
      else if (x[0] === 'v' || x[0] === 'a') expect(x[2], k).toMatch(/^202\d-\d\d-\d\d$/)
      else expect(['EUR', 'USD'], k).toContain(x[2])
      if (x[0] === 'a') expect(x[1], k).toBeLessThan(20000)
    }
  })
  it('dit toujours ce que c’est : vente, annonce ou minimum', () => {
    expect(readSecours(['v', 5, '2025-03-01'])).toMatchObject({ value: 5, est: 'sale', updated: '2025-03-01' })
    expect(readSecours(['a', 5, '2025-03-01']).est).toBe('ask')
    expect(readSecours(['b', 5, 'EUR'])).toMatchObject({ currency: 'EUR', est: 'min' })
    expect(readSecours(['s', 5, 'USD']).est).toBe('like')
    expect(readSecours(['m', 5, 'EUR']).est).toBe('part')
  })
  it('un prix du jour passe toujours avant', async () => {
    vi.stubGlobal('fetch', async () => new Response(JSON.stringify({ a: ['v', 9, '2025-01-01'], b: ['v', 7, '2025-01-01'] })))
    const live: Price = { value: 2, currency: 'EUR', source: 'Cardmarket' }
    const prices: Record<string, Price> = { a: live, b: { value: null, currency: 'EUR', source: 'x' } }
    await fillSecours([card('a'), card('b'), card('c')], prices)
    expect(prices.a).toBe(live)
    expect(prices.b.value).toBe(7)
    expect(prices.c).toBeUndefined()
  })
  it('une annonce ne gonfle pas un total, un minimum ne déclenche pas une cible', () => {
    const ask = readSecours(['a', 9999, '2025-01-01']), min = readSecours(['b', 1, 'EUR'])
    expect(counted(ask)).toBeNull()
    expect(copyValue(ask, { v: 'normal' })).toBeNull()
    expect(counted(min)).toBe(1)
    expect(livePrice(min)).toBeNull()
    expect(wishHits({ wish: { a: { card: card('a'), target: 5, price: min } } } as unknown as State)).toEqual([])
  })
})

describe('prix retrouvés', () => {
  const p = (value: number): Price => ({ value, currency: 'USD', source: 'TCGplayer' })
  it('Magic : européen, sinon américain, même pour une gravée', () => {
    expect(magicPrice({ eur: '3', usd: '9' })).toMatchObject({ value: 3, currency: 'EUR' })
    expect(magicPrice({ eur: null, eur_foil: null, usd: null, usd_foil: null, usd_etched: '4' })).toMatchObject({ value: 4, currency: 'USD' })
  })
  it('Yu-Gi-Oh! : même rareté écrite autrement, anciens numéros, rareté bizarre', () => {
    expect(sameRarity("Collector’s Rare", "Prismatic Collector's Rare")).toBe(true)
    expect(sameRarity('Common', 'Rare')).toBe(false)
    expect(tpFor([{ num: 'LOB-EN093', r: 'Common', price: p(1) }], 'LOB-093', 'Common')?.value).toBe(1)
    const two = [{ num: 'A-EN001', r: 'Common', price: p(3) }, { num: 'A-EN001', r: 'Ultra Rare', price: p(2) }]
    expect(tpFor(two, 'A-EN001', '3')?.value).toBe(2)
    expect(tpFor(two, 'A-EN001', 'Secret Rare')).toBeNull()
  })
  it('le relevé du matin suit l’appli', async () => {
    const { ygoRow } = (await import(/* @vite-ignore */ new URL('../../api/alerts.ts', import.meta.url).pathname)) as { ygoRow: (r: { id: number; num: string; r?: string }[], n: string, x: string) => { id: number } | null }
    expect(ygoRow([{ id: 1, num: 'A-EN001', r: 'Common' }, { id: 2, num: 'A-EN001', r: "Prismatic Collector's Rare" }], 'A-EN001', "Collector's Rare")?.id).toBe(2)
  })
})

describe('Magic : fiche européenne qui n’est pas la bonne', () => {
  it('vingt fois le prix américain : on prend l’américain', async () => {
    const { magicPrice } = await import('./games')
    const p = (x: Record<string, string>) => magicPrice({ eur: null, eur_foil: null, usd: null, usd_foil: null, usd_etched: null, ...x })
    expect(p({ eur_foil: '216', usd_foil: '2.1' })).toMatchObject({ value: 2.1, currency: 'USD' })
    expect(p({ eur: '49', usd: '180' })).toMatchObject({ value: 49, currency: 'EUR' })
    expect(p({ eur: '30', usd_foil: '1' })).toMatchObject({ value: 30, currency: 'EUR' })
    // Smaug n° 249, Will Riker n° 519 : le chiffre européen est une erreur
    expect(p({ eur_foil: '300', usd_foil: '24500' })).toMatchObject({ value: 24500, currency: 'USD' })
    expect(p({ eur_foil: '0.02', usd_foil: '27.29' })).toMatchObject({ value: 27.29, currency: 'USD' })
    // Entre 4 et 20 fois : le prix européen reste, avec « Prix peu sûr »
    expect(p({ eur: '477', usd: '2800' })).toMatchObject({ value: 477, currency: 'EUR', unsure: true })
    expect(p({ eur: '49', usd: '180' }).unsure).toBeUndefined()
    expect(p({ eur: '0.02', usd: '1' })).toMatchObject({ value: 0.02, currency: 'EUR' })
  })
})
