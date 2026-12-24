import { describe, expect, it } from 'vitest'
import { goodPrice, isOldPoke, midPrice, pokePrice, saneMarket } from './priceAvg'
import { copyValue, unitValue } from './store'

describe('prix en bon état', () => {
  it('prend le chiffre du milieu : un prix fou isolé ne compte pas', () => {
    expect(midPrice([213.4, 405.11, 47.71, 220.49])).toBe(216.95)
    expect(midPrice([3.26, 3.25, 3.25])).toBe(3.25)
    expect(midPrice([null, 2, undefined, 0, -1])).toBe(2)
    expect(midPrice([])).toBeNull()
  })
  it('écarte un prix TCGplayer impossible', () => {
    expect(saneMarket(105, 650, 1750)).toBe(650)
    expect(saneMarket(299, 240, 334)).toBe(299)
    expect(saneMarket(null, 1, 4)).toBe(4)
    expect(saneMarket()).toBeNull()
  })
  it('carte récente : Cardmarket, même si TCGplayer est plus cher', () => {
    expect(goodPrice('sv03.5-199', [312, 311, 302, 300], 500)).toEqual({ v: 306.5, k: 1 })
  })
  it('carte ancienne tirée vers le bas par les cartes usées : 40 % Europe, 60 % États-Unis', () => {
    const r = goodPrice('base1-4', [375, 334, 353, 472], 920)!
    expect(r.v).toBe(697.6)
    expect(r.k).toBeCloseTo(697.6 / 364)
  })
  it('carte ancienne aux prix proches, ou à quelques centimes : rien ne bouge', () => {
    expect(goodPrice('base1-58', [7.71, 7.53, 6.08, 9.19], 4.26)?.k).toBe(1)
    expect(goodPrice('bw1-1', [0.15, 0.16, 0.12], 0.32)?.k).toBe(1)
    expect(goodPrice('base1-4', [], 920)).toBeNull()
  })
  it('sait ce qui est ancien', () => {
    for (const x of ['base1-4', 'ex3-100', 'hgss1-1', 'xy12-11']) expect(isOldPoke(x), x).toBe(true)
    for (const x of ['sm115-68', 'swsh7-215', 'sv08-238', 'me01-1', 'cel25-1', 'exu-1']) expect(isOldPoke(x), x).toBe(false)
  })
})

describe('pokePrice : deux marchés croisés', () => {
  const f = (avg: number, avg30: number, trend: number, avg7: number, low = 0) => ({ avg, avg30, trend, avg7, low })
  it('carte mal reliée : le prix de l’autre marché', () => expect(pokePrice('ex4-89', f(.5, .6, .5, .6), 1134, true)).toEqual({ v: 1134, k: 1, us: true }))
  it('mal reliée et aucun autre prix : rien plutôt qu’un faux prix', () => expect(pokePrice('ex4-89', f(.5, .6, .5, .6), null, true)).toBeNull())
  it('trois fois plus cher qu’aux États-Unis : une autre version', () => expect(pokePrice('sm115-9', f(467, 449, 409, 457), 12.2)?.v).toBe(12.2))
  it('tendance tombée à 0,02 € : ignorée', () => expect(pokePrice('sv01-1', f(26, 30, .02, 29, 3), null)?.v).toBe(29))
  it('carte ancienne, marchés en désaccord : un prix entre les deux, signalé', () => expect(pokePrice('bw9-122', f(100, 100, 100, 100), 1600)).toEqual({ v: 500, k: 5, us: false, unsure: true }))
  it('carte ancienne, écart de 3,5 fois : plus près du prix américain', () => expect(pokePrice('bw9-122', f(100, 100, 100, 100), 350)?.v).toBe(250))
  it('la tendance d’abord, le chiffre du milieu quand elle s’éloigne du mois', () => {
    expect(pokePrice('sv1-1', f(30, 28, 31, 29), null)).toEqual({ v: 31, k: 1, us: false })
    expect(pokePrice('sv1-1', f(33, 110, 479, 340), null)).toMatchObject({ v: 225, shaky: true })
  })
  it('une seule vente connue : pas de prix fiable, sauf si l’autre marché confirme', () => {
    const one = { ...f(40, 40, 40, 40), avg1: 40 }
    expect(pokePrice('sv1-1', one, null)?.thin).toBe(true)
    expect(pokePrice('sv1-1', one, 35)?.thin).toBeUndefined()
  })
  it('même résultat que le relevé du matin', async () => {
    // Chemin dans une variable : ce fichier tourne sur le serveur, il n'est pas vérifié avec l'appli
    const file = new URL('../../api/alerts.ts', import.meta.url).pathname
    const { pokeEur } = await import(/* @vite-ignore */ file)
    for (const [id, c, tp, bad] of [['sv03.5-199', f(312, 309, 303, 296, 150), 301, false], ['base1-4', f(375, 331, 359, 486, 60), 1019, false], ['ex4-89', f(.5, .6, .5, .6), 1300, true], ['sm115-9', f(467, 449, 409, 457, 190), 13, false], ['sv01-1', f(26, 30, .02, 29, 3), 25, false], ['bw9-122', f(105, 105, 116, 100, 75), 1200, false]] as const) {
      const a = pokePrice(id, c, tp * .934, bad)!, b = pokeEur(id, c, { marketPrice: tp }, bad)!
      expect(b.us).toBe(a.us); expect(b.v).toBeCloseTo(a.v, 1)
    }
  })
})

describe('un exemplaire vaut le prix de sa version et de son état', () => {
  const price = { value: 1, currency: 'EUR' as const, source: '', by: { reverse: 4, 'reverse-masterball': 50 } }
  it('version', () => { expect(copyValue(price, { v: 'reverse' })).toBe(4); expect(copyValue(price, { v: 'normal' })).toBe(1); expect(copyValue(price, { v: 'holo' })).toBe(1) })
  it('état', () => expect(copyValue(price, { v: 'reverse', cond: 'LP' })).toBe(2))
  it('le total de plusieurs exemplaires est juste', () => {
    const o = { card: { key: 'x', game: 'pokemon', id: 'x', setId: 's', number: '1', name: 'x', image: '' }, qty: 3, price, addedAt: 0, copies: [{ v: 'normal', lang: 'fr', qty: 2 }, { v: 'reverse-masterball', lang: 'fr', qty: 1 }] }
    expect(unitValue(o)! * 3).toBeCloseTo(52)
  })
})
