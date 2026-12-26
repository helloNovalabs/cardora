/** L'œil du scan : reconnaître une carte à son image, sur l'appareil, sans IA et sans lire de texte.
 *  Chaque carte du catalogue a une empreinte de quelques octets (public/empreintes, fabriquées par scripts/empreintes.mjs).
 *  On calcule celle de ce que voit la caméra, et on garde la plus proche. */

import type { Fast } from './eyeFast'

/** L'image est ramenée à une grille de 16 × 22 cases en couleur */
export const GW = 16, GH = 22, DIM = GW * GH * 3
/** Où est la carte dans l'image : son centre, sa taille (en pixels) et son angle (en radians) */
export interface Place { cx: number; cy: number; w: number; h: number; a: number; /** Prise de biais : ses quatre coins (x, y), en partant d'en haut à gauche, dans le sens des aiguilles d'une montre */ quad?: number[] }

/** Les couleurs moyennes de chaque case, sans ce qui vient de la lumière (moyenne et contraste retirés). */
export function cells(px: Uint8ClampedArray | Uint8Array, W: number, H: number, p: Place, out = new Float32Array(DIM)): Float32Array {
  const cos = Math.cos(p.a), sin = Math.sin(p.a), N = GW * GH, S = 3
  let my = 0, mb = 0, mr = 0
  for (let gy = 0, i = 0; gy < GH; gy++) for (let gx = 0; gx < GW; gx++, i++) {
    let r = 0, g = 0, b = 0
    for (let sy = 0; sy < S; sy++) for (let sx = 0; sx < S; sx++) {
      const u = ((gx + (sx + 0.5) / S) / GW - 0.5) * p.w, v = ((gy + (sy + 0.5) / S) / GH - 0.5) * p.h
      const x = Math.min(W - 1, Math.max(0, Math.round(p.cx + u * cos - v * sin - 0.5))), y = Math.min(H - 1, Math.max(0, Math.round(p.cy + u * sin + v * cos - 0.5)))
      const k = (y * W + x) * 4
      r += px[k]; g += px[k + 1]; b += px[k + 2]
    }
    const l = 0.299 * r + 0.587 * g + 0.114 * b
    out[i] = l; out[N + i] = b - l; out[2 * N + i] = r - l
    my += l; mb += b - l; mr += r - l
  }
  my /= N; mb /= N; mr /= N
  let s = 0
  for (let i = 0; i < N; i++) { out[i] -= my; out[N + i] -= mb; out[2 * N + i] -= mr; s += out[i] * out[i] + 0.5 * (out[N + i] ** 2 + out[2 * N + i] ** 2) }
  s = 1 / (Math.sqrt(s / N) + 1e-3)
  for (let i = 0; i < DIM; i++) out[i] *= s
  return out
}

/** Ce qui transforme une grille en empreinte : K directions, apprises pour séparer les cartes sans être gênées par le cadrage. */
export interface Lens { K: number; W: Float32Array; mean: Float32Array; /** Le calcul rapide, quand l'appareil le permet ; chaque jeu y est ajouté dans le même ordre que `albums` */ fast?: Fast | null }
/** Les empreintes d'un jeu : K octets par carte, à la suite */
export interface Album { game: string; n: number; X: Int8Array }
export interface Hit { album: number; i: number; score: number; place: Place }

function print(l: Lens, c: Float32Array, out: Float32Array) {
  let s = 0
  if (l.fast) { l.fast.print(c, out); for (let k = 0; k < l.K; k++) s += out[k] * out[k] }
  else for (let k = 0, o = 0; k < l.K; k++) { let x = 0; for (let j = 0; j < DIM; j++, o++) x += l.W[o] * (c[j] * 32 - l.mean[j]); out[k] = x; s += x * x }
  s = 1 / (Math.sqrt(s) || 1)
  for (let k = 0; k < l.K; k++) out[k] *= s
  return out
}
const against = (X: Int8Array, i: number, q: Float32Array, K: number) => { let x = 0; for (let k = 0, o = i * K; k < K; k++) x += X[o + k] * q[k]; return x / 127 }
/** Premier tri : sur 32 directions, on garde les 48 cartes les plus proches (avec 10, la bonne était souvent écartée trop tôt : mesuré le 23/12/2026) */
const FIRST = 32, SHORT = 48

