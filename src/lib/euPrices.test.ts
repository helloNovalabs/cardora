import { describe, expect, it } from 'vitest'
import { cmIds, cmTable, FLAT as FLAT_API } from '../../api/_cm'
import { euPrice, FLAT, shinyOnly } from './euPrices'
import { tpFor } from './ygo'
import type { Price } from './types'

const us = (value: number, foil?: number): Price => ({ value, currency: 'USD', source: 'TCGplayer', ...(foil ? { by: { foil } } : {}) })

type EuP = (row: number[] | undefined, usd: number, foil: boolean) => { v: number; cur: string }

describe('prix européens', () => {
  it('prend le prix Cardmarket quand la carte est reliée, sinon le prix américain', () => {
    const p = euPrice([20, 22, 21, 23, 15, 19], us(40))!
    expect([p.value, p.currency, p.source, p.avg7, p.avg30, p.low]).toEqual([21.5, 'EUR', 'Cardmarket', 23, 22, 15])
    expect(euPrice(undefined, us(40))).toEqual(us(40))
    expect(euPrice([0, 0, 0, 0, 5, 0], us(40))).toEqual(us(40))
  })
  it('une carte qui n’existe qu’en brillante prend les chiffres de la brillante', () => {
    // Spooky Sight (Lorcana, Enchantée) : les chiffres « normaux » viennent d'annonces mal rangées
    const p = euPrice([0, 95, 95, 95, 183, 0, 400, 427, 355.95, 410, 183, 390], us(733.88), true)!
    expect(p.value).toBe(405)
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
