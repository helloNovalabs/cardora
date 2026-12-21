import { describe, expect, it } from 'vitest'
import { nestPokeSets } from './games'
import { pokeBadge, pokeLogo } from './pokeLogos'
import { splitCode } from './setMark'
import type { SetInfo } from './types'

const S = (id: string, group: string, logo?: string, from?: string): SetInfo & { from?: string } => ({ id, name: id, total: 10, group, logo, from })

describe('sous-séries Pokémon', () => {
  it('Collection Classique rangée avec 30ᵉ Anniversaire (même quand elle vient de TCGplayer)', () => {
    const out = nestPokeSets([S('tcg-24837', 'ME', undefined, '30th-c'), S('30th', 'ME'), S('me01', 'ME', 'L1'), S('mee', 'ME')])
    const p = out.find(x => x.id === '30th')!
    expect(p.subs?.map(x => x.id)).toEqual(['tcg-24837'])
    expect(out.find(x => x.id === 'tcg-24837')!.parent).toBe('30th')
    expect(out.find(x => x.id === 'mee')!.parent).toBe('me01')
    expect(out.some(x => 'from' in x)).toBe(false)
  })
  it('en français : les rééditions en photos anglaises restent avec leur extension, les autres cartes anglaises à part', () => {
    const en = (x: SetInfo & { from?: string }) => ({ ...x, lang: 'en' })
    const out = nestPokeSets([en(S('tcg-24837', 'EN', undefined, '30th-c')), S('30th', 'ME'), en(S('tcg-999', 'EN')), S('me01', 'ME')], true)
    expect(out.find(x => x.id === 'tcg-24837')!.parent).toBe('30th')
    expect(out.find(x => x.id === '30th')!.subs?.map(x => x.id)).toEqual(['tcg-24837'])
    expect(out.find(x => x.id === 'tcg-999')!.parent).toBeUndefined()
  })
  it('sans logo : jamais celui d’une autre extension, sauf une sous-série (avec son nom dessous)', () => {
    const out = nestPokeSets([S('x', 'ME'), S('me02', 'ME', 'L2'), S('me01', 'ME', 'L1'), S('mee', 'ME')])
    expect(out.find(x => x.id === 'x')!.badge).toBeUndefined()
    expect(out.find(x => x.id === 'mee')!.badge?.img).toBe('L1')
  })
})
describe('logos Pokémon', () => {
  it('le vrai logo dans la bonne langue', () => {
    expect(pokeLogo('me06', 'Règne Delta', 'fr')).toBe('/logos/ext/me06-fr.webp')
    expect(pokeLogo('me05', 'Nuit Noire', 'fr', 'https://tcgdex/anglais.webp')).toBe('/logos/ext/me05-fr.webp')
    expect(pokeLogo('30th', '30ᵉ Anniversaire', 'fr')).toBe('/logos/ext/30th-fr.webp')
    expect(pokeLogo('', 'ME07 : Flowing Fists', 'fr')).toContain('me07/logo/fr-fr/me07-logo.png')
    expect(pokeLogo('me03', 'Équilibre Parfait', 'fr', 'X')).toBe('X')
  })
  it('promos, McDonald’s et POP', () => {
    expect(pokeBadge('Promo SM')).toEqual({ img: '/logos/ext/promo.webp', text: 'SM' })
    expect(pokeBadge('Collection McDonald\'s 2019')?.text).toBe('2019')
    expect(pokeBadge('POP Série 5')?.text).toBe('5')
    expect(pokeBadge('Set de Base')).toBeUndefined()
  })
  it('le code écrit en grand', () => {
    expect(splitCode('OP18: The Dominance of God')).toEqual({ code: 'OP18', name: 'The Dominance of God' })
    expect(splitCode('OP15-EB04: Adventure on Kami\'s Island').code).toBe('OP15-EB04')
    expect(splitCode('Stardust Trails', 'GD05').code).toBe('GD05')
    expect(splitCode('Hackers\' Slumber Release Event Cards', 'BT-23_PR').code).toBe('BT-23')
    expect(splitCode('Fate: Stay', undefined)).toEqual({ code: undefined, name: 'Fate: Stay' })
  })
})
