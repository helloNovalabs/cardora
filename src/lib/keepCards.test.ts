import { describe, expect, it } from 'vitest'
import { shouldRemind, thingsOf } from './keepCards'
import type { State } from './store'

const DAY = 864e5, now = 1_800_000_000_000
describe('rappel « crée un compte »', () => {
  it('attend 3 cartes, ou un objet scellé', () => {
    expect(shouldRemind({ cards: 0, sealed: 0 }, null, now)).toBe(false)
    expect(shouldRemind({ cards: 2, sealed: 0 }, null, now)).toBe(false)
    expect(shouldRemind({ cards: 3, sealed: 0 }, null, now)).toBe(true)
    expect(shouldRemind({ cards: 0, sealed: 1 }, null, now)).toBe(true)
  })
  it('se tait un mois après avoir été fermé', () => {
    const closed = { at: now, n: 5 }
    expect(shouldRemind({ cards: 6, sealed: 0 }, closed, now + 29 * DAY)).toBe(false)
    expect(shouldRemind({ cards: 6, sealed: 0 }, closed, now + 31 * DAY)).toBe(true)
  })
  it('revient plus tôt si la collection a doublé', () => {
    expect(shouldRemind({ cards: 14, sealed: 0 }, { at: now, n: 5 }, now)).toBe(false)
    expect(shouldRemind({ cards: 15, sealed: 0 }, { at: now, n: 5 }, now)).toBe(true)
    expect(shouldRemind({ cards: 150, sealed: 0 }, { at: now, n: 100 }, now)).toBe(false)
    expect(shouldRemind({ cards: 190, sealed: 10 }, { at: now, n: 100 }, now)).toBe(true)
  })
  it('compte les exemplaires et le scellé', () => {
    expect(thingsOf({ owned: { a: { qty: 2 }, b: { qty: 1 } }, followed: [], sealed: [{ qty: 4 }] } as unknown as State)).toEqual({ cards: 3, sealed: 4 })
  })
})
