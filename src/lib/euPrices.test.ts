import { describe, expect, it } from 'vitest'
import { cmIds, cmTable } from '../../api/_cm'
import { euPrice } from './euPrices'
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
    for (const g of ['onepiece', 'lorcana', 'riftbound']) {
      const l = cmIds(g)
      expect(l.length).toBeGreaterThan(1000)
      expect(l.every(([a, b]) => a > 1000 && b > 1000)).toBe(true)
      expect(new Set(l.map(x => x[0])).size).toBe(l.length)
    }
    const [tcg, cm] = cmIds('onepiece')[0]
    expect(cmTable('onepiece', { priceGuides: [{ idProduct: cm, avg: 2, avg30: null, trend: 0, avg7: 3, low: 1, avg1: 2, 'avg-foil': null }] })).toEqual({ [tcg]: [2, 0, 0, 3, 1, 2] })
  })
})
