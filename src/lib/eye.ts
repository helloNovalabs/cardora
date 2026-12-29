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
export interface Hit { album: number; i: number; score: number; place: Place; /** Ajoutée parce qu'elle a la même image qu'une carte de la liste (autre édition) */ twin?: boolean }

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

/** Un gros reflet efface une partie de la carte : l'empreinte est faussée et la bonne carte n'est même plus dans la liste.
 *  Ici on repère les cases brûlées, et on ne compare que ce que le reste de la carte permet d'affirmer.
 *  Plus lent que `find` : seulement quand il n'a rien donné. Vide : pas de reflet sur cette image. */
const N = GW * GH, HAZE = 0.06
/** Les couleurs de chaque case, telles quelles */
function raw(px: Uint8ClampedArray | Uint8Array, W: number, H: number, p: Place): Float32Array {
  const cos = Math.cos(p.a), sin = Math.sin(p.a), S = 3, out = new Float32Array(DIM)
  for (let gy = 0, i = 0; gy < GH; gy++) for (let gx = 0; gx < GW; gx++, i++) for (let sy = 0; sy < S; sy++) for (let sx = 0; sx < S; sx++) {
    const u = ((gx + (sx + 0.5) / S) / GW - 0.5) * p.w, v = ((gy + (sy + 0.5) / S) / GH - 0.5) * p.h
    const x = Math.min(W - 1, Math.max(0, Math.round(p.cx + u * cos - v * sin - 0.5))), y = Math.min(H - 1, Math.max(0, Math.round(p.cy + u * sin + v * cos - 0.5))), k = (y * W + x) * 4
    out[i] += px[k] / 9; out[N + i] += px[k + 1] / 9; out[2 * N + i] += px[k + 2] / 9
  }
  return out
}
/** Pour chaque case, de 0 (on la croit) à 1 (blanche : l'impression a disparu) */
export function glare(c: Float32Array): Float32Array {
  const l = new Float32Array(N), d = new Float32Array(N)
  for (let i = 0; i < N; i++) l[i] = 0.3 * c[i] + 0.59 * c[N + i] + 0.11 * c[2 * N + i]
  const top = l.slice().sort()[Math.floor(N * 0.98)] || 1
  for (let i = 0; i < N; i++) {
    const hi = Math.max(c[i], c[N + i], c[2 * N + i]), lo = Math.min(c[i], c[N + i], c[2 * N + i])
    d[i] = Math.min(1, Math.max(0, (l[i] / top - 0.6) / 0.25)) * Math.max(0, 1 - 1.5 * (hi - lo) / (hi + 1))
  }
  return d
}
/** L'empreinte des cases sûres, sans les autres */
function partial(c: Float32Array, d: Float32Array, lens: Lens): Float64Array {
  const g = new Float32Array(DIM), m = [0, 0, 0], y = new Float64Array(lens.K)
  let sum = 0, s = 0
  for (let i = 0; i < N; i++) { const l = 0.299 * c[i] + 0.587 * c[N + i] + 0.114 * c[2 * N + i], w = 1 - d[i]; g[i] = l; g[N + i] = c[2 * N + i] - l; g[2 * N + i] = c[i] - l; sum += w; for (let k = 0; k < 3; k++) m[k] += w * g[k * N + i] }
  for (let i = 0; i < N; i++) { for (let k = 0; k < 3; k++) g[k * N + i] -= m[k] / sum; s += (1 - d[i]) * (g[i] ** 2 + 0.5 * (g[N + i] ** 2 + g[2 * N + i] ** 2)) }
  s = 32 / Math.sqrt(s / sum + 1e-3)
  for (let j = 0; j < DIM; j++) g[j] = (1 - d[j % N]) * (g[j] * s - lens.mean[j])
  for (let k = 0, o = 0; k < lens.K; k++) { let x = 0; for (let j = 0; j < DIM; j++, o++) x += lens.W[o] * g[j]; y[k] = x }
  return y
}
/** Ce que les cases perdues (et la moyenne, inconnue) peuvent changer à l'empreinte, sous forme triangulaire */
function unsure(d: Float32Array, { K, W }: Lens): Float64Array {
  const A = new Float64Array(K * K), col = new Float64Array(K)
  const add = (v: number) => { for (let a = 0; a < K; a++) { const x = col[a] * v; for (let b = 0; b <= a; b++) A[a * K + b] += x * col[b] } }
  for (let k = 0; k < K; k++) A[k * K + k] = 1
  for (let ch = 0; ch < 3; ch++) {
    for (let i = 0; i < N; i++) if (d[i] > 0.05) { for (let k = 0; k < K; k++) col[k] = W[k * DIM + ch * N + i]; add((ch ? 1000 : 4000) * d[i]) }
    for (let k = 0; k < K; k++) { let x = 0; for (let i = 0; i < N; i++) x += W[k * DIM + ch * N + i]; col[k] = x }
    add(ch ? 60 : 200)
  }
  for (let a = 0; a < K; a++) for (let c = 0; c <= a; c++) { let s = A[a * K + c]; for (let k = 0; k < c; k++) s -= A[a * K + k] * A[c * K + k]; A[a * K + c] = a === c ? Math.sqrt(s) : s / A[c * K + c] }
  return A
}
/** `v` sans ce qui est incertain, ramené à une longueur de 1 */
function sift(L: Float64Array, v: ArrayLike<number>, at: number, out: Float64Array): Float64Array {
  const K = out.length
  let m = 0
  for (let a = 0, r = 0; a < K; a++, r += K) { let s = v[at + a]; for (let k = 0; k < a; k++) s -= L[r + k] * out[k]; out[a] = s / L[r + a]; m += out[a] * out[a] }
  m = 1 / (Math.sqrt(m) || 1)
  for (let a = 0; a < K; a++) out[a] *= m
  return out
}
export function findGlare(px: Uint8ClampedArray | Uint8Array, W: number, H: number, at: Place, lens: Lens, albums: Album[], keep = 12): Hit[] {
  const K = lens.K, seen = glare(raw(px, W, H, at))
  const lost = seen.reduce((a, b) => a + b, 0) / N
  // Pas de reflet, ou presque plus rien à lire
  if (lost < HAZE || lost > 0.8) return []
  // Le cadrage bouge d'une case au plus : les cases perdues restent les mêmes, et le long calcul ne se fait qu'une fois
  const L = unsure(seen, lens)
  const z = new Float64Array(K), o = new Float64Array(K), q = new Float32Array(K), pool: Hit[] = [], PRE = 50
  const dot = () => { let x = 0; for (let k = 0; k < K; k++) x += z[k] * o[k]; return x }
  const look = (place: Place) => sift(L, partial(raw(px, W, H, place), seen, lens), 0, z)
  for (const s of [0.88, 0.94, 1]) for (const [dx, dy] of [[0, 0], [-0.04, 0], [0.04, 0], [0, -0.04], [0, 0.04]]) {
    const place = { cx: at.cx + dx * at.w, cy: at.cy + dy * at.h, w: at.w * s, h: at.h * s, a: at.a }
    look(place)
    for (let a = K - 1; a >= 0; a--) { let x = z[a]; for (let k = a + 1; k < K; k++) x -= L[k * K + a] * q[k]; q[a] = x / L[a * K + a] }
    // Un premier tri rapide, puis la vraie note pour les meilleures
    let few: { album: number; i: number; x: number }[] = [], bar = -1e9
    const trim = () => { few.sort((a, b) => b.x - a.x); few = few.slice(0, PRE); bar = few.length === PRE ? few[PRE - 1].x : -1e9 }
    albums.forEach(({ X, n }, album) => { const quick = lens.fast?.all(album, q); for (let i = 0, r = 0; i < n; i++, r += K) { let x = 0; if (quick) x = quick[i]; else for (let k = 0; k < K; k++) x += X[r + k] * q[k]; if (x > bar) { few.push({ album, i, x }); if (few.length > 4 * PRE) trim() } } })
    trim()
    for (const { album, i } of few) { sift(L, albums[album].X, i * K, o); pool.push({ album, i, score: dot(), place }) }
  }
  pool.sort((a, b) => b.score - a.score)
  const best = new Map<string, Hit>()
  for (const h of pool) { const k = h.album + ':' + h.i; if (!best.has(k)) best.set(k, h); if (best.size >= keep) break }
  const out = [...best.values()]
  // Le cadrage des trois premières est affiné : c'est lui qui sert de départ à la comparaison de près
  for (let n = 0; n < Math.min(3, out.length); n++) for (const step of [0.02, 0.01]) for (const f of ['cx', 'cy', 'w', 'h', 'a'] as const) for (const sign of [-1, 1]) {
    const h = out[n], p = { ...h.place }
    p[f] += sign * step * (f === 'a' ? 1 : f === 'cx' || f === 'w' ? at.w : at.h)
    look(p); sift(L, albums[h.album].X, h.i * K, o)
    const score = dot()
    if (score > h.score) out[n] = { ...h, score, place: p }
  }
  out.sort((a, b) => b.score - a.score)
  // Leurs jumelles : la même image dans une autre édition. Elles n'ont pas le même prix, la comparaison de près doit les départager
  const twins = new Map<string, Hit>(), key = (h: { album: number; i: number }) => h.album + ':' + h.i, first: Hit[] = []
  for (const h of out) {
    if (first.length === 3) break
    if (twins.has(key(h))) continue
    first.push(h)
    const { X, n } = albums[h.album], me = Float32Array.from(X.subarray(h.i * K, h.i * K + K), v => v / 127), near: { i: number; x: number }[] = []
    for (let i = 0; i < n; i++) { const x = i === h.i ? 0 : against(X, i, me, K); if (x > 0.85) near.push({ i, x }) }
    // Notées au même cadrage que la première : sinon elles paraissent moins ressemblantes sans raison
    look(h.place)
    for (const { i } of near.sort((a, b) => b.x - a.x).slice(0, 12)) { const t: Hit = { album: h.album, i, score: 0, place: h.place, twin: true }; if (twins.has(key(t))) continue; sift(L, X, i * K, o); t.score = dot(); twins.set(key(t), t) }
  }
  return [...out.filter(h => !twins.has(key(h))), ...twins.values()]
}

/** À partir de là, deux empreintes viennent du même dessin (réédition dans une autre collection, autre langue) */
const SAME = 0.93
/** Les cartes d'un jeu qui ont le même dessin que l'empreinte `me`, elle comprise ; la plus ressemblante d'abord. */
export function sameDrawing(X: Int8Array, me: ArrayLike<number>): { i: number; score: number }[] {
  const K = me.length, out: { i: number; score: number }[] = []
  for (let i = 0, o = 0; o + K <= X.length; i++, o += K) { let s = 0; for (let k = 0; k < K; k++) s += X[o + k] * me[k]; if ((s /= 127 * 127) > SAME) out.push({ i, score: s }) }
  return out.sort((a, b) => b.score - a.score)
}
