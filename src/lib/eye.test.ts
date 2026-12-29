import { describe, expect, it } from 'vitest'
import { DIM, cells, find, type Album, type Lens, sameDrawing } from './eye'
import { pickSeen, settle, shareOut } from './eyeClient'
import { fastEye } from './eyeFast'
import type { Card } from './types'

/** Des « cartes » de taches de couleur, dessinées dans une image avec de la table autour */
const W = 160, H = 224, K = 64
const art = (seed: number) => {
  let r = seed * 7919 + 13
  const rnd = () => ((r = (r * 48271) % 2147483647) / 2147483647)
  const spots = Array.from({ length: 14 }, () => ({ x: rnd(), y: rnd(), s: 0.08 + rnd() * 0.2, c: [rnd() * 255, rnd() * 255, rnd() * 255] }))
  return (u: number, v: number) => { let c = [120, 120, 120]; for (const p of spots) if (Math.hypot(u - p.x, (v - p.y) * 1.4) < p.s) c = p.c; return c }
}
const photo = (seed: number, o: { dx?: number; dy?: number; size?: number; a?: number; light?: number } = {}) => {
  const { dx = 0, dy = 0, size = 1, a = 0, light = 1 } = o, f = art(seed), w = (W / 1.28) * size, h = (H / 1.28) * size, px = new Uint8ClampedArray(W * H * 4)
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const X = x - W / 2 - dx, Y = y - H / 2 - dy, u = (X * Math.cos(a) + Y * Math.sin(a)) / w + 0.5, v = (-X * Math.sin(a) + Y * Math.cos(a)) / h + 0.5
    const c = u >= 0 && u <= 1 && v >= 0 && v <= 1 ? f(u, v) : [185, 141, 94]
    for (let k = 0; k < 3; k++) px[(y * W + x) * 4 + k] = c[k] * light + 8
  }
  return px
}
const at = { cx: W / 2, cy: H / 2, w: W / 1.28, h: H / 1.28, a: 0 }
// Une lentille au hasard suffit pour l'essai : la vraie est apprise sur les vraies cartes
let q = 5; const rnd = () => ((q = (q * 48271) % 2147483647) / 2147483647) - 0.5
const lens: Lens = { K, W: Float32Array.from({ length: K * DIM }, rnd), mean: new Float32Array(DIM) }
const N = 150, album: Album = { game: 'essai', n: N, X: new Int8Array(N * K) }
for (let i = 0; i < N; i++) {
  const c = cells(photo(i + 1), W, H, at), v = Array.from({ length: K }, (_, k) => { let s = 0; for (let j = 0; j < DIM; j++) s += lens.W[k * DIM + j] * c[j] * 32; return s }), n = Math.hypot(...v)
  v.forEach((x, k) => { album.X[i * K + k] = Math.round((x / n) * 127) })
}

describe('reconnaître une carte à son image', () => {
  it('retrouve la bonne carte, même décalée, penchée ou dans une lumière faible', () => {
    for (const s of [1, 40, 77, 149]) {
      const hit = find(photo(s, { dx: 5, dy: -4, a: 0.04, size: 0.95, light: 0.6 }), W, H, at, lens, [album])
      expect(hit[0].i).toBe(s - 1)
      expect(hit[0].score).toBeGreaterThan(0.9)
    }
  })
  it('le calcul rapide trouve les mêmes cartes, avec les mêmes notes', () => {
    const fast = fastEye(lens)
    expect(fast).not.toBeNull()
    fast!.add(album.X)
    for (const s of [3, 58, 120]) {
      const p = photo(s, { dx: 3, a: 0.03, light: 0.7 }), a = find(p, W, H, at, lens, [album]), b = find(p, W, H, at, { ...lens, fast }, [album])
      expect(b[0].i).toBe(a[0].i)
      expect(b[0].score).toBeCloseTo(a[0].score, 3)
    }
  })
  it('n’est pas sûr devant une carte inconnue', () => {
    expect(find(photo(900), W, H, at, lens, [album])[0]?.score ?? 0).toBeLessThan(0.74)
  })
  it('garde toutes les cartes à la même image, et le numéro lu choisit', () => {
    const h = (i: number, score: number) => ({ game: 'pokemon', i, score })
    expect(pickSeen([h(1, 0.93), h(2, 0.91), h(3, 0.7)]).map(x => x.i)).toEqual([1, 2])
    expect(pickSeen([h(1, 0.6)])).toEqual([])
    const c = (id: string, number: string, setId: string) => ({ id, number, setId, key: id, game: 'pokemon', name: 'Pikachu', image: '' }) as Card
    const two = [c('a', '25', 's1'), c('b', '58', 's2')]
    expect(settle('58/102', two)?.id).toBe('b')
    expect(settle('99', two)).toBeNull()
    expect(settle('25', [two[0], c('d', '25', 's3')])).toBeNull()
  })
})

describe('le partage du travail', () => {
  it('chaque jeu va à un seul ouvrier, les parts sont proches et les premiers jeux restent devant', () => {
    const parts = shareOut([['pokemon', 20], ['onepiece', 7], ['swu', 9], ['magic', 50], ['fab', 11]], 2)
    expect(parts.flat().sort()).toEqual(['fab', 'magic', 'onepiece', 'pokemon', 'swu'])
    expect(parts).toContainEqual(['magic'])
    expect(parts.find(p => p.length > 1)![0]).toBe('pokemon')
  })
  it('jamais d’ouvrier sans travail', () => expect(shareOut([['pokemon', 1]], 3)).toEqual([['pokemon']]))
})
it('le même dessin dans une autre collection est retrouvé, pas une carte différente', () => {
  const K = 96, X = new Int8Array(K * 3), unit = (f: (k: number) => number) => { const v = Array.from({ length: K }, (_, k) => f(k)), n = Math.hypot(...v); return v.map(x => Math.round(x / n * 127)) }
  X.set(unit(k => Math.sin(k)), 0); X.set(unit(k => Math.sin(k) + 0.1 * Math.cos(3 * k)), K); X.set(unit(k => Math.cos(2 * k)), 2 * K)
  expect(sameDrawing(X, X.subarray(0, K)).map(x => x.i)).toEqual([0, 1])
})
