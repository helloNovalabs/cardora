import { describe, expect, it } from 'vitest'
import { bestPack, byPack, FR_BLISTER, frBlister, noPromo, packOf, inBox, isFrBlister } from './packs'
import type { ScanRead } from './scanTypes'

const x = (id: number, name: string, value: number | null) => ({ id, name, price: { value } })
const list = [
  x(1, 'Surging Sparks Booster Pack', 8.99), x(2, 'Surging Sparks Sleeved Booster Pack', 11.43), x(3, 'Surging Sparks 3 Pack Blisters [Zapdos]', 43.37), x(4, 'Surging Sparks 3 Pack Blisters [Quagsire]', 44.16),
  x(5, 'Surging Sparks Single Pack Blister [Wooper]', 13.47), x(6, 'Surging Sparks Premium Checklane Blister [Alakazam]', 33.14), x(7, 'Surging Sparks Booster Box', 303), x(8, 'Surging Sparks Sleeved Booster Pack Bundle [Set of 4]', 45),
  x(9, 'Code Card - Surging Sparks Booster Pack', 0.03), x(10, 'Surging Sparks 3 Pack Blisters Case', 1500), x(11, 'Surging Sparks Booster Pack Art Bundle [Set of 4]', 36),
]
const read = (o: Partial<ScanRead>): ScanRead => ({ kind: 'sealed', game: 'pokemon', confidence: 0.9, productType: 'booster', ...o })

describe('emballage des boosters', () => {
  it('ne mélange jamais booster seul, étui, blister et tripack', () => {
    expect(byPack(list).map(g => [g.pack, g.items.map(i => i.id)])).toEqual([['loose', [1]], ['sleeved', [2]], ['blister', [5, 6]], ['tripack', [3, 4]]])
  })
  it('laisse de côté displays, lots, cartons et codes', () => {
    for (const i of [7, 8, 9, 10, 11]) expect(packOf(list.find(y => y.id === i)!.name)).toBeNull()
  })
  it('choisit le bon emballage et la bonne carte promo', () => {
    expect(bestPack(read({ pack: 'loose' }), list)).toMatchObject({ item: { id: 1 }, sure: true })
    expect(bestPack(read({ pack: 'blister', promo: 'Alakazam' }), list)).toMatchObject({ item: { id: 6 }, sure: true })
    expect(bestPack(read({ pack: 'blister' }), list)).toMatchObject({ item: { id: 5 }, sure: true })
    expect(bestPack(read({ pack: 'tripack', promo: 'Quagsire' }), list)).toMatchObject({ item: { id: 4 }, sure: true })
  })
  it('blister français sans carte promo : le blister ordinaire, même si le premium est moins cher', () => {
    const cheap = list.map(i => (i.id === 6 ? { ...i, price: { value: 9 } } : i))
    expect(bestPack(read({ pack: 'blister' }), cheap)).toMatchObject({ item: { id: 5 }, sure: true })
    expect(noPromo('Blister 1 booster Étincelles Déferlantes (Axoloto)')).toBe('Blister 1 booster Étincelles Déferlantes')
    expect(noPromo('Booster Étincelles Déferlantes')).toBe('Booster Étincelles Déferlantes')
  })
  it('blister français : ajouté sans carte promo, au prix du booster emballé, jamais celui d’un blister américain', () => {
    const src = list.map(i => ({ ...i, src: `3/1/${i.id}` })), ours = frBlister(src)!
    expect(ours).toMatchObject({ id: FR_BLISTER, name: 'Surging Sparks Single Pack Blister', price: { value: 11.43 }, src: '3/1/2' })
    expect(bestPack(read({ pack: 'blister', lang: 'fr' }), [...src, ours])).toMatchObject({ item: { id: FR_BLISTER }, sure: true })
    expect(bestPack(read({ pack: 'blister', promo: 'Wooper' }), [...src, ours])).toMatchObject({ item: { id: 5 }, sure: true })
    expect(frBlister(src.slice(2))).toBeNull()
  })
  it('demande seulement en cas de doute : emballage pas lu, lecture hésitante ou carte promo inconnue', () => {
    expect(bestPack(read({}), list)?.sure).toBe(false)
    expect(bestPack(read({ pack: 'blister', confidence: 0.4 }), list)?.sure).toBe(false)
    expect(bestPack(read({ pack: 'blister', promo: 'Mew' }), list)?.sure).toBe(false)
  })
  it('emballage absent du catalogue ou produit autre qu’un booster : ne devine pas', () => {
    expect(bestPack(read({ pack: 'tripack' }), list.slice(0, 2))).toBeNull()
    expect(bestPack(read({ productType: 'etb' }), list)).toBeNull()
  })
  it('reconnaît le blister français déjà rangé, jamais un blister américain', () => {
    const pic = (n: number) => `https://tcgplayer-cdn.tcgplayer.com/product/${n}_in_1000x1000.jpg`
    const x = { game: 'pokemon', name: 'Blister 1 booster Étincelles Déferlantes', image: pic(565604), src: '3/23651/565602' }
    expect(isFrBlister(x)).toBe(true)
    expect(isFrBlister({ ...x, image: pic(565636), src: '3/23651/565636' })).toBe(false)
    expect(isFrBlister({ ...x, name: x.name + ' (Axoloto)' })).toBe(false)
    expect(isFrBlister({ ...x, name: 'Booster Étincelles Déferlantes' })).toBe(false)
  })
  it('compte les boosters seulement quand le nom le dit', () => {
    expect(['Blister 1 booster 151', 'Blister 3 boosters 151', 'Booster 151', 'Coffret Dresseur d’élite 151', 'Lot de boosters'].map(inBox)).toEqual([1, 3, 1, null, null])
  })
})
