import { describe, expect, it } from 'vitest'
import { isOldYgoKey, migrateYgo, passcodeOf, ygoId, ygoKey, ygoPrintPrice } from './ygo'
import { mergeStates } from './merge'
import type { Owned, State } from './store'
import type { Card } from './types'

const oldDM: Card = { key: 'yugioh:46986414', game: 'yugioh', id: '46986414', setId: 'Legend of Blue Eyes White Dragon', setName: 'Legend of Blue Eyes White Dragon', number: '006', name: 'Magicien Sombre', rarity: 'Ultra Rare', image: 'x.jpg' }
const own = (card: Card, qty = 1): Owned => ({ card, qty, price: null, addedAt: 1, buy: 2, scanned: 1, copies: [{ v: 'normal', lang: 'fr', qty, scanned: 1 }] })
const pika: Card = { key: 'pokemon:sv1-1', game: 'pokemon', id: 'sv1-1', setId: 'sv1', number: '1', name: 'P', image: '' }

describe('clés Yu-Gi-Oh! par impression', () => {
  it('id = code + rareté, clé = id + extension', () => {
    expect(ygoId(46986414, 'Ultra Rare')).toBe('46986414~Ultra Rare')
    expect(ygoKey('46986414~Ultra Rare', 'LOB')).toBe('yugioh:46986414~Ultra Rare@LOB')
    expect(passcodeOf('46986414~Ultra Rare')).toBe('46986414')
    expect(passcodeOf('46986414')).toBe('46986414')
    expect(isOldYgoKey('yugioh:46986414')).toBe(true)
    expect(isOldYgoKey('yugioh:46986414~Ultra Rare@LOB')).toBe(false)
  })
})

describe('conversion des collections', () => {
  const before: State = {
    owned: { [oldDM.key]: own(oldDM, 3), [pika.key]: own(pika) },
    followed: [{ game: 'yugioh', setId: 'Legend of Blue Eyes White Dragon', name: 'LOB', total: 126 }],
    wish: { [oldDM.key]: { card: oldDM, price: null, target: 50, addedAt: 1 } },
    sales: [{ id: 's1', card: oldDM, qty: 1, price: 10, fees: 0, buy: null, at: 5 }],
  }
  const after = migrateYgo(before)
  const nk = 'yugioh:46986414~Ultra Rare@Legend of Blue Eyes White Dragon'

  it('la carte garde tout (quantité, exemplaires, scan, prix payé) sous sa nouvelle clé', () => {
    expect(Object.keys(after.owned).sort()).toEqual([nk, pika.key].sort())
    const o = after.owned[nk]
    expect(o.qty).toBe(3)
    expect(o.buy).toBe(2)
    expect(o.scanned).toBe(1)
    expect(o.copies).toEqual(before.owned[oldDM.key].copies)
    expect(o.card).toMatchObject({ key: nk, id: '46986414~Ultra Rare', name: 'Magicien Sombre', setId: oldDM.setId })
  })
  it('les autres jeux, les classeurs suivis, les envies et les ventes suivent', () => {
    expect(after.owned[pika.key]).toBe(before.owned[pika.key])
    expect(after.followed).toEqual(before.followed)
    expect(after.wish?.[nk]?.target).toBe(50)
    expect(after.sales?.[0].card.key).toBe(nk)
  })
  it('deux fois de suite ne change rien', () => {
    expect(migrateYgo(after)).toBe(after)
  })
  it('compte encore à l’ancienne + appareil déjà converti : une seule fiche', () => {
    const m = mergeStates(after, before)
    expect(Object.keys(m.owned).filter(k => k.startsWith('yugioh'))).toEqual([nk])
    expect(m.owned[nk].qty).toBe(3)
  })
})

describe('prix d’une impression', () => {
  const c = { card_sets: [{ set_name: 'LOB', set_rarity: 'Ultra Rare', set_price: '40' }, { set_name: 'LOB', set_rarity: 'Secret Rare', set_price: '900' }], card_prices: [{ cardmarket_price: '1' }] }
  it('prend le prix de la bonne rareté', () => {
    expect(ygoPrintPrice(c, 'LOB', 'Secret Rare').value).toBe(900)
    expect(ygoPrintPrice(c, 'LOB', 'Ultra Rare').value).toBe(40)
  })
})
