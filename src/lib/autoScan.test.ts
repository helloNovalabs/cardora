import { describe, expect, it } from 'vitest'
import { locate } from './locate'
import { AutoShutter, change, look, outline } from './autoScan'

const W = 72, H = 100
/** Une table (grain du capteur) et, si demandé, une carte imprimée posée dessus */
const scene = (card: boolean, seed: number, dx = 0) => {
  let r = seed * 7919 + 1
  const rnd = () => ((r = (r * 48271) % 2147483647) / 2147483647)
  const g = new Uint8Array(W * H)
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const inside = card && x > 12 + dx && x < 60 + dx && y > 14 && y < 86
    g[y * W + x] = (inside ? 40 + (((x - dx) * 37 + y * 53) % 5) * 35 : 180) + rnd() * 6
  }
  return g
}
const play = (s: AutoShutter, card: boolean, n: number, from = 0) => Array.from({ length: n }, (_, i) => s.see(scene(card, from + i), W, H))

describe('scan automatique', () => {
  it('voit les bords d’une carte, pas ceux d’une table nue', () => {
    expect(look(scene(true, 1), W, H).edges).toBe(4)
    expect(look(scene(false, 1), W, H)).toMatchObject({ edges: 0 })
    expect(change(scene(true, 1), scene(true, 2))).toBeLessThan(5)
  })
  it('ne part jamais sur une table vide', () => { expect(play(new AutoShutter(), false, 60)).not.toContain('shoot') })
  it('part en moins d’une demi-seconde quand la carte est immobile, pas quand elle bouge', () => {
    const at = play(new AutoShutter(), true, 10).indexOf('shoot')
    expect(at).toBeGreaterThan(1); expect(at).toBeLessThanOrEqual(5)
    const s = new AutoShutter()
    expect(Array.from({ length: 12 }, (_, i) => s.see(scene(true, i, (i % 2) * 7 - 3), W, H))).not.toContain('shoot')
  })
  it('ne rescanne pas la même carte, sauf si on la retire ou si on le demande', () => {
    const s = new AutoShutter()
    play(s, true, 6); s.keep(s.last())
    expect(play(s, true, 40, 50)).not.toContain('shoot')
    play(s, false, 4)
    expect(play(s, true, 10)).toContain('shoot')
    s.keep(s.last()); s.keep(null)
    expect(play(s, true, 10)).toContain('shoot')
  })
  it('reconnaît un vrai rectangle de carte, même un peu penché, pas un parquet ni un tapis', () => {
    const paint = (f: (x: number, y: number) => number) => Uint8Array.from({ length: W * H }, (_, i) => f(i % W, Math.floor(i / W)))
    const card = (a: number) => paint((x, y) => { const u = (x - 36) * Math.cos(a) + (y - 50) * Math.sin(a), v = (y - 50) * Math.cos(a) - (x - 36) * Math.sin(a); return Math.abs(u) < 26 && Math.abs(v) < 36.3 ? (Math.abs(u) < 22 && Math.abs(v) < 32 ? 200 - ((x * 7 + y * 3) % 40) : 210) : 90 + ((x * 5 + y * 11) % 9) })
    expect(outline(card(0), W, H)).toBeCloseTo(63 / 88, 1)
    for (const a of [0, 0.04, -0.07]) {
      const [p] = locate(card(a), W, H, 1, Math.abs(a) < 0.05)
      expect(Math.abs(p.cx - 36)).toBeLessThan(2); expect(Math.abs(p.cy - 50)).toBeLessThan(2.5); expect(Math.abs(p.w - 52)).toBeLessThan(4); expect(Math.abs(p.a - a)).toBeLessThan(0.06)
    }
    // Des planches (longues rainures), un tapis (motif serré), une table lisse
    expect(outline(paint((x, y) => (x % 18 < 1 ? 60 : 150 + ((x * 3 + y) % 7))), W, H)).toBe(0)
    expect(outline(paint((x, y) => ((x * x * 31 + y * y * 17 + x * y) % 97) * 2), W, H)).toBe(0)
    expect(outline(paint(() => 180), W, H)).toBe(0)
    expect(locate(paint((x, y) => (x % 18 < 1 ? 60 : 150 + ((x * 3 + y) % 7))), W, H)).toEqual([])
    expect(locate(paint(() => 180), W, H)).toEqual([])
  })
})
