import { describe, expect, it } from 'vitest'
import { pruneCache, putSafe } from './cache'

/** Un stockage qui refuse au-delà de `max` caractères, comme sur un téléphone. */
function box(max: number): Storage {
  const m = new Map<string, string>()
  const size = () => [...m].reduce((n, [k, v]) => n + k.length + v.length, 0)
  return {
    get length() { return m.size }, key: i => [...m.keys()][i] ?? null, getItem: k => m.get(k) ?? null, removeItem: k => { m.delete(k) }, clear: () => m.clear(),
    setItem: (k, v) => { const old = m.get(k); m.set(k, v); if (size() > max) { if (old == null) m.delete(k); else m.set(k, old); throw new Error('QuotaExceededError') } },
  }
}
const fiche = (t: number, n: number) => JSON.stringify({ t, d: 'x'.repeat(n) })

describe('place sur l’appareil', () => {
  it('retire les fiches les plus anciennes, jamais la collection', () => {
    const b = box(1e9)
    b.setItem('cardora', 'c'.repeat(500))
    b.setItem('cardora-cache:b', fiche(2, 100)); b.setItem('cardora-cache:a', fiche(1, 100)); b.setItem('cardora-cache:c', fiche(3, 100))
    pruneCache(300, b)
    expect(b.getItem('cardora-cache:a')).toBeNull()
    expect(b.getItem('cardora-cache:c')).not.toBeNull()
    expect(b.getItem('cardora')).toHaveLength(500)
  })
  it('la collection s’enregistre même quand les fiches ont tout pris', () => {
    const b = box(1000)
    for (let i = 0; i < 9; i++) b.setItem('cardora-cache:' + i, fiche(i, 60))
    expect(putSafe('cardora', 'c'.repeat(900), true, b)).toBe(true)
    expect(b.getItem('cardora')).toHaveLength(900)
  })
  it('dit non quand rien ne rentre', () => expect(putSafe('cardora', 'c'.repeat(5000), true, box(1000))).toBe(false))
})