/** Les cartes qui ressemblent le plus, de la plus proche à la moins proche. `at` : où la carte devrait être.
 *  On essaie plusieurs cadrages, puis on affine les meilleurs : la carte peut être un peu penchée, trop près ou décalée.
 *  `known` : la carte vient d'être remise à plat, elle n'est plus penchée. */
export function find(px: Uint8ClampedArray | Uint8Array, W: number, H: number, at: Place, lens: Lens, albums: Album[], keep = 12, known = false): Hit[] {
  const c = new Float32Array(DIM), q = new Float32Array(lens.K), pool: Hit[] = []
  const tries: Place[] = []
  for (const s of [0.86, 0.94, 1.02]) for (const dx of [-0.05, 0, 0.05]) for (const dy of [-0.05, 0, 0.05]) for (const a of known ? [0] : [-0.05, 0, 0.05]) {
    tries.push({ cx: at.cx + dx * at.w, cy: at.cy + dy * at.h, w: at.w * s, h: at.h * s, a: at.a + a })
  }
  for (const place of tries) {
    print(lens, cells(px, W, H, place, c), q)
    // Les meilleures au premier tri, puis notées en entier
    const best = new Float32Array(SHORT).fill(-1e9), who = new Int32Array(SHORT), where = new Uint8Array(SHORT)
    albums.forEach(({ X, n }, album) => {
      const quick = lens.fast?.sort(album, q)
      for (let i = 0, o = 0; i < n; i++, o += lens.K) {
        let x = 0
        if (quick) x = quick[i]; else for (let k = 0; k < FIRST; k++) x += X[o + k] * q[k]
        if (x <= best[SHORT - 1]) continue
        let j = SHORT - 1
        for (; j > 0 && best[j - 1] < x; j--) { best[j] = best[j - 1]; who[j] = who[j - 1]; where[j] = where[j - 1] }
        best[j] = x; who[j] = i; where[j] = album
      }
    })
    for (let j = 0; j < SHORT; j++) if (best[j] > -1e9) pool.push({ album: where[j], i: who[j], score: against(albums[where[j]].X, who[j], q, lens.K), place })
  }
  pool.sort((x, y) => y.score - x.score)
  const best = new Map<string, Hit>()
  for (const h of pool) { const k = h.album + ':' + h.i; if (!best.has(k)) best.set(k, h); if (best.size >= 10) break }
  const fine = [...best.values()].map(h => {
    let cur = h
    for (const step of [0.03, 0.014, 0.007]) for (let turn = 0; turn < 2; turn++) for (const f of ['cx', 'cy', 'w', 'h', 'a'] as const) for (const sign of [-1, 1]) {
      const p = { ...cur.place }
      p[f] += sign * step * (f === 'a' ? 1 : f === 'cx' || f === 'w' ? at.w : at.h)
      const score = against(albums[h.album].X, h.i, print(lens, cells(px, W, H, p, c), q), lens.K)
      if (score > cur.score) cur = { ...cur, score, place: p }
    }
    return cur
  }).sort((x, y) => y.score - x.score)
  // Au meilleur cadrage, toutes les cartes qui ont presque la même image (rééditions, autres versions)
  if (!fine.length) return []
  print(lens, cells(px, W, H, fine[0].place, c), q)
  const all: Hit[] = []
  albums.forEach((al, album) => { for (let i = 0; i < al.n; i++) { const score = against(al.X, i, q, lens.K); if (score > fine[0].score - 0.16) all.push({ album, i, score, place: fine[0].place }) } })
  return all.sort((x, y) => y.score - x.score).slice(0, keep)
}
