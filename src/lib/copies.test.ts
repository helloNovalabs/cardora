import { beforeEach, describe, expect, it } from 'vitest'
import { addCopy, copiesOf, removeCopy, takeCopies, withCopies, type Copy } from './copies'
import { addCard, cancelSale, getState, replaceState, sellCard, type Owned } from './store'
import type { Card } from './types'

const N = (lang: string, qty: number, scanned?: number): Copy => ({ v: 'normal', lang, qty, ...(scanned ? { scanned } : {}) })
const R = (lang: string, qty: number): Copy => ({ v: 'reverse', lang, qty })

describe('détail des exemplaires (logique pure)', () => {
  it('une ancienne fiche devient une Normale dans sa langue', () => {
    expect(copiesOf({ qty: 2, lang: 'en', scanned: 1 }, 'fr')).toEqual([{ v: 'normal', lang: 'en', qty: 2, scanned: 1 }])
    expect(copiesOf({ qty: 1 }, 'fr')).toEqual([{ v: 'normal', lang: 'fr', qty: 1 }])
  })

  it('même version, langue et état : on augmente la quantité ; autre état : exemplaire à part', () => {
    let l = addCopy([], { v: 'reverse', lang: 'fr' })
    l = addCopy(l, { v: 'reverse', lang: 'fr' })
    expect(l).toEqual([{ v: 'reverse', lang: 'fr', qty: 2 }])
    l = addCopy(l, { v: 'reverse', lang: 'fr', cond: 'NM' })
    expect(l).toHaveLength(2)
  })

  it('retirer sans préciser enlève la Normale avant la Reverse', () => {
    expect(removeCopy([N('fr', 1), R('fr', 1)])).toEqual([R('fr', 1)])
  })

  it('retirer sans préciser garde l’exemplaire scanné', () => {
    expect(removeCopy([N('fr', 2, 1)])).toEqual([N('fr', 1, 1)])
  })

  it('retirer un exemplaire précis', () => {
    expect(removeCopy([N('fr', 1), R('en', 1)], { v: 'reverse', lang: 'en' })).toEqual([N('fr', 1)])
  })

  it('withCopies recalcule les totaux et retire les exemplaires à 0', () => {
    const o = { card: {} as Card, qty: 9, price: null, addedAt: 1 } as Owned
    const r = withCopies(o, [N('en', 1, 1), R('fr', 2), { v: 'holo', lang: 'fr', qty: 0 }])
    expect(r.qty).toBe(3)
    expect(r.scanned).toBe(1)
    expect(r.lang).toBe('fr')
    expect(r.copies).toHaveLength(2)
  })

  it('vendre prend les Normales d’abord', () => {
    const { left, taken } = takeCopies([N('fr', 2), R('fr', 1)], 2)
    expect(taken).toEqual([N('fr', 2)])
    expect(left).toEqual([R('fr', 1)])
  })
})

const c: Card = { key: 'pokemon:y', game: 'pokemon', id: 'y', setId: 's', number: '1', name: 'Test', image: '' }
const own = () => getState().owned[c.key]

describe('détail des exemplaires dans la collection', () => {
  beforeEach(() => replaceState({ owned: {}, followed: [] }))

  it('ajouter une Reverse anglaise puis une carte par défaut', () => {
    addCard(c, null, undefined, { v: 'reverse', lang: 'en' })
    addCard(c, null)
    expect(own().qty).toBe(2)
    expect(own().copies).toEqual([R('en', 1), { v: 'normal', lang: own().copies!.find(x => x.v === 'normal')!.lang, qty: 1 }])
  })

  it('vendre puis annuler la vente remet les mêmes exemplaires', () => {
    addCard(c, null, undefined, { v: 'reverse', lang: 'en' })
    addCard(c, null, undefined, { lang: 'fr' })
    addCard(c, null, undefined, { lang: 'fr' })
    const before = own().copies
    sellCard(c.key, 2, 5, 0)
    expect(own().qty).toBe(1)
    cancelSale(getState().sales![0].id)
    expect(own().qty).toBe(3)
    expect([...own().copies!].sort((a, b) => a.v.localeCompare(b.v))).toEqual([...before!].sort((a, b) => a.v.localeCompare(b.v)))
  })
})

describe('fusion de deux appareils avec détail', () => {
  it('garde le détail de la fiche la plus nombreuse et n’y perd pas le badge de l’autre', async () => {
    const { mergeStates } = await import('./merge')
    const a = { owned: { [c.key]: { card: c, qty: 2, price: null, addedAt: 1, scanned: 0, lang: 'fr', copies: [N('fr', 1), R('fr', 1)] } }, followed: [] }
    const b = { owned: { [c.key]: { card: c, qty: 1, price: null, addedAt: 2, scanned: 1, lang: 'fr' } }, followed: [] }
    const m = mergeStates(a, b).owned[c.key]
    expect(m.qty).toBe(2)
    expect(m.scanned).toBe(1)
    expect(m.copies).toEqual([N('fr', 1, 1), R('fr', 1)])
  })
})

describe('annuler un retrait', () => {
  it('dit quel exemplaire « − » va retirer, pour le remettre tel quel', async () => {
    const { nextToRemove } = await import('./copies')
    expect(nextToRemove([R('en', 1), N('fr', 1)])).toEqual({ v: 'normal', lang: 'fr', scanned: false })
    expect(nextToRemove([R('en', 1)])).toEqual({ v: 'reverse', lang: 'en', scanned: false })
    expect(nextToRemove([N('fr', 1, 1)])).toEqual({ v: 'normal', lang: 'fr', scanned: true })
    expect(nextToRemove([])).toBeNull()
  })
})

describe('réparations', () => {
  it('à égalité de quantité, la fusion garde la fiche qui a le détail des versions', async () => {
    const { mergeStates } = await import('./merge')
    const sans = { owned: { [c.key]: { card: c, qty: 2, price: null, addedAt: 1, lang: 'fr' } }, followed: [] }
    const avec = { owned: { [c.key]: { card: c, qty: 2, price: null, addedAt: 2, lang: 'fr', copies: [N('fr', 1), R('fr', 1)] } }, followed: [] }
    expect(mergeStates(sans, avec).owned[c.key].copies).toEqual([N('fr', 1), R('fr', 1)])
    expect(mergeStates(avec, sans).owned[c.key].copies).toEqual([N('fr', 1), R('fr', 1)])
  })

  it('un détail qui ne colle plus à la quantité est réparé (Normales en plus ou en moins)', () => {
    expect(copiesOf({ qty: 3, lang: 'fr', copies: [R('en', 1), N('fr', 1)] }, 'fr')).toEqual([R('en', 1), N('fr', 2)])
    expect(copiesOf({ qty: 1, lang: 'fr', copies: [R('en', 1), N('fr', 1)] }, 'fr')).toEqual([R('en', 1)])
  })
})
