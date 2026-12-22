import { describe, expect, it } from 'vitest'
import { fullCount, jpShelf, sortJp, sortZh } from './pokeRegions'

const jp = (name: string, date?: string, soon = false) => ({ id: name, name, total: 0, date, soon })

describe('Pokémon Japon rangé par bloc', () => {
  it('range une extension dans le bloc de sa date', () => {
    expect(jpShelf(jp('SV9: Battle Partners', '2025-01-24'))).toBe('Écarlate et Violet')
    expect(jpShelf(jp('M3: Nihil Zero', '2026-01-23'))).toBe('Méga-Évolution')
    expect(jpShelf(jp('SM5+: Ultra Force', '2017-10-20'))).toBe('Soleil et Lune')
    expect(jpShelf(jp('Base Expansion Pack', '1996-10-20'))).toBe('Premières séries (1996-2002)')
  })
  it('met promos, decks et cartes d’événement à part', () => {
    expect(jpShelf(jp('SV-P Promotional Cards', '2023-01-20'))).toBe('Promos')
    expect(jpShelf(jp('MEE: Starter Set ex Eevee ex', '2025-08-01'))).toBe('Decks, coffrets et kits')
    expect(jpShelf(jp('Pokemon Card Fan Club', '2026-12-13'))).toBe('Promos')
    expect(jpShelf(jp('M7: Aura Seeker', '2027-03-01', true))).toBe('À venir')
  })
  it('les blocs récents d’abord, à venir à la fin', () => {
    const out = sortJp([jp('Base Expansion Pack', '1996-10-20'), jp('M7: Aura Seeker', '2027-03-01', true), jp('SV9: Battle Partners', '2025-01-24'), jp('M3: Nihil Zero', '2026-01-23')])
    expect(out.map(s => s.name)).toEqual(['M3: Nihil Zero', 'SV9: Battle Partners', 'Base Expansion Pack', 'M7: Aura Seeker'])
  })
})

describe('Pokémon Chine', () => {
  it('range par série puis par date japonaise, avec le nom japonais en sous-titre', () => {
    const list = [
      { id: 'S12a', name: '天地萬物VSTAR', total: 172, serie: 'S' },
      { id: 'SV8', name: '超電突圍', total: 106, serie: 'SV' },
      { id: 'SV9', name: '對戰搭檔', total: 100, serie: 'SV' },
    ]
    const map = new Map([['sv9', { name: 'Battle Partners', date: '2025-01-24' }], ['sv8', { name: 'Super Electric Breaker', date: '2024-10-18' }]])
    const out = sortZh(list, map)
    expect(out.map(s => s.id)).toEqual(['SV9', 'SV8', 'S12a'])
    expect(out[0]).toMatchObject({ group: 'Écarlate et Violet', alt: 'Battle Partners' })
    expect(out[2].group).toBe('Épée et Bouclier')
    expect('serie' in out[0]).toBe(false)
  })
})

it('compte toutes les cartes, secrètes comprises', () => {
  expect(fullCount({ id: 'x', name: 'x', total: 128, last: 191 })).toBe(191)
  expect(fullCount({ id: 'x', name: 'x', total: 100 })).toBe(100)
})
