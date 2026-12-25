import { describe, expect, it } from 'vitest'
import { SOLD, US_EN_ONLY, goodPrice, isOldPoke, midPrice, noSale, pokePrice, priceRange, saneMarket, usMain } from './priceAvg'
import { stock } from './stock'
import { copyValue, unitValue } from './store'

describe('prix en bon état', () => {
  it('donne une fourchette quand le prix bouge de plus de 20 %', () => {
    expect(priceRange({ value: 235, avg7: 264, avg30: 437 })).toEqual([235, 437])
    expect(priceRange({ value: 100, avg7: 110, avg30: 95 })).toBeNull()
    expect(priceRange({ value: 100, avg7: null })).toBeNull()
  })
  it('prend le chiffre du milieu : un prix fou isolé ne compte pas', () => {
    expect(midPrice([213.4, 405.11, 47.71, 220.49])).toBe(216.95)
    expect(midPrice([3.26, 3.25, 3.25])).toBe(3.25)
    expect(midPrice([null, 2, undefined, 0, -1])).toBe(2)
    expect(midPrice([])).toBeNull()
  })
  it('écarte un prix TCGplayer impossible', () => {
    expect(saneMarket(1.45, 969.69)).toBeNull()
    // Les ventes d'abord, même sous l'annonce la moins chère
    expect(saneMarket(280, 1500)).toBe(280)
    expect(saneMarket(299, 240)).toBe(299)
    expect(saneMarket(null, 1)).toBeNull()
    expect(saneMarket()).toBeNull()
  })
  it('sans vente : la dernière connue, sinon l’annonce, jamais un chiffre délirant', () => {
    expect(noSale(12, [8, '2026-05-09'])).toMatchObject({ value: 8, est: 'sale', updated: '2026-05-09' })
    expect(noSale(5, [8, '2026-05-09'])).toMatchObject({ value: 5, est: 'ask' })
    expect(noSale(200000)).toBeNull()
    expect(noSale(200000, [8, '2026-05-09'])?.value).toBe(8)
    expect(noSale(null)).toBeNull()
  })
  it('autres jeux : l’Europe se contredit, les États-Unis comptent aussi', () => {
    const f = { avg: 900, avg30: 960, trend: 2200, avg7: 1770, low: 500 }
    expect(pokePrice('eu', f, 1120)?.v).toBe(1120)
    expect(pokePrice('eu', f, null)?.v).toBe(1365)
  })
  it('même résultat que le relevé du matin pour les autres jeux', async () => {
    const { pokeEur } = await import(/* @vite-ignore */ new URL('../../api/alerts.ts', import.meta.url).pathname)
    for (const [c, tp] of [[{ avg: 900, avg30: 960, trend: 2200, avg7: 1770, low: 500 }, 1200], [{ avg: .2, avg30: .13, trend: .16, avg7: .2, low: .02 }, 110], [{ avg: 30, avg30: 31, trend: 30, avg7: 29, low: 20 }, 60], [{ avg: 30, avg30: 31, trend: 30, avg7: 29, low: 20 }, undefined]] as const) {
      const a = pokePrice('eu', c, tp ? tp * .934 : null)!, b = pokeEur('eu', c, { marketPrice: tp })!
      expect(b.us).toBe(a.us); expect(b.v).toBeCloseTo(a.v, 1)
    }
  })
  it('autres jeux : un chiffre européen dix fois trop bas n’est pas un prix', () => {
    const f = (v: number, low: number) => ({ avg: v, avg30: v, trend: v, avg7: v, low })
    expect(pokePrice('eu', f(.16, .02), 102.9)).toEqual({ v: 102.9, k: 1, us: true })
    expect(pokePrice('eu', f(20, 15), 102.9)?.v).toBe(20)
  })
  it('carte récente, marchés proches : Cardmarket', () => {
    expect(goodPrice('sv03.5-199', [312, 311, 302, 300], 380)).toEqual({ v: 306.5, k: 1 })
  })
  // Ventes eBay du 24/12/2026, en euros : [carte, Cardmarket, TCGplayer, vente la plus basse, la plus haute] des notes PSA 7 à 9
  it('tombe dans les vraies ventes eBay de cartes en bon état', () => {
    for (const [id, cm, us, lo, hi] of [['sm3-150', 276, 741, 323, 624], ['sm9-186', 196, 512, 307, 519], ['sm5-151', 149, 399, 289, 401], ['sm8-206', 88, 264, 84, 262], ['sm9-184', 105, 215, 165, 197], ['sm12-253', 86, 173, 87, 143],
      ['sv02-226', 37, 74, 57, 70], ['swsh5-148', 26, 53, 29, 49], ['base1-4', 373, 897, 613, 1663], ['bw7-149', 56, 196, 156, 563], ['dp5-1', 12, 71, 60, 405]] as [string, number, number, number, number][]) {
      const v = pokePrice(id, { avg: cm, avg30: cm, trend: cm, avg7: cm }, us)!.v
      expect(v, id).toBeGreaterThanOrEqual(lo * .98); expect(v, id).toBeLessThanOrEqual(hi)
    }
  })
  it('annonce américaine bien moins chère que ses ventes : entre les deux, comme le relevé du matin', async () => {
    const f = { avg: 110, avg30: 93, trend: 126, avg7: 110, low: 26 }, v = pokePrice('ecard2-H29', { ...f, avg: 900, avg30: 900, trend: 900, avg7: 900 }, 3600, false, 700)!.v
    expect(v).toBeCloseTo(Math.sqrt(3600 * 700 * 1.3), 0)
    expect(pokePrice('sm9-170', { avg: 900, avg30: 900, trend: 900, avg7: 900 }, 3600, false, 700)!.v).toBe(2520)
    expect(pokePrice('base1-4', { avg: 370, avg30: 370, trend: 370, avg7: 370 }, 900, false, 800)!.v).toBe(900)
    const { pokeEur } = await import(/* @vite-ignore */ new URL('../../api/alerts.ts', import.meta.url).pathname)
    for (const id of ['ecard2-H29', 'sm9-170', 'exu-A']) for (const [tp, low] of [[3000, 700], [400, 90], [90, 80], [150, 20]]) {
      const c = { ...f, avg1: null }
      expect(pokeEur(id, c, { marketPrice: tp, lowPrice: low })!.v, id + tp).toBeCloseTo(pokePrice(id, c, tp * .934, false, low * .934)!.v, 0)
    }
  })
  it('n’existe qu’en Holo : la Holo américaine, pas la Normale d’un deck', () => { expect(usMain({ holo: true, normal: false })[0]).toBe('holofoil'); expect(usMain({ holo: true, normal: true })[0]).toBe('normal'); expect(usMain()[0]).toBe('normal') })
  it('un autre jeu garde le prix européen', () => expect(goodPrice('eu', [30], 90)).toEqual({ v: 30, k: 1 }))
  it('carte ancienne tirée vers le bas par les cartes usées : le prix américain', () => {
    const r = goodPrice('base1-4', [375, 334, 353, 472], 920)!
    expect(r.v).toBe(920)
    expect(r.k).toBeCloseTo(920 / 364)
  })
  it('jamais moins que l’annonce la moins chère', () => {
    const f = (low: number) => ({ avg: 100, avg30: 100, trend: 100, avg7: 100, low })
    expect(pokePrice('sv1-1', f(150), null)?.v).toBe(150)
    expect(pokePrice('sv1-1', f(400), null)).toBeNull()
    expect(pokePrice('sv1-1', f(150), 80)?.v).toBe(100)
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
  it('carte ancienne, écart de 3,5 fois : le prix américain', () => expect(pokePrice('bw9-122', f(100, 100, 100, 100), 350)?.v).toBe(350))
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
    for (const [id, c, tp, bad] of [['sv03.5-199', f(312, 309, 303, 296, 150), 301, false], ['sm3-150', f(276, 280, 276, 270, 40), 840, false], ['sv1-1', f(100, 100, 100, 100, 150), 130, false], ['bw9-122', f(100, 100, 100, 100, 190), 120, false], ['base1-4', f(375, 331, 359, 486, 60), 1019, false], ['ex4-89', f(.5, .6, .5, .6), 1300, true], ['sm115-9', f(467, 449, 409, 457, 190), 13, false], ['sv01-1', f(26, 30, .02, 29, 3), 25, false], ['bw9-122', f(105, 105, 116, 100, 75), 1200, false]] as const) {
      const a = pokePrice(id, c, tp * .934, bad)!, b = pokeEur(id, c, { marketPrice: tp }, bad)!
      expect(b.us).toBe(a.us); expect(b.v).toBeCloseTo(a.v, 1)
    }
  })
})

