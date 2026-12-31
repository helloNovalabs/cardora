import { describe, expect, it } from 'vitest'
import { catLabel, catOf, findProducts, fromRow, type Row } from './products'

describe('catégorie d’un produit', () => {
  it.each([
    ['Delta Reign Booster Pack', 'booster'], ['Jungle Booster Pack [1st Edition]', 'booster'], ['Delta Reign Booster Box', 'display'],
    ['Delta Reign Booster Bundle', 'lot'], ['Greninja ex Battle Deck & 2 Booster Bundle', 'deck'], ['Perfect Order Elite Trainer Box', 'etb'],
    ['Journey Together 3 Pack Blister [Yanmega]', 'tripack'], ['XY Collector Pin 3 Pack Blisters [Xerneas]', 'tripack'], ['Fates Collide Three Pack Pin Blisters [Mega Alakazam]', 'tripack'],
    ['30th Celebration 2-Pack Blister', 'duopack'], ["Collector's Pin Two Pack Blisters [Umbreon]", 'duopack'], ['Delta Reign Premium Checklane Blister [Ampharos Line]', 'blister'],
    ['30th Celebration Mini Tin [Espeon]', 'minitin'], ['V Powers Tin [Eternatus V] (International Version)', 'pokebox'], ["Spring 2020 Collector's Chest Tin", 'coffret'],
    ['Pikachu V Showcase', 'coffret'], ['XY Trainer Kit: Latias & Latios', 'deck'], ['Delta Reign Build & Battle Box', 'kit'], ['Unified Minds Prerelease Kit', 'kit'],
    ['Mythical Pokemon Collection Box [Mew]', 'coffret'], ['Coffret Méga-Ectoplasma-EX Chromatique', 'coffret'], ['Lost Thunder Theme Deck - "Storm Caller" [Raikou]', 'deck'], ['Playmat', 'divers'], ['Tarkir: Dragonstorm Commander Kit - Sultai Arisen', 'deck'], ['Magic Origins - Intro Pack - Assemble Victory', 'deck'], ['Judgment - Fat Pack', 'coffret'], ['Flames of Destruction - Special Edition', 'coffret'],
  ])('%s', (n, c) => expect(catOf(n)).toBe(c))
  it('hors Pokémon, pas de Pokébox', () => { expect(catLabel('pokebox', 'yugioh')).toBe('Boîtes en métal'); expect(catLabel('pokebox', 'pokemon')).toBe('Pokébox') })
})

describe('recherche', () => {
  const l = ([[1, 'a', 'Coffret Dresseur d’élite Nuit Noire', 'etb', 1, '2026-07-17', 'Pitch Black Elite Trainer Box'], [2, 'b', 'Booster Évolutions Prismatiques', 'booster', 0, '', '', [9]]] as Row[]).map(fromRow)
  const ids = (q: string) => findProducts(l, q).map(p => p.id)
  it('trouve en français, en anglais, sans accents', () => {
    expect(ids('nuit noire')).toEqual([1]); expect(ids('pitch black')).toEqual([1]); expect(ids('evolution prismatique')).toEqual([2]); expect(ids('etb')).toEqual([1]); expect(ids('')).toEqual([1, 2]); expect(ids('zzz')).toEqual([])
  })
  it('garde toutes les versions du même produit', () => expect(l[1].ids).toEqual([2, 9]))
})
