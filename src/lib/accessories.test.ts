import { describe, expect, it } from 'vitest'
import data from '../../public/data/accessoires.json'
import { ACC_TYPES, accQuery, mixed, plainEn, toAcc } from './accessories'

const all = (data.items as unknown as Parameters<typeof toAcc>[0][]).map(toAcc)

describe('accessoires', () => {
  it('chaque produit a un nom, une marque, un prix et un rayon connu', () => {
    const types = new Set(ACC_TYPES.map(t => t[0]))
    expect(all.length).toBeGreaterThan(5000)
    expect(all.filter(a => !a.name || !a.brand || !(a.eur > 0) || !types.has(a.type))).toEqual([])
    expect(new Set(all.map(a => a.id)).size).toBe(all.length)
  })
  it('tous les rayons sont remplis', () => { for (const [t] of ACC_TYPES) expect(all.filter(a => a.type === t).length).toBeGreaterThan(5) })
  it('les noms ne laissent pas de reste de traduction', () => {
    expect(all.filter(a => /PKCENTER|\\1|\( *\)|, ,|,,|undefined/.test(a.name + a.note)).map(a => a.name)).toEqual([])
  })
  it('cherche avec la marque et le nom du paquet', () => {
    expect(plainEn('Pokemon TCG: Paldean Fates Card Sleeves (65-Pack)')).toBe('Paldean Fates Card Sleeves')
    expect(accQuery({ ...all[0], brand: 'Gamegenic', en: 'Prime Album 18-Pocket - Purple' })).toBe('Gamegenic Prime Album 18-Pocket - Purple')
    expect(accQuery({ ...all[0], brand: 'Dragon Shield', en: 'Dragon Shield Matte Standard Sleeves - Mint (100-Pack)' })).toBe('Dragon Shield Matte Sleeves - Mint')
  })
  it('la bande alterne les genres', () => { const m = mixed(all, 12); expect(m.length).toBe(12); expect(new Set(m.map(a => `${a.type}|${a.game}|${a.brand}`)).size).toBe(12) })
})
