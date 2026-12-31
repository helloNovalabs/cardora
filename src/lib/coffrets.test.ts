import { expect, test } from 'vitest'
import data from '../../public/data/coffrets-series.json'
import { soldIn } from './coffrets'
import { seriesIds, soldHere, sortSealed } from './setSealed'
import type { TcgSealed } from './tcg'

test('la langue d’un produit, d’après son nom', () => {
  expect(soldIn('Renaissance - German Booster Pack')).toBe('de')
  expect(soldIn('FINAL FANTASY - Collector Booster Pack (Japanese)')).toBe('ja')
  // Le lieu d'impression d'un booster Yu-Gi-Oh! de 2002 n'en fait pas un produit étranger
  expect(soldIn('Metal Raiders Booster Pack - Worldwide English [Unlimited Edition]')).toBeUndefined()
  expect(soldIn('151 Pokemon Center Elite Trainer Box (Exclusive)')).toBe('en')
  expect(soldIn('30th Celebration Pokemon Center Elite Trainer Box')).toBe('en')
  expect(soldIn('Crown Zenith Pokemon Center Elite Trainer Box Plus')).toBe('en')
  expect(soldIn('Trainer Battle Deck - Brock of Pewter City Gym (JP Pokemon Center Exclusive)')).toBe('ja')
  expect(soldIn('Costco Galar Pals Mini Tins 5-Pack')).toBe('us')
  expect(soldIn('Lycanroc ex Box (EU Exclusive)')).toBe('eu')
  expect(soldIn('Kleavor VSTAR Premium Collection (International)')).toBe('eu')
  expect(soldIn('2025 World Championship Deck: Yuyu Okita (JP Raging Bolt)')).toBeUndefined()
  expect(soldIn('Prismatic Evolutions Elite Trainer Box')).toBeUndefined()
})
test('Pokémon : chaque catalogue garde ses produits ; les autres jeux gardent tout', () => {
  expect(soldHere('pokemon', 'Costco Galar Pals Mini Tins 5-Pack', 'fr')).toBe(false)
  expect(soldHere('pokemon', 'Costco Galar Pals Mini Tins 5-Pack', 'en')).toBe(true)
  expect(soldHere('pokemon', 'Trainer Battle Deck - Brock (JP Pokemon Center Exclusive)', 'fr')).toBe(false)
  expect(soldHere('pokemon', 'Lycanroc ex Box (EU Exclusive)', 'fr')).toBe(true)
  expect(soldHere('magic', 'Renaissance - German Booster Pack', 'fr')).toBe(true)
})
test('les promos prises chez TCGplayer retrouvent leur extension', () => {
  expect(seriesIds('pokemon', 'tcg-24451')).toContain('mep')
  expect(seriesIds('pokemon', 'swshp')).toEqual(['swshp'])
})
test('l’extension d’abord, puis les coffrets mélangés, puis les autres langues, puis les cartons', () => {
  const x = (id: number, name: string) => ({ id, name, image: 'x', price: null, src: '' }) as TcgSealed
  const far: Record<number, number> = { 1: 2, 2: 1 }
  expect(sortSealed([x(1, 'A Box'), x(2, 'B Box'), x(3, 'C Booster Pack'), x(4, 'C Box Case')], i => far[i.id] ?? 0).map(i => i.id)).toEqual([3, 2, 1, 4])
})
test('le fichier : pas de coffret en double dans une extension, exclusivités complètes', () => {
  for (const g of [data.pokemon, data.magic, data.yugioh, data.lorcana] as Record<string, string[]>[]) for (const l of Object.values(g)) expect(new Set(l).size).toBe(l.length)
  const solo = Object.values(data.seuls).flat()
  expect(new Set(solo.map(s => s.id)).size).toBe(solo.length)
  expect(solo.every(s => s.n && s.s.length && !/[<{[\]}>]/.test(s.n))).toBe(true)
  expect(data.seuls.fr.length).toBeGreaterThanOrEqual(30)
})
