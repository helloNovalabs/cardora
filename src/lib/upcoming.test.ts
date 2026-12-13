import { describe, expect, it } from 'vitest'
import { pickUpcoming } from './upcoming'

const today = '2026-12-13'
describe('prochaines sorties', () => {
  it('garde les sorties après aujourd’hui et dans les 8 mois, les plus proches d’abord', () => {
    const out = pickUpcoming([
      { game: 'onepiece', sets: [{ id: '1', name: 'OP19: Come In, World', date: '2027-03-05' }, { id: '0', name: 'OP18', date: '2026-11-01' }] },
      { game: 'pokemon', sets: [{ id: '2', name: 'ME07: Flowing Fists', date: '2027-02-06' }, { id: '9', name: 'Loin', date: '2028-01-01' }] },
    ], [], today)
    expect(out.map(x => x.name)).toEqual(['ME07: Flowing Fists', 'OP19: Come In, World'])
  })
  it('enlève les cartes d’événement, les promos et les doublons Commander', () => {
    const out = pickUpcoming([{ game: 'magic', sets: [
      { id: 'a', name: 'Nauctis: The Sunken Realm', date: '2027-02-05' },
      { id: 'b', name: 'Commander: Nauctis: The Sunken Realm', date: '2027-02-05' },
      { id: 'c', name: 'OP19: Come In, World Release Event Cards', date: '2027-03-05' },
      { id: 'd', name: 'Prerelease Promos', date: '2027-02-01' },
    ] }], [], today)
    expect(out.map(x => x.name)).toEqual(['Nauctis: The Sunken Realm'])
  })
  it('ajoute les nouveaux jeux annoncés (mois connu seulement)', () => {
    const out = pickUpcoming([], [{ game: 'naruto', name: 'NARUTO CARD GAME', date: '2027-06', newGame: true }], today)
    expect(out[0]).toMatchObject({ game: 'naruto', newGame: true, date: '2027-06' })
  })
  it('un nouveau jeu loin (plus de 8 mois) reste affiché', () => {
    expect(pickUpcoming([], [{ game: 'x', name: 'X', date: '2027-12', newGame: true }], today)).toHaveLength(1)
  })
})

describe('prochaines sorties : les vraies extensions d’abord', () => {
  it('pas de starter decks, decks de structure ni kits', () => {
    const out = pickUpcoming([{ game: 'onepiece', sets: [
      { id: 'a', name: 'ST-37: Starter Deck 37 The Desert Princess', date: '2026-12-18' },
      { id: 'b', name: 'Structure Deck: HERO Force', date: '2027-02-26' },
      { id: 'c', name: 'Outbreak Pre-Release Kit', date: '2027-02-05' },
      { id: 'd', name: 'Armory Deck: Min', date: '2027-02-05' },
      { id: 'e', name: 'EB06: Extra Booster East Blue', date: '2027-01-29' },
    ] }], [], today)
    expect(out.map(x => x.id)).toEqual(['e'])
  })
  it('les nouveaux jeux passent en premier', () => {
    const out = pickUpcoming([{ game: 'onepiece', sets: [{ id: 'e', name: 'EB06', date: '2027-01-29' }] }], [{ game: 'naruto', name: 'N', date: '2027-06', newGame: true }], today)
    expect(out[0].game).toBe('naruto')
  })
})
