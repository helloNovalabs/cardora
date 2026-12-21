import { describe, expect, it } from 'vitest'
import { BY_ID, extLogo, idLogo, jpLogo, withExtLogo } from './extLogos'
import src from './extLogos.ts?raw'
import type { GameId, SetInfo } from './types'

const present = new Set(Object.keys(import.meta.glob('../../public/logos/ext/*.webp')).map(f => f.replace('../../public', '')))
const file = (url?: string) => !!url && present.has(url)
const set = (x: Partial<SetInfo>): SetInfo => ({ id: '24303', name: 'OP13', total: 0, code: 'OP13', ...x })

describe('logos des extensions One Piece et Lorcana', () => {
  it('One Piece : le logo officiel du booster, pas pour ses cartes d’événement', () => {
    expect(extLogo('onepiece', 'OP13')).toBe('/logos/ext/op-op13.webp')
    expect(extLogo('onepiece', 'ST-23')).toBe('/logos/ext/op-st-23.webp')
    expect(extLogo('onepiece', 'OP13 ANN')).toBeUndefined()
    expect(extLogo('onepiece', 'OP01')).toBeUndefined()
  })

  it('Lorcana : en français quand le logo existe dans cette langue', () => {
    expect(extLogo('lorcana', '6', true)).toBe('/logos/ext/lor-6-fr.webp')
    expect(extLogo('lorcana', '6', false)).toBe('/logos/ext/lor-6.webp')
    expect(extLogo('lorcana', '7', true)).toBe('/logos/ext/lor-7.webp')
    expect(extLogo('lorcana', 'Q2', true)).toBe('/logos/ext/lor-q2-fr.webp')
    expect(extLogo('lorcana', '8', true)).toBe('/logos/ext/lor-8-fr.webp')
    expect(extLogo('lorcana', 'Q1', true)).toBeUndefined()
    expect(extLogo('lorcana', '9', true)).toBe('/logos/ext/lor-9.webp')
  })

  it('chaque logo annoncé existe vraiment, et aucun ne sert deux fois', () => {
    const op = ['OP05', 'OP09', 'OP13', 'OP14-EB04', 'OP15-EB04', 'OP16', 'OP18', 'EB03', 'EB05', 'EB06', 'PRB02',
      ...Array.from({ length: 16 }, (_, i) => `ST-${23 + i}`)].map(c => extLogo('onepiece', c))
    const lor = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12', '13', '14', 'Q2'].flatMap(c => [extLogo('lorcana', c, true), extLogo('lorcana', c, false)])
    for (const u of [...op, ...lor]) expect(file(u), u).toBe(true)
    expect(new Set(op).size).toBe(op.length)
  })

  it('ne remplace jamais un logo déjà là, et ne touche pas aux autres jeux', () => {
    expect(withExtLogo('onepiece', set({ logo: '/x.webp' })).logo).toBe('/x.webp')
    expect(withExtLogo('onepiece', set({})).logo).toBe('/logos/ext/op-op13.webp')
    expect(withExtLogo('riftbound', set({ name: 'Origins', code: 'OGN' })).logo).toBeUndefined()
  })
})

describe('logos des extensions Pokémon japonaises', () => {
  const ids = [...src.matchAll(/^\s+(\d{5}): '/gm), ...src.matchAll(/, (\d{5}): '/g)].map(m => m[1])

  it('relie par le numéro TCGplayer, même quand deux extensions ont le même code', () => {
    expect(jpLogo('24499')).toBe('/logos/ext/jp-m2a.webp')
    expect(jpLogo('tcg-24499')).toBe('/logos/ext/jp-m2a.webp')
    expect(jpLogo('23904')).not.toBe(jpLogo('23905'))
    expect(withExtLogo('pokemonjp', set({ id: '24310', code: 'SV10', name: 'SV10: The Glory of Team Rocket' })).logo).toBe('/logos/ext/jp-sv10.webp')
    expect(withExtLogo('pokemonjp', set({ id: '24172', code: '', name: 'Unnumbered Promotional cards' })).logo).toBeUndefined()
  })

  it('chaque logo annoncé existe vraiment, et aucun ne sert deux fois', () => {
    expect(ids.length).toBeGreaterThan(200)
    const urls = ids.map(jpLogo)
    for (const u of urls) expect(file(u), u).toBe(true)
    expect(new Set(urls).size).toBe(urls.length)
  })
})

describe('logos reliés par l’identifiant (Buddyfight, Vanguard, Star Wars, Flesh and Blood, Pokémon)', () => {
  const all = Object.entries(BY_ID).flatMap(([g, [, ids]]) => ids.map(id => idLogo(g as GameId, id)))

  it('donne le logo de la bonne extension, et rien aux autres', () => {
    expect(idLogo('buddyfight', '1714')).toBe('/logos/ext/bf-1714.webp')
    expect(idLogo('swu', '23405')).toBe('/logos/ext/swu-23405.webp')
    expect(idLogo('pokemon', 'tcg-2069')).toBe('/logos/ext/pk-tcg-2069.webp')
    expect(idLogo('vanguard', '1714')).toBeUndefined()
    expect(withExtLogo('fab', set({ id: '24914', code: 'OBK', name: 'Outbreak' })).logo).toBe('/logos/ext/fab-24914.webp')
    expect(withExtLogo('fab', set({ id: '24776', code: 'IAR', name: 'Usurp the Shadow Throne Pre-release Cards' })).logo).toBeUndefined()
    expect(withExtLogo('swu', set({ id: '23405', logo: '/x.webp' })).logo).toBe('/x.webp')
  })

  it('chaque logo annoncé existe vraiment, et aucun ne sert deux fois', () => {
    expect(all.length).toBeGreaterThan(140)
    for (const u of all) expect(file(u), u).toBe(true)
    expect(new Set(all).size).toBe(all.length)
  })
})
