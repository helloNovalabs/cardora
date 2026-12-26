import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { cells, DIM, findGlare, type Lens, type Place } from '../src/lib/eye'
import { fastEye } from '../src/lib/eyeFast'

const f = new Float32Array(new Uint8Array(readFileSync('public/empreintes/lens.bin')).buffer), K = 96
const lens: Lens = { K, mean: f.subarray(0, DIM), W: f.subarray(DIM) }
const W = 128, H = 179, whole: Place = { cx: W / 2, cy: H / 2, w: W, h: H, a: 0 }
/** Une fausse carte : des taches de couleur, toujours les mêmes pour un même numéro */
function card(n: number): Uint8Array {
  let s = n * 7919 + 13
  const rnd = () => { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648 }, px = new Uint8Array(W * H * 4).fill(70)
  for (let k = 0; k < 40; k++) {
    const x0 = rnd() * W, y0 = rnd() * H, r = 8 + rnd() * 26, c = [rnd() * 190, rnd() * 190, rnd() * 190]
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if ((x - x0) ** 2 + (y - y0) ** 2 < r * r) c.forEach((v, i) => { px[(y * W + x) * 4 + i] = v })
  }
  return px
}
const print = (px: Uint8Array) => {
  const c = cells(px, W, H, whole), v = Array.from({ length: K }, (_, k) => { let x = 0; for (let j = 0; j < DIM; j++) x += lens.W[k * DIM + j] * (c[j] * 32 - lens.mean[j]); return x }), m = Math.hypot(...v)
  return v.map(x => Math.round(x / m * 127))
}
/** Un reflet de fenêtre : un grand rectangle blanc */
const shine = (px: Uint8Array) => { const o = px.slice(); for (let y = 60; y < 130; y++) for (let x = 30; x < 95; x++) o.fill(250, (y * W + x) * 4, (y * W + x) * 4 + 3); return o }
const all = Array.from({ length: 200 }, (_, n) => card(n)), album = { game: 'x', n: all.length, X: Int8Array.from(all.flatMap(print)) }

test('une carte sous un gros reflet blanc est quand même retrouvée', () => {
  for (const n of [3, 77, 140, 199]) expect(findGlare(shine(all[n]), W, H, whole, lens, [album])[0].i).toBe(n)
})
test('sans reflet, ou toute blanche : rien à chercher', () => {
  const vivid = new Uint8Array(W * H * 4)
  for (let i = 0; i < W * H; i++) vivid.set(i % W < 64 ? [210, 40, 40, 255] : [40, 60, 210, 255], i * 4)
  expect(findGlare(vivid, W, H, whole, lens, [album])).toEqual([])
  expect(findGlare(new Uint8Array(W * H * 4).fill(250), W, H, whole, lens, [album])).toEqual([])
})
test('le calcul rapide donne la même réponse', () => {
  const fast = fastEye(lens)!
  fast.add(album.X)
  const a = findGlare(shine(all[42]), W, H, whole, lens, [album]), b = findGlare(shine(all[42]), W, H, whole, { ...lens, fast }, [album])
  expect(b[0].i).toBe(42)
  expect(b.slice(0, 3).map(h => h.i)).toEqual(a.slice(0, 3).map(h => h.i))
})
test('la même image dans une autre édition est proposée aussi', () => {
  const X = new Int8Array(album.X.length + K)
  X.set(album.X); X.set(album.X.subarray(77 * K, 78 * K), album.X.length)
  const hits = findGlare(shine(all[77]), W, H, whole, lens, [{ game: 'x', n: 201, X }], 1)
  expect(hits.map(h => h.i).sort((a, b) => a - b)).toEqual([77, 200])
})
