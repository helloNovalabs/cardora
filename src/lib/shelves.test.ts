import { describe, expect, it } from 'vitest'
import { shelfOf } from './shelves'

const at = (game: Parameters<typeof shelfOf>[0], name: string, code = '') => shelfOf(game, { name, code })

describe('rangement des extensions', () => {
  it('les decks reconnus à leur code dans le nom', () => {
    expect(at('vanguard', 'D-TD01: Urara Haneyama -Bandmaster of Blossoming Bonds-')).toBe('Decks')
    expect(at('vanguard', 'D-TTD02: Record of Ragnarok')).toBe('Decks')
    expect(at('buddyfight', 'S-SD02: Triangulum Galaxy')).toBe('Decks')
    expect(at('buddyfight', 'X-TD03: Thunderous Warlords Alliance')).toBe('Decks')
  })
  it('les boosters restent des boosters', () => {
    expect(at('vanguard', 'DZ-BT15: Strike of Illusionary Shadows')).toBe('Boosters')
    expect(at('vanguard', 'D-SS12: Triple Drive Booster')).toBe('Boosters')
    expect(at('weiss', 'Lycoris Recoil Premium Booster')).toBe('Boosters')
    expect(at('elestrals', 'Moonrise')).toBe('Boosters')
  })
  it('tournois et cartes d’événement dans les promos', () => {
    expect(at('elestrals', 'Columbus Open 2026')).toBe('Promos')
    expect(at('elestrals', 'Event Pack 2026')).toBe('Promos')
    expect(at('buddyfight', 'Bushiroad Event Cards')).toBe('Promos')
    expect(at('wow', 'Loot Cards')).toBe('Promos')
  })
  it('les coffrets', () => {
    expect(at('weiss', 'Fate/Zero Chronicle Set')).toBe('Coffrets et éditions spéciales')
    expect(at('wow', 'Darkmoon Faire Collector\'s Set')).toBe('Coffrets et éditions spéciales')
  })
})