describe('un exemplaire vaut le prix de sa version et de son état', () => {
  const price = { value: 1, currency: 'EUR' as const, source: '', by: { reverse: 4, 'reverse-masterball': 50 } }
  it('version', () => { expect(copyValue(price, { v: 'reverse' })).toBe(4); expect(copyValue(price, { v: 'normal' })).toBe(1); expect(copyValue(price, { v: 'holo' })).toBe(1) })
  it('état : une carte ancienne perd bien plus qu’une récente', () => {
    const v = (setId: string, cond: 'EX' | 'PO') => copyValue({ value: 100, currency: 'EUR', source: '' }, { v: 'normal', cond }, { game: 'pokemon', setId, id: `${setId}-1`, key: '', number: '1', name: '', image: '' })
    expect(v('base1', 'EX')).toBeCloseTo(62); expect(v('sv01', 'EX')).toBeCloseTo(89); expect(v('base1', 'PO')).toBeCloseTo(19)
    expect(v('mep', 'EX')).toBeCloseTo(89); expect(v('sm9', 'EX')).toBeCloseTo(77); expect(v('2023sv', 'EX')).toBeCloseTo(89); expect(v('2011bw', 'EX')).toBeCloseTo(62)
    expect(v('30th', 'EX')).toBeCloseTo(89); expect(v('smp', 'EX')).toBeCloseTo(77); expect(v('tk-sm-r', 'EX')).toBeCloseTo(77)
  })
  describe('langue', () => {
    const c = { game: 'pokemon', setId: 'sv01', id: 'sv01-1', key: '', number: '1', name: '', image: '' }, p = { value: 100, currency: 'EUR' as const, source: 'Cardmarket', lg: [1.2, .8] as [number, number] }
    const v = (lang: string, x: object = {}, k: object = {}) => copyValue({ ...p, ...x }, { v: 'normal', lang }, { ...c, ...k })
    it('la française et l’anglaise suivent leur propre écart', () => { expect(v('fr')).toBeCloseTo(120); expect(v('en')).toBeCloseTo(80); expect(v('de')).toBeCloseTo(63.2) })
    it('un prix américain est déjà celui de l’anglaise', () => { expect(v('en', { source: 'TCGplayer (via TCGdex)' })).toBeCloseTo(100); expect(v('fr', { source: 'Ventes eBay' })).toBeCloseTo(150) })
    it('carte ancienne : la moitié de l’écart', () => expect(v('fr', { k: 1.5 })).toBeCloseTo(100 * Math.sqrt(1.2)))
    it('rien à corriger : langue sans écart connu, carte d’une seule langue, autre jeu, moins d’un euro', () => {
      expect(v('ko')).toBe(100); expect(v('en', {}, { langs: ['en'] })).toBe(100); expect(v('fr', {}, { game: 'magic' })).toBe(100); expect(v('fr', { value: .5 })).toBe(.5)
    })
    it('sans écart propre à la carte : celui de sa tranche de prix', () => expect(v('fr', { lg: undefined })! / v('en', { lg: undefined })!).toBeCloseTo(1.07))
  })
  it('« Hôtel Au paradis » : la française ne suit pas le prix américain', async () => {
    const { pokeEur } = await import(/* @vite-ignore */ new URL('../../api/alerts.ts', import.meta.url).pathname)
    const cm = { avg: 83.06, avg30: 81.42, trend: 93, avg7: 76.94, low: 33.95 }, p = pokePrice('svp-224', cm, 475)!
    expect(p.v).toBeLessThan(110); expect(pokeEur('svp-224', { ...cm }, { marketPrice: 475 })!.v).toBeCloseTo(p.v, 1)
    const v = (lang: string) => copyValue({ value: p.v, currency: 'EUR', source: 'Cardmarket' }, { v: 'normal', lang }, { game: 'pokemon', setId: 'svp', id: 'svp-224', key: '', number: '224', name: '', image: '' })!
    expect(v('fr')).toBeGreaterThan(85); expect(v('fr')).toBeLessThan(105); expect(v('en')).toBeGreaterThan(280); expect(v('es')).toBeLessThan(40)
  })
  it('le total de plusieurs exemplaires est juste', () => {
    const o = { card: { key: 'x', game: 'magic', id: 'x', setId: 's', number: '1', name: 'x', image: '' }, qty: 3, price, addedAt: 0, copies: [{ v: 'normal', lang: 'fr', qty: 2 }, { v: 'reverse-masterball', lang: 'fr', qty: 1 }] }
    expect(unitValue(o)! * 3).toBeCloseTo(52)
  })
})

it('les prix tirés des ventes eBay sont les mêmes dans l’appli et dans le relevé du matin', async () => {
  const api = (await import(/* @vite-ignore */ new URL('../../api/alerts.ts', import.meta.url).pathname)) as { SOLD: Record<string, number>; US_EN_ONLY: Set<string> }
  expect(api.SOLD).toEqual(SOLD)
  expect(api.US_EN_ONLY).toEqual(US_EN_ONLY)
})

it('un prix fixé d’après les ventes eBay ne montre ni hausse ni baisse', () => {
  const now = Date.parse('2026-12-24T12:00:00Z'), pts = [{ d: '2026-12-17', v: 100 }]
  expect(stock(pts, { value: 120, currency: 'EUR', source: 'Cardmarket' }, now).ch.d7).toBeCloseTo(20)
  expect(stock(pts, { value: 120, currency: 'EUR', source: 'Ventes eBay' }, now).ch.d7).toBeNull()
})
