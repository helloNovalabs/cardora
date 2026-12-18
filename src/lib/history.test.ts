import { describe, expect, it, vi } from 'vitest'
vi.mock('./supabase', () => ({ supabase: {} }))
import { averages, type Pt } from './history'

const today = Date.parse('2026-12-18T12:00:00Z')
const day = (n: number) => new Date(today - n * 864e5).toISOString().slice(0, 10)
const pts = (n: number, v: (i: number) => number, cur = 'USD'): Pt[] => Array.from({ length: n }, (_, i) => ({ d: day(i), v: v(i), cur }))

describe('moyennes tirées des relevés du matin', () => {
  it('7 et 30 jours quand il y a assez de relevés', () => {
    const a = averages(pts(20, i => (i < 7 ? 10 : 20)), 'USD', today)
    expect(a.avg7).toBe(10)
    expect(a.avg30).toBe(Math.round(((7 * 10 + 13 * 20) / 20) * 100) / 100)
  })
  it('rien sur 30 jours avant 14 jours de relevés', () => {
    const a = averages(pts(10, () => 5), 'USD', today)
    expect(a.avg7).toBe(5)
    expect(a.avg30).toBeNull()
  })
  it('rien du tout avec 2 relevés', () => {
    expect(averages(pts(2, () => 5), 'USD', today)).toEqual({ avg7: null, avg30: null })
  })
  it('ignore les relevés dans une autre monnaie et ceux de plus de 31 jours', () => {
    const l = [...pts(20, () => 4), ...pts(20, () => 99, 'EUR'), { d: day(60), v: 1000, cur: 'USD' }]
    expect(averages(l, 'USD', today).avg30).toBe(4)
  })
})
