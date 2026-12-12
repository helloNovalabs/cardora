import { beforeEach, describe, expect, it } from 'vitest'
import { addCard, getState, isScanned, removeCard, replaceState, type Owned } from './store'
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
})
