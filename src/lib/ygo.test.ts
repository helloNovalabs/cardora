import { describe, expect, it } from 'vitest'
import { tpFor, ygoMissing, ygoPrintPrice, ygoStamp } from './ygo'

const dm = {
  card_sets: [
    { set_name: 'Legend of Blue Eyes White Dragon', set_code: 'LOB-005', set_rarity: 'Ultra Rare', set_price: '46.71' },
    { set_name: 'Ghosts From the Past', set_code: 'GFTP-EN128', set_rarity: 'Ghost Rare', set_price: '742' },
  ],
  card_prices: [{ cardmarket_price: '0.02', tcgplayer_price: '0.25' }],
}

describe('prix Yu-Gi-Oh! d’une édition', () => {
  it('prend le prix de l’édition de l’extension ouverte, en dollars', () => {
    expect(ygoPrintPrice(dm, 'Ghosts From the Past')).toEqual({ value: 742, currency: 'USD', source: 'TCGplayer, cette édition (via YGOPRODeck)' })
  })
  it('sans prix pour cette édition : le prix le plus bas toutes éditions, dit comme tel', () => {
    const c = { ...dm, card_sets: [{ ...dm.card_sets[0], set_price: '0' }] }
    expect(ygoPrintPrice(c, 'Legend of Blue Eyes White Dragon')).toEqual({ value: 0.02, currency: 'EUR', source: 'Cardmarket, prix le plus bas toutes éditions (via YGOPRODeck)' })
  })
})

describe('prix TCGplayer d’une édition Yu-Gi-Oh!', () => {
  const tp = [
    { num: 'GFTP-EN129', r: 'Ultra Rare', price: { value: 9, currency: 'USD' as const, source: 'x' } },
    { num: 'GFTP-EN129', r: 'Ghost Rare', price: { value: 165, currency: 'USD' as const, source: 'x' } },
    { num: 'GFTP-EN001', r: 'Ultra Rare', price: { value: 2, currency: 'USD' as const, source: 'x' } },
  ]
  it('même numéro et même rareté', () => expect(tpFor(tp, 'GFTP-EN129', 'Ghost Rare')?.value).toBe(165))
  it('numéro en français (FR) : retrouvé par sa version EN', () => expect(tpFor(tp, 'GFTP-FR001', 'Ultra Rare')?.value).toBe(2))
  it('rareté inconnue et plusieurs prix : pas de prix au hasard', () => expect(tpFor(tp, 'GFTP-EN129', 'Secret Rare')).toBeNull())
  it('numéro absent : rien', () => expect(tpFor(tp, 'LOB-EN001', 'Ultra Rare')).toBeNull())
})

describe('cartes Yu-Gi-Oh! que YGOPRODeck n’a pas encore', () => {
  const c = (number: string, rarity?: string) => ({ key: 'yugioh:' + number + rarity, game: 'yugioh', id: number, setId: 's', number, name: 'x', rarity, image: '' })
  it('garde seulement les numéros absents, même si on a la carte en français', () => {
    const got = ygoMissing(['BLZD-FR001', 'BLZD-EN002'], [c('BLZD-EN001'), c('BLZD-EN002'), c('BLZD-EN003', 'Ultra Rare'), c('BLZD-EN003', 'Secret Rare')])
    expect(got.map(x => x.number + x.rarity)).toEqual(['BLZD-EN003Ultra Rare', 'BLZD-EN003Secret Rare'])
  })
  it('ignore les produits sans numéro', () => {
    expect(ygoMissing([], [c('')])).toEqual([])
  })
})

describe('versions tamponnées', () => {
  it('la version normale passe avant celle des arbitres', () => {
    const l = ['Evenly Matched (Judge Stamp)', 'Evenly Matched (OTS Stamp)', 'Evenly Matched (Regional Qualifier Stamp)']
    expect([...l].sort((a, b) => ygoStamp(a) - ygoStamp(b))[0]).toBe('Evenly Matched (OTS Stamp)')
  })
})
