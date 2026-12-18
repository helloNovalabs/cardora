import { describe, expect, it } from 'vitest'
import { stock, type DayPt } from './stock'
import type { Price } from './types'

const now = Date.parse('2026-12-18T12:00:00Z')
const day = (n: number) => new Date(now - n * 864e5).toISOString().slice(0, 10)
const E = (value: number, extra: Partial<Price> = {}): Price => ({ value, currency: 'EUR', source: 't', ...extra })

describe('chiffres bourse d’une carte', () => {
  it('variations tirées des relevés', () => {
    const pts: DayPt[] = [{ d: day(90), v: 5 }, { d: day(30), v: 8 }, { d: day(7), v: 9 }, { d: day(1), v: 10 }]
    const s = stock(pts, E(10), now)
    expect(s.ch.d1).toBe(0)
    expect(s.ch.d7).toBeCloseTo(11.11, 1)
    expect(s.ch.d30).toBe(25)
    expect(s.ch.d90).toBe(100)
    expect(s.ch.y1).toBeNull()
    expect(s.high).toBe(10)
    expect(s.low).toBe(5)
    expect(s.since).toBe(day(90))
  })
  it('sans relevés : les moyennes de la source', () => {
    const s = stock([], E(12, { avg1: 10, avg7: 10, avg30: 8 }), now)
    expect(s.ch.d1).toBeNull()
    expect(s.ch.d7).toBe(20)
    expect(s.ch.d30).toBe(50)
    expect(s.ch.d90).toBeNull()
    expect(s.high).toBe(12)
  })
  it('un relevé trop loin de la date voulue ne compte pas', () => {
    const s = stock([{ d: day(3), v: 5 }], E(10), now)
    expect(s.ch.d30).toBeNull()
    expect(s.ch.d90).toBeNull()
  })
})
