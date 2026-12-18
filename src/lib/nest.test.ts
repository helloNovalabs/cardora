import { describe, expect, it } from 'vitest'
import { nestPokeSets } from './games'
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
  it('logo de série pour une extension sans logo, pas pour le rayon « anglais seulement »', () => {
    const out = nestPokeSets([S('mep', 'ME'), S('me02', 'ME', 'L2'), S('me01', 'ME', 'L1'), S('x', 'EN', undefined), S('y', 'EN', 'LY')], ['EN'])
    expect(out.find(x => x.id === 'mep')!.seriesLogo).toBe('L1')
    expect(out.find(x => x.id === 'x')!.seriesLogo).toBeUndefined()
  })
})
