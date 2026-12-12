import { beforeEach, describe, expect, it } from 'vitest'
import { addCard, getState, importCards, isScanned, nextRemovedIsScanned, removeCard, replaceState, sellCard, setQty, type Owned } from './store'
import { mergeStates } from './merge'
import type { Card } from './types'

const c: Card = { key: 'pokemon:x', game: 'pokemon', id: 'x', setId: 's', number: '1', name: 'Test', image: '' }
const own = () => getState().owned[c.key]

describe('exemplaires scannés', () => {
  beforeEach(() => replaceState({ owned: {}, followed: [] }))

  it('compte les ajouts par scan à part des ajouts à la main', () => {
    addCard(c, null, undefined, { scanned: true })
    addCard(c, null, undefined, { scanned: true })
    addCard(c, null)
    expect(own().qty).toBe(3)
    expect(own().scanned).toBe(2)
  })

  it('retire d’abord les exemplaires ajoutés à la main', () => {
    addCard(c, null, undefined, { scanned: true })
    addCard(c, null, undefined, { scanned: true })
    addCard(c, null)
    removeCard(c.key)
    expect(own().qty).toBe(2)
    expect(own().scanned).toBe(2)
    removeCard(c.key)
    expect(own().qty).toBe(1)
    expect(own().scanned).toBe(1)
  })

  it('une ancienne carte sans compteur n’est pas scannée', () => {
    const old: Owned = { card: c, qty: 1, price: null, addedAt: 1 }
    expect(isScanned(old)).toBe(false)
    expect(isScanned({ ...old, scanned: 1 })).toBe(true)
  })

  it('la fusion de deux appareils garde le badge, sans dépasser la quantité', () => {
    const a = { owned: { [c.key]: { card: c, qty: 2, price: null, addedAt: 1, scanned: 0 } }, followed: [] }
    const b = { owned: { [c.key]: { card: c, qty: 1, price: null, addedAt: 2, scanned: 1 } }, followed: [] }
    const m = mergeStates(a, b).owned[c.key]
    expect(m.qty).toBe(2)
    expect(m.scanned).toBe(1)
    const big = { owned: { [c.key]: { card: c, qty: 1, price: null, addedAt: 2, scanned: 3 } }, followed: [] }
    expect(mergeStates(a, big).owned[c.key].scanned).toBe(2)
  })

  it('baisser la quantité dans Toutes mes cartes ne laisse pas plus de scannés que d’exemplaires', () => {
    addCard(c, null, undefined, { scanned: true })
    addCard(c, null, undefined, { scanned: true })
    setQty(c.key, 1)
    expect(own().scanned).toBe(1)
  })

  it('vendre des exemplaires ne laisse pas plus de scannés que d’exemplaires', () => {
    addCard(c, null, undefined, { scanned: true })
    addCard(c, null, undefined, { scanned: true })
    sellCard(c.key, 1, 10, 0)
    expect(own().qty).toBe(1)
    expect(own().scanned).toBe(1)
  })

  it('importer un fichier garde le badge déjà gagné', () => {
    addCard(c, null, undefined, { scanned: true })
    importCards([{ card: c, price: null, qty: 2, buy: null, grade: null }])
    expect(own().qty).toBe(3)
    expect(own().scanned).toBe(1)
  })

  it('sait si l’exemplaire qu’on va retirer est un scanné (pour le remettre avec Annuler)', () => {
    addCard(c, null, undefined, { scanned: true })
    expect(nextRemovedIsScanned(own())).toBe(true)
    addCard(c, null)
    expect(nextRemovedIsScanned(own())).toBe(false)
  })
})
