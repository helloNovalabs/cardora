import { describe, expect, it } from 'vitest'
import { allStamped, copyToRemove, heldBySlot, masterStats, masterVersions, patternPrices, slotOf, withPatternPrices, type MasterInfo } from './master'
import { canonVersion, versionsOf } from './versions'
import type { Card, Price } from './types'

const S = 'Standard'
const eur = (p?: Price | null) => p?.value ?? null
const E = (value: number): Price => ({ value, currency: 'EUR', source: 't' })
const card = (n: string, name = 'x'): Card => ({ key: `pokemon:a-${n}`, game: 'pokemon', id: `a-${n}`, setId: 'a', number: n, name, image: '' })

describe('versions du master set', () => {
  it('Prismatiques : Normale, Reverse, Pokéball, Masterball', () => {
    expect(masterVersions({ variants_detailed: [{ type: 'Normal', size: S }, { type: 'Reverse', size: S }, { type: 'Reverse', foil: 'Pokéball', size: S }, { type: 'Reverse', foil: 'Masterball', size: S }] }, ['normal', 'reverseHolofoil']))
      .toEqual(['normal', 'reverse', 'reverse-pokeball', 'reverse-masterball'])
  })
  it('laisse de côté tampons, Cosmos et cartes géantes (Salamèche 151)', () => {
    expect(masterVersions({ variants_detailed: [{ type: 'Normal', size: S }, { type: 'Reverse', size: S }, { type: 'Normal', size: S, stamp: ['GameStop'] }, { type: 'Holo', foil: 'Cosmos', size: S }, { type: 'Reverse', foil: 'Cosmos', size: S }, { type: 'Holo', size: 'Jumbo' }] }, ['normal', 'reverse-holofoil']))
      .toEqual(['normal', 'reverse'])
  })
  it('Set de Base : illimitée et 1re édition', () => {
    expect(masterVersions({ variants_detailed: [{ type: 'Holo', size: S }, { type: 'Holo', size: S, stamp: ['1re Édition'] }, { type: 'Holo', size: S }] }, ['holofoil'])).toEqual(['holo', 'first'])
  })
  it('XY : TCGdex ne sait pas, TCGplayer si', () => {
    const d = { variants_detailed: [{ type: 'normal', size: S }] }
    expect(masterVersions(d, ['normal', 'reverse-holofoil'])).toEqual(['normal', 'reverse'])
    expect(masterVersions(d, ['holofoil'])).toEqual(['holo'])
    expect(masterVersions(d, [])).toEqual(['normal'])
  })
  it('une Holo aussi sortie en Normale dans un deck compte une fois', () => {
    expect(masterVersions({ variants_detailed: [{ type: 'Holo' }, { type: 'Reverse' }, { type: 'Normal' }] }, ['holofoil', 'reverse-holofoil'])).toEqual(['holo', 'reverse'])
  })
  it('époque EX : la Reverse porte le logo de l’extension', () => {
    expect(masterVersions({ variants_detailed: [{ type: 'Holo', size: S }, { type: 'Reverse', size: S, stamp: ['Logo de la série'] }] }, [], true)).toEqual(['holo', 'reverse'])
    expect(masterVersions({ variants_detailed: [{ type: 'Holo', size: S }, { type: 'Holo', size: S, stamp: ['set-logo'] }, { type: 'Holo', size: S, stamp: ['Défi d’Arène'] }] }, [], true)).toEqual(['holo', 'reverse'])
    expect(masterVersions({ variants_detailed: [{ type: 'Normal' }, { type: 'Normal', stamp: ['Logo de la série'] }] }, [], true)).toEqual(['normal', 'reverse'])
    expect(masterVersions({ variants_detailed: [{ type: 'Normal', size: S, stamp: ['Logo de la série'] }, { type: 'Holo', size: S }] }, [])).toEqual(['holo'])
  })
  it('30e Anniversaire : le tampon est sur toutes les cartes, il ne cache pas la version', () => {
    const d = (type: string) => ({ variants_detailed: [{ type, size: S, stamp: ['30th-anniversary'] }] })
    expect(masterVersions(d('Normal'), ['holofoil'])).toEqual(['holo'])
    expect(masterVersions(d('Holo'), [])).toEqual(['holo'])
    expect(allStamped(d('Holo'))).toBe(true)
    expect(allStamped({ variants_detailed: [{ type: 'Holo', stamp: ['1re Édition'] }] })).toBe(false)
  })
  it('même identifiant dans toutes les langues', () => {
    for (const x of ['Reverse-Pokéball', 'reverse-pokeball', 'reversa-Pokéball', 'Reverse-Poké Ball', 'Reverse-Poké Bola']) expect(canonVersion(x)).toBe('reverse-pokeball')
    for (const x of ['Reverse-Énergie', 'reverse-energy', 'reversa-Energía']) expect(canonVersion(x)).toBe('reverse-energie')
    expect(canonVersion('básico')).toBe('normal')
    expect(versionsOf({ variants_detailed: [{ type: 'Olografica' }] })).toEqual(['holo'])
  })
})

describe('cases du master set', () => {
  it('une « Normale » par défaut remplit la case d’une carte Holo', () => {
    expect(slotOf('normal', ['holo', 'reverse'])).toBe('holo')
    expect(slotOf('holo', ['normal'])).toBe('normal')
    expect(slotOf('holo-cosmos', ['normal', 'reverse'])).toBeNull()
  })
  it('retire un exemplaire non scanné d’abord', () => {
    const held = heldBySlot([{ v: 'normal', lang: 'fr', qty: 1, scanned: 1 }, { v: 'normal', lang: 'en', qty: 1 }], ['normal'])
    expect(copyToRemove(held.normal)?.lang).toBe('en')
  })
  it('compte les versions, la valeur et le prix pour finir', () => {
    const cards = [card('001'), card('002'), card('003')]
    const infos: Record<string, MasterInfo> = {
      [cards[0].key]: { versions: ['normal', 'reverse'], prices: { normal: E(1), reverse: E(2) } },
      [cards[1].key]: { versions: ['holo'], prices: { holo: E(10) } },
    }
    const owned = { [cards[0].key]: { card: cards[0], qty: 2, price: null, addedAt: 1, copies: [{ v: 'reverse', lang: 'fr', qty: 2 }] }, [cards[1].key]: { card: cards[1], qty: 1, price: null, addedAt: 1 } }
    const s = masterStats(cards, infos, owned, 'fr', eur)
    expect(s.all).toEqual({ have: 2, total: 4, cost: 1, unknown: 1, value: 14 })
    expect(s.per.map(([v, t]) => [v, t.have, t.total])).toEqual([['normal', 0, 1], ['reverse', 1, 1], ['solo', 1, 2]])
    expect([...s.full]).toEqual([cards[1].key])
  })
  it('retrouve le prix des Reverse à motif par numéro', () => {
    const tcg = [{ ...card('001/131', 'Exeggcute (Poke Ball Pattern)'), key: 'a' }, { ...card('001/131', 'Exeggcute'), key: 'b' }, { ...card('001/131', 'Exeggcute (Master Ball Pattern)'), key: 'c' }]
    const pat = patternPrices(tcg, { a: E(3), b: E(1), c: E(9) })
    expect(Object.keys(pat)).toEqual(['1|reverse-pokeball', '1|reverse-masterball'])
    const c = card('001')
    const out = withPatternPrices([c], { [c.key]: { versions: ['normal', 'reverse-pokeball'], prices: { normal: E(1) } } }, pat)
    expect(out[c.key].prices['reverse-pokeball'].value).toBe(3)
  })
})
