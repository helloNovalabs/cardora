import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Card, Price } from './types'

const calls: string[] = []
vi.mock('./tcg', async orig => ({
  ...(await orig<typeof import('./tcg')>()),
  tcgSets: async () => Array.from({ length: 12 }, (_, i) => ({ id: String(100 + i), name: 'Ext ' + i, total: 0, date: `2026-0${(i % 9) + 1}-01` })),
  tcgSet: async (game: string, _cat: number, group: string) => {
    calls.push(group)
    const cards = Array.from({ length: 8 }, (_, i) => ({ key: `${game}:${group}-${i}`, game, id: `${group}${i}`, setId: group, setName: 'Ext', number: String(i), name: i % 2 ? 'Monkey D. Luffy' : 'Roronoa Zoro', image: '' }))
    return { set: { id: group, name: 'Ext', total: 8 }, cards, prices: { [`${game}:${group}-1`]: { value: 2, currency: 'USD', source: '' } }, sealed: [] }
  },
}))
const { applyFilters, canFind, findCards, nameSuggestions } = await import('./cardSearch')

const c = (id: string, name: string, setId = 's1', rarity = 'Rare'): Card => ({ key: 'g:' + id, game: 'onepiece', id, setId, number: id, name, image: '', rarity })
const eur = (v: number): Price => ({ value: v, currency: 'EUR', source: '' })

describe('filtres et tri', () => {
  const cards = [c('a', 'A'), c('b', 'B', 's2', 'Commune'), c('n', 'Sans prix'), c('d', 'D')]
  const prices = { 'g:a': eur(10), 'g:b': eur(3), 'g:d': eur(50) }
  it('moins cher, plus cher, cartes sans prix à la fin', () => {
    expect(applyFilters(cards, prices, { sort: 'cheap' }).map(x => x.id)).toEqual(['b', 'a', 'd', 'n'])
    expect(applyFilters(cards, prices, { sort: 'dear' }).map(x => x.id)).toEqual(['d', 'a', 'b', 'n'])
    expect(applyFilters(cards, prices, { sort: 'new' }).map(x => x.id)).toEqual(['a', 'b', 'n', 'd'])
  })
  it('prix max : exclut les plus chères et celles sans prix', () => {
    expect(applyFilters(cards, prices, { sort: 'cheap', max: 10 }).map(x => x.id)).toEqual(['b', 'a'])
  })
  it('dollars convertis pour le prix max', () => {
    expect(applyFilters([c('u', 'U')], { 'g:u': { value: 10, currency: 'USD', source: '' } }, { sort: 'cheap', max: 9.5 }).length).toBe(1)
  })
  it('extension et rareté', () => {
    expect(applyFilters(cards, prices, { sort: 'new', set: 's2' }).map(x => x.id)).toEqual(['b'])
    expect(applyFilters(cards, prices, { sort: 'new', rarity: 'Rare' }).map(x => x.id)).toEqual(['a', 'n', 'd'])
  })
})

describe('suggestions de noms', () => {
  it('« pik » : Pikachu avant Raichu de Pikachu, sans doublon', () => {
    const cards = [c('1', 'Raichu de Pikachu'), c('2', 'Pikachu'), c('3', 'Pikachu'), c('4', 'Évoli')]
    expect(nameSuggestions(cards, 'pik')).toEqual(['Pikachu', 'Raichu de Pikachu'])
  })
  it('variantes entre parenthèses retirées', () => {
    expect(nameSuggestions([c('1', 'Monkey.D.Luffy'), c('2', 'Monkey.D.Luffy (001) (Alternate Art)'), c('3', 'Monkey.D.Luffy [Foil]')], 'mon')).toEqual(['Monkey.D.Luffy'])
  })
  it('sans accents ni majuscules', () => {
    expect(nameSuggestions([c('4', 'Évoli')], 'evo')).toEqual(['Évoli'])
  })
})

describe('recherche TCGplayer', () => {
  beforeEach(() => { calls.length = 0 })
  it('jeux trouvables', () => {
    expect(canFind('pokemon')).toBe(true)
    expect(canFind('onepiece')).toBe(true)
  })
  it('annule l\'ancienne recherche', async () => {
    const ac = new AbortController()
    const onBatch = vi.fn(() => ac.abort())
    await findCards('onepiece', 'luffy', onBatch, ac.signal)
    expect(onBatch).toHaveBeenCalledTimes(1)
    expect(calls.length).toBe(4)
  })
  it('nom sans accents ni majuscules, prix transmis, arrêt à 60 cartes', async () => {
    const got: Card[] = []
    let prices: Record<string, Price> = {}
    await findCards('onepiece', 'LUFFY', (cs, p) => { got.push(...cs); prices = { ...prices, ...p } }, new AbortController().signal)
    expect(got.every(x => x.name === 'Monkey D. Luffy')).toBe(true)
    expect(got.length).toBe(48) // 12 extensions × 4 Luffy
    expect(prices['onepiece:100-1']).toBeTruthy()
  })
  it('s\'arrête à 60 cartes', async () => {
    const got: Card[] = []
    await findCards('onepiece', 'on', cs => { got.push(...cs) }, new AbortController().signal)
    expect(got.length).toBe(60)
  })
})
