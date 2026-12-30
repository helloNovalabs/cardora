import { describe, expect, it } from 'vitest'
import { noSale, pokePrice, realLow } from './priceAvg'
import { USD_TO_EUR } from './rate'
import { cheapestTwin } from './tcg'
import type { Card, Price } from './types'

const card = (id: string, number: string, name: string) => ({ key: 'weiss:' + id, game: 'weiss', id, setId: '1', setName: 'x', number, name, image: '' }) as Card
describe('cartes sans aucune annonce aujourd’hui', () => {
  it('la dernière annonce vue, dite comme une annonce', () => expect(noSale(null, [12, '2026-11-05', 1])).toEqual({ value: 12, updated: '2026-11-05', source: 'Dernière annonce vue', est: 'ask' }))
  it('une annonce du jour passe avant', () => expect(noSale(8, [12, '2026-11-05', 1])).toMatchObject({ value: 8, source: 'Annonce la moins chère' }))
  it('une vraie vente reste une vente', () => expect(noSale(null, [12, '2026-11-05'])).toMatchObject({ value: 12, est: 'sale' }))
  it('sinon la version la moins chère de la même carte, jamais une autre carte du même nom', () => {
    const l = [card('1', 'BD/W73-E026 R', 'Voice, LAYER'), card('2', 'BD/W73-E026SPMb', 'Voice, LAYER (SPM) (B)'), card('3', 'BD/W73-E027 R', 'Voice, LAYER')]
    const p: Record<string, Price> = { 'weiss:1': { value: 2, currency: 'USD', source: 'TCGplayer' } }
    cheapestTwin(l, p)
    expect(p['weiss:2']).toMatchObject({ value: 2, est: 'min' }); expect(p['weiss:3']).toBeUndefined()
  })
})

describe('cartes japonaises : quand croire l’Europe', () => {
  const f = (v: number, low: number) => ({ avg: v, avg30: v, trend: v, avg7: v, low })
  it('bien plus chère en Europe, annonces comprises : le prix européen', () => expect(pokePrice('jp', f(100, 60), 19)).toMatchObject({ v: 100, us: false }))
  it('bien plus chère, mais des annonces européennes au prix américain : le prix américain', () => expect(pokePrice('jp', f(100, 15), 19)).toMatchObject({ v: 19, us: true }))
  it('100 fois plus chère, alors qu’on la trouve au prix américain : une autre version', async () => {
    expect(pokePrice('jp', f(740, 400), 7, false, 4.6)).toMatchObject({ v: 7, us: true })
    // Annonce américaine bien plus haute : c'est le prix américain qui est vieux
    expect(pokePrice('jp', f(110, 110), 4.6, false, 255)).toMatchObject({ v: 110, us: false })
    const api = (await import(/* @vite-ignore */ new URL('../../api/alerts.ts', import.meta.url).pathname)) as { pokeEur: (id: string, f: object, tp: object) => { us: boolean } }
    expect(api.pokeEur('jp', f(740, 400), { marketPrice: 7 / USD_TO_EUR, lowPrice: 4.6 / USD_TO_EUR }).us).toBe(true)
  })
  it('les autres jeux gardent leur règle', () => expect(pokePrice('eu', f(100, 60), 19)).toMatchObject({ us: true }))
  it('même choix dans le relevé du matin', async () => {
    const api = (await import(/* @vite-ignore */ new URL('../../api/alerts.ts', import.meta.url).pathname)) as { pokeEur: (id: string, f: object, tp: object) => { v: number; us: boolean } }
    for (const low of [60, 15]) expect(api.pokeEur('jp', f(100, low), { marketPrice: 19 / USD_TO_EUR }).us).toBe(pokePrice('jp', f(100, low), 19)!.us)
  })
})

describe('une annonce délirante ne remplace pas les ventes', () => {
  const vmax = { avg: 19000, avg30: 45.37, trend: 37.41, avg7: 41.42, low: 30000, avg1: 39.95 }
  it('vendue 41 € cette semaine, une seule annonce à 30 000 €', () => expect(pokePrice('jp', vmax, null)!.v).toBeCloseTo(37.41))
  it('la tendance a rejoint l’annonce : la carte est vraiment montée', () => expect(pokePrice('eu', { avg: null, avg30: 1000, trend: 5928, avg7: 1000, low: 5000, avg1: 6000 }, null)!.v).toBeGreaterThan(5000))
  it('avec un prix américain proche des annonces : c’est lui qu’on croit', () => expect(pokePrice('eu', { avg: 5, avg30: 5, trend: 5, avg7: 5, low: 24, avg1: 5 }, 21.45)).toMatchObject({ v: 21.45, us: true }))
  it('une seule vente ne suffit pas à écarter l’annonce', () => {
    const f = { avg: 0.87, avg30: 0.87, trend: 0.87, avg7: 0.87, low: 19.99, avg1: 0.05 }
    expect(realLow(f)).toBe(f)
  })
  it('un seul chiffre à 40 000 € sans aucune vente : pas de prix', () => expect(pokePrice('jp', { avg: 40000 }, null)).toBeNull())
  it('même calcul dans le relevé du matin', async () => {
    const api = (await import(/* @vite-ignore */ new URL('../../api/alerts.ts', import.meta.url).pathname)) as { pokeEur: (id: string, f: object, tp?: object) => { v: number } | null }
    expect(api.pokeEur('jp', vmax)!.v).toBeCloseTo(37.41)
    expect(api.pokeEur('jp', { avg: 40000, avg30: null, trend: null, avg7: null, low: null })).toBeNull()
  })
})
