import { describe, expect, it, vi } from 'vitest'
vi.mock('./i18n', async o => ({ ...(await o<typeof import('./i18n')>()), getAppLang: () => 'fr' }))
import type { GameId } from './types'
import catMagic from '../../public/data/produits/fr/magic.json'
import catYugi from '../../public/data/produits/fr/yugioh.json'
import catOnePiece from '../../public/data/produits/fr/onepiece.json'
import catLorcana from '../../public/data/produits/fr/lorcana.json'
import catSwu from '../../public/data/produits/fr/swu.json'
import catJp from '../../public/data/produits/fr/pokemonjp.json'
const { otherFr } = await import('./autresJeuxFr')
const { catOf } = await import('./products')

const sets = (o: Record<string, string>) => new Map(Object.entries(o))
const fr = (game: GameId, n: string, set = '', o: Record<string, string> = {}) => otherFr(n, set, sets(o), game)

describe('produits des autres jeux', () => {
  it('Magic : le type en français, l’extension officielle, le nom du deck s’il est connu', () => {
    const o = { "innistrad: crimson vow": 'Innistrad : noce écarlate', 'last airbender': 'Avatar, le dernier maître de l’air' }
    expect(fr('magic', 'Innistrad: Crimson Vow Commander Deck - Spirit Squadron', '', o)).toBe('Deck Commander Innistrad : noce écarlate – Spirit Squadron')
    expect(fr('magic', 'Avatar: The Last Airbender - Prerelease Pack (Aang - White)', '', o)).toBe('Kit d’avant-première Avatar, le dernier maître de l’air (Aang – blanc)')
    expect(fr('magic', 'Theros - Fat Pack', 'Theros')).toBe('Coffret Fat Pack Theros')
    // Les noms de decks : decks.txt, avec ou sans « Challenger 2018 : » devant
    const d = { 'theros': 'Theros', 'deck|hunting pack': 'Meute de chasse', 'deck|vehicle rush': 'Ruée des véhicules' }
    expect(fr('magic', 'Theros - Intro Pack - Hunting Pack', 'Theros', d)).toBe('Deck d’introduction Theros – Meute de chasse')
    expect(fr('magic', 'Challenger Deck 2018: Vehicle Rush', '', d)).toBe('Deck Challenger 2018 : Ruée des véhicules')
  })
  it('Yu-Gi-Oh! : éditions, boîtes en métal et cartes', () => {
    expect(fr('yugioh', 'Wing Raiders Blister Pack [1st Edition]', '', { 'wing raiders': 'Les Aventuriers Ailés' })).toBe('Blister Les Aventuriers Ailés (1re édition)')
    expect(fr('yugioh', '2008 Collectors Tin: Wave 2 - Turbo Warrior', '', { 'carte|turbo warrior': 'Guerrier Turbo' })).toBe('Boîte métal Collector 2008 – vague 2 – Guerrier Turbo')
    expect(fr('yugioh', "Dinosaur's Rage Structure Deck", '', { "dinosaur's rage structure deck": 'Deck de structure : Rage du Dinosaure' })).toBe('Deck de structure : Rage du Dinosaure')
  })
  it('One Piece, Lorcana, Star Wars, Pokémon japonais', () => {
    expect(fr('onepiece', "The Azure Sea's Seven - Release Event Pack", '', { "azure sea's seven": 'Les Sept de la Mer d’Azur' })).toBe('Booster promo de la soirée de sortie – Les Sept de la Mer d’Azur')
    expect(fr('lorcana', 'Disney Lorcana: Fabled Starter Deck (Amber & Sapphire)', '', { fabled: 'Fabuleux' })).toBe('Deck de démarrage Fabuleux (Ambre et Saphir)')
    expect(fr('swu', 'Homeworlds Carbonite Edition - Booster Pack', '', { homeworlds: 'Mondes Natals' })).toBe('Booster Mondes Natals – édition Carbonite')
    expect(fr('pokemonjp', 'Full Metal Wall Booster Pack', 'SM9b: Full Metal Wall')).toBe('Booster Full Metal Wall')
  })
  it('les catégories', () => {
    expect(catOf('Extra Booster: East Blue Box')).toBe('display')
    expect(catOf('2022 Tin of the Pharaoh\'s Gods Mega Pack')).toBe('booster')
    expect(catOf('2025 Mega-Pack Tin')).toBe('pokebox')
    expect(catOf('Starter Set ex Eevee ex')).toBe('deck')
    expect(catOf('Legacy - Pre-Rift Kit')).toBe('kit')
    expect(catOf('Beginners Deck Party [ST-23] - [ST-28] Winner Pack')).toBe('booster')
  })
  it('dans le catalogue : plus de type en anglais, pas deux fois le même nom', () => {
    const all = { magic: catMagic, yugioh: catYugi, onepiece: catOnePiece, lorcana: catLorcana, swu: catSwu, pokemonjp: catJp } as unknown as Record<string, [number, string, string][]>
    for (const [g, l] of Object.entries(all)) {
      const names = l.map(r => r[2])
      expect(names.filter(n => /\b(Booster Pack|Booster Box|Prerelease|Theme Deck|Intro Pack|Starter Deck|Structure Deck|Special Edition|1st Edition|Unlimited Edition|Gift Box|Tuck Box|Blister Pack)\b/.test(n) || /[\u0001\u0002]|\(\)|– *$/.test(n)), g).toEqual([])
      expect(names.filter((n, i) => names.indexOf(n) !== i), g).toEqual([])
    }
  })
})
