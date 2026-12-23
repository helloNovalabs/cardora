// @ts-expect-error node:fs sans ses types : le test tourne dans Node
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { gx, monsToFr, setMons } from './frNames'
import { isJumbo, jumboEnPic, jumboIn, jumboName, type JumboRow } from './jumbos'
import type { Card } from './types'

const read = (f: string) => JSON.parse(readFileSync(new URL(`../../public/data/${f}`, import.meta.url).pathname, 'utf8'))
const table = read('jumbos.json') as Record<string, JumboRow>
setMons(read('pokemon-noms-fr.json'))
const card = (id: string, name: string): Card => ({ key: `pokemon:${id}`, game: 'pokemon', id, setId: 'tcg-1528', number: '', name, image: `https://tcgplayer-cdn.tcgplayer.com/product/${id}_400w.jpg` })
const show = (id: string, name: string, lang = 'fr') => jumboIn(card(id, name), table[id], lang, monsToFr, gx)

describe('cartes géantes Pokémon', () => {
  it('en français : le nom et la photo de la carte française', () => {
    const c = show('91614', 'Charizard EX - XY17 (XY Black Star Promos)')
    expect(c.name).toBe('Dracaufeu-EX')
    expect(c.image).toBe('https://assets.tcgdex.net/fr/xy/xyp/XY17/low.webp')
    expect(c.en).toBe('Charizard EX - XY17 (XY Black Star Promos)')
    expect(jumboEnPic(c)).toBe(false)
  })
  it('chaque langue a la sienne ; l’anglais aussi, sans le bandeau « oversize »', () => {
    expect(show('91614', 'Charizard EX - XY17 (XY Black Star Promos)', 'de').name).toMatch(/^Glurak/)
    const en = show('91614', 'Charizard EX - XY17 (XY Black Star Promos)', 'en')
    expect([en.name, en.image]).toEqual(['Charizard-EX', 'https://assets.tcgdex.net/en/xy/xyp/XY17/low.webp'])
  })
  it('une réédition garde son nom à elle', () => {
    expect(show('257780', 'Pikachu - 58/102 (25th Anniversary)').name).toBe('Pikachu (25ᵉ anniversaire)')
  })
  it('sans carte jumelle : le nom est quand même traduit', () => {
    expect(show('1', 'Raikou, Entei & Suicune').name).toBe('Raikou, Entei et Suicune')
    expect(show('1', "______'s Oshawott").name).toBe('Moustillon de ______')
    expect(show('1', "Rocket's Mewtwo - 14/132").name).toBe('Mewtwo de la Team Rocket')
    expect(show('1', 'Darkrai & Cresselia Legend - 99/102 & 100/102 (Single Oversized Promo)').name).toBe('Darkrai et Cresselia LÉGENDE')
    expect(show('1', 'Darkrai GX - 88a/147').name).toBe('Darkrai-GX')
    expect(jumboName('Mabosstiff ex - Jumbo Card')).toBe('Mabosstiff ex')
    expect(jumboName('Palkia & Dialga Legends - 101/102 + 102/102 (Single Oversized Promo)')).toBe('Palkia & Dialga Legends')
    expect(jumboName('Porygon-Z GX - SM216 (SM Black Star Promo)')).toBe('Porygon-Z GX')
  })
  it('une carte jamais imprimée en français le dit', () => {
    expect(show('211508', "Rocket's Scizor - 4").langs).toEqual(['en'])
  })
  it('la table couvre presque toutes les géantes', () => {
    expect(Object.values(table).filter(x => x.fr?.[1]).length).toBeGreaterThan(280)
    expect(isJumbo(card('1', 'x'))).toBe(true)
    expect(isJumbo({ ...card('1', 'x'), id: 'xyp-XY17' })).toBe(false)
  })
})
