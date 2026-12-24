/** Regarder une carte de près : quand plusieurs cartes ont le même dessin (réédition, autre langue), la photo est comparée
 *  aux vraies images de chacune, morceau par morceau. Seuls comptent les endroits où elles diffèrent : le nom, le texte,
 *  et en bas le numéro avec le petit code de l'extension. Un reflet cache les mêmes morceaux pour toutes : il ne fausse rien. */
import type { Place } from './eye'

/** Taille à laquelle on compare : le petit code du bas y reste lisible */
export const CW = 600, CH = 838
/** Une image en gris */
export interface Gray { px: Float32Array; w: number; h: number }
/** Passe d'un point de la carte (0 à CW, 0 à CH) à un point de la photo : 8 nombres, la perspective comprise */
export type Fit = number[]

export function gray(d: Uint8ClampedArray | Uint8Array, w: number, h: number): Gray {
  const px = new Float32Array(w * h)
  for (let i = 0; i < px.length; i++) px[i] = d[i * 4] * 0.299 + d[i * 4 + 1] * 0.587 + d[i * 4 + 2] * 0.114
  return { px, w, h }
}
/** `k` : combien de pixels de la grande photo pour un pixel de l'image où la place a été trouvée */
export function fitOf(p: Place, k: number): Fit {
  const c = Math.cos(p.a), s = Math.sin(p.a), a = p.w * k / CW, b = p.h * k / CH
  return [a * c, -b * s, p.cx * k - a * c * CW / 2 + b * s * CH / 2, a * s, b * c, p.cy * k - a * s * CW / 2 - b * c * CH / 2, 0, 0]
}
/** La même chose à partir des quatre coins de la carte (x, y, depuis le haut à gauche, dans le sens des aiguilles d'une montre), vue de biais */
export function quadFit(q: number[]): Fit | null {
  const A: number[][] = [], b: number[] = []
  ;[[0, 0], [1, 0], [1, 1], [0, 1]].forEach(([x, y], i) => { const u = q[i * 2], v = q[i * 2 + 1]; A.push([x, y, 1, 0, 0, 0, -u * x, -u * y], [0, 0, 0, x, y, 1, -v * x, -v * y]); b.push(u, v) })
  const f = solve(A, b)
  return f && [f[0] / CW, f[1] / CH, f[2], f[3] / CW, f[4] / CH, f[5], f[6] / CW, f[7] / CH]
}
/** La carte remise à plat, en couleur, avec un bord de `m` pixels autour. `d` : les pixels de la photo */
export function straighten(d: Uint8ClampedArray, w: number, h: number, f: Fit, cw: number, ch: number, m: number): Uint8ClampedArray<ArrayBuffer> {
  const W = cw + 2 * m, H = ch + 2 * m, out = new Uint8ClampedArray(W * H * 4)
  for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i += 4) {
    const X = (x + 0.5 - m) * CW / cw, Y = (y + 0.5 - m) * CH / ch, z = 1 / (f[6] * X + f[7] * Y + 1)
    const u = Math.min(w - 1.001, Math.max(0, (f[0] * X + f[1] * Y + f[2]) * z - 0.5)), v = Math.min(h - 1.001, Math.max(0, (f[3] * X + f[4] * Y + f[5]) * z - 0.5))
    const a = u | 0, b = v | 0, p = u - a, q = v - b, o = (b * w + a) * 4, n = o + w * 4
    for (let c = 0; c < 3; c++) out[i + c] = (d[o + c] * (1 - p) + d[o + 4 + c] * p) * (1 - q) + (d[n + c] * (1 - p) + d[n + 4 + c] * p) * q
    out[i + 3] = 255
  }
  return out
}
/** La carte redressée, telle qu'elle est imprimée, à la taille w × h */
export function flatten(g: Gray, f: Fit, w: number, h: number): Gray {
  const px = new Float32Array(w * h), sx = CW / w, sy = CH / h
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
    const X = (x + 0.5) * sx, Y = (y + 0.5) * sy, z = 1 / (f[6] * X + f[7] * Y + 1)
    const u = Math.min(g.w - 1.001, Math.max(0, (f[0] * X + f[1] * Y + f[2]) * z - 0.5)), v = Math.min(g.h - 1.001, Math.max(0, (f[3] * X + f[4] * Y + f[5]) * z - 0.5))
    const a = u | 0, b = v | 0, p = u - a, q = v - b, o = b * g.w + a
    px[i] = (g.px[o] * (1 - p) + g.px[o + 1] * p) * (1 - q) + (g.px[o + g.w] * (1 - p) + g.px[o + g.w + 1] * p) * q
  }
  return { px, w, h }
}
/** À quel point deux morceaux se ressemblent (-1 à 1), sans compter la lumière ni le contraste. `flat` : morceau sans détail. */
function like(a: Gray, ax: number, ay: number, b: Gray, bx: number, by: number, w: number, h: number): number {
  if (ax < 0 || ay < 0 || ax + w > a.w || ay + h > a.h || bx < 0 || by < 0 || bx + w > b.w || by + h > b.h) return -1
  let sa = 0, sb = 0, aa = 0, bb = 0, ab = 0
  for (let y = 0; y < h; y++) { let i = (ay + y) * a.w + ax, j = (by + y) * b.w + bx; for (let x = 0; x < w; x++, i++, j++) { const p = a.px[i], q = b.px[j]; sa += p; sb += q; aa += p * p; bb += q * q; ab += p * q } }
  const n = w * h, va = aa - sa * sa / n, vb = bb - sb * sb / n
  return va < n * 4 || vb < n * 4 ? 0 : (ab - sa * sb / n) / Math.sqrt(va * vb)
}
/** Le meilleur accord d'un morceau de `a` dans `b`, à `r` pixels près */
function slide(a: Gray, x: number, y: number, w: number, h: number, b: Gray, r: number, step = 1): { s: number; dx: number; dy: number } {
  let best = { s: -1, dx: 0, dy: 0 }
  for (let dy = -r; dy <= r; dy += step) for (let dx = -r; dx <= r; dx += step) { const s = like(a, x, y, b, x + dx, y + dy, w, h); if (s > best.s) best = { s, dx, dy } }
  return best
}
function solve(A: number[][], b: number[]): number[] | null {
  const n = b.length
  for (let i = 0; i < n; i++) {
    let p = i; for (let k = i + 1; k < n; k++) if (Math.abs(A[k][i]) > Math.abs(A[p][i])) p = k
    if (Math.abs(A[p][i]) < 1e-12) return null
    ;[A[i], A[p]] = [A[p], A[i]]; [b[i], b[p]] = [b[p], b[i]]
    for (let k = i + 1; k < n; k++) { const m = A[k][i] / A[i][i]; if (m) { for (let j = i; j < n; j++) A[k][j] -= m * A[i][j]; b[k] -= m * b[i] } }
  }
  const x = Array<number>(n).fill(0)
  for (let i = n - 1; i >= 0; i--) { let s = b[i]; for (let j = i + 1; j < n; j++) s -= A[i][j] * x[j]; x[i] = s / A[i][i] }
  return x
}
/** Le redressement qui envoie les points de la carte sur ceux de la photo ; les points aberrants sont écartés. */
function homography(pts: { x: number; y: number; u: number; v: number }[], near: number): Fit | null {
  let use = pts, f: Fit | null = null
  for (let turn = 0; turn < 5; turn++) {
    if (use.length < 8) return null
    // Échelles ramenées autour de 1, pour que le calcul reste juste
    const S = CH, U = Math.max(...use.map(p => Math.max(p.u, p.v))) || 1
    const A = Array.from({ length: 8 }, () => Array<number>(8).fill(0)), B = Array<number>(8).fill(0)
    const add = (r: number[], t: number) => { for (let i = 0; i < 8; i++) { B[i] += r[i] * t; for (let j = 0; j < 8; j++) A[i][j] += r[i] * r[j] } }
    for (const p of use) { const x = p.x / S, y = p.y / S, u = p.u / U, v = p.v / U; add([x, y, 1, 0, 0, 0, -u * x, -u * y], u); add([0, 0, 0, x, y, 1, -v * x, -v * y], v) }
    for (let i = 6; i < 8; i++) A[i][i] += 1e-4 * use.length
    const h = solve(A, B)
    if (!h) return f
    f = [h[0] * U / S, h[1] * U / S, h[2] * U, h[3] * U / S, h[4] * U / S, h[5] * U, h[6] / S, h[7] / S]
    const g = f, off = (p: typeof pts[0]) => { const z = 1 / (g[6] * p.x + g[7] * p.y + 1); return Math.hypot((g[0] * p.x + g[1] * p.y + g[2]) * z - p.u, (g[3] * p.x + g[4] * p.y + g[5]) * z - p.v) }
    const d = use.map(off).sort((a, b) => a - b), lim = Math.max(near, d[d.length >> 1] * 2.5)
    const kept = pts.filter(p => off(p) <= lim)
    if (kept.length === use.length && turn > 0) break
    use = kept
  }
  return use.length >= 8 ? f : null
}
/** Cale la photo sur une image de la carte, au pixel près : d'abord en petit et de loin, puis en grand (sauf `quick`). */
export function align(photo: Gray, start: Fit, ref: Gray, rough = true, quick = false): { fit: Fit; ok: number } {
  let fit = start, ok = 0
  for (const [k, tile, r] of [[4, 24, 7], [2, 28, 6], [1, 40, 5]] as const) {
    if ((k === 4 && !rough) || (k === 1 && quick)) continue
    const w = CW / k, h = Math.round(CH / k), a = shrink(ref, w, h), b = flatten(photo, fit, w, h), pts: { x: number; y: number; u: number; v: number }[] = []
    let seen = 0
    const step = k === 1 ? 56 : Math.round(tile * 0.8)
    for (let y = r + 1; y + tile + r < h; y += step) for (let x = r + 1; x + tile + r < w; x += step) {
      seen++
      const m = slide(a, x, y, tile, tile, b, r)
      if (m.s < 0.55 || Math.abs(m.dx) === r || Math.abs(m.dy) === r) continue
      const X = (x + tile / 2) * k, Y = (y + tile / 2) * k, P = X + m.dx * k, Q = Y + m.dy * k, z = 1 / (fit[6] * P + fit[7] * Q + 1)
      pts.push({ x: X, y: Y, u: (fit[0] * P + fit[1] * Q + fit[2]) * z, v: (fit[3] * P + fit[4] * Q + fit[5]) * z })
    }
    const f = homography(pts, 1.5 * k * start[0])
    ok = pts.length / seen
    if (f) fit = f
  }
  return { fit, ok }
}
/** Réduit une image (moyenne des pixels) */
export function shrink(g: Gray, w: number, h: number): Gray {
  if (g.w === w && g.h === h) return g
  const px = new Float32Array(w * h), kx = g.w / w, ky = g.h / h
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
    const x0 = Math.floor(x * kx), x1 = Math.max(x0 + 1, Math.min(g.w, Math.floor((x + 1) * kx))), y0 = Math.floor(y * ky), y1 = Math.max(y0 + 1, Math.min(g.h, Math.floor((y + 1) * ky)))
    let s = 0; for (let v = y0; v < y1; v++) for (let u = x0; u < x1; u++) s += g.px[v * g.w + u]
    px[i] = s / ((x1 - x0) * (y1 - y0))
  }
  return { px, w, h }
}
const TW = 44, TH = 20
/** Le poids d'un symbole présent sur une seule des deux cartes */
const MARK = 3
/** Les morceaux où deux images diffèrent, avec leur poids (de 0 : pareils, à 1 : rien à voir) */
const TILES: [number, number][] = []
for (let y = 10; y + TH + 10 <= CH; y += TH / 2) for (let x = 12; x + TW + 10 <= CW; x += TW / 2) TILES.push([x, y])
/** Combien l'image varie dans ce morceau (0 : uni) */
function spread(g: Gray, x: number, y: number): number {
  let s = 0, ss = 0
  for (let v = y; v < y + TH; v++) for (let u = x, i = v * g.w + x; u < x + TW; u++, i++) { s += g.px[i]; ss += g.px[i] * g.px[i] }
  const n = TW * TH
  return Math.sqrt(Math.max(0, ss / n - (s / n) ** 2))
}
/** Un reflet tout blanc efface l'impression : l'endroit a l'air vide sans l'être */
function burnt(g: Gray, x: number, y: number): boolean {
  let s = 0
  for (let v = y; v < y + TH; v += 2) for (let u = x; u < x + TW; u += 2) s += g.px[v * g.w + u]
  return s / (TW * TH / 4) > 236
}
/** `cards` : la photo calée sur chacune des images (les images du catalogue n'ont pas toutes le même bord). Compare la carte redressée à chaque image. Pour deux images, seuls les morceaux où elles diffèrent comptent.
 *  Rend, pour chacune, son avance sur la plus proche des autres (négative : une autre va mieux). */
export function judgePrints(cards: Gray[], refs: Gray[]): number[] {
  const ink = refs.map(r => TILES.map(([x, y]) => spread(r, x, y))), plain = ink.map(l => l.map(v => v < 8)), memo = refs.map(() => new Map<number, number>())
  // Sur une reverse, le petit code du bas est imprimé en négatif : le contraire exact compte presque autant
  const score = (r: number, t: number) => { let v = memo[r].get(t); if (v == null) { const [x, y] = TILES[t]; v = fits(refs[r], x, y, cards[r]); memo[r].set(t, v) } return v }
  const lead = refs.map(() => Infinity)
  for (let i = 0; i < refs.length; i++) for (let j = i + 1; j < refs.length; j++) {
    let sum = 0, n = 0
    TILES.forEach(([x, y], t) => {
      // Un morceau vide sur une des images (le symbole de Base Set 2, absent du Set de base). Vu nettement sur la photo : c'est la carte qui l'a.
      // Photo vide au même endroit : c'est l'autre. Entre les deux (le motif brillant d'une reverse, un reflet) : on ne conclut rien.
      const si = ink[i][t], sj = ink[j][t]
      if (Math.max(si, sj) > 28 && Math.min(si, sj) < 0.4 * Math.max(si, sj) && Math.min(si, sj) < 16) {
        const [has, not] = si > sj ? [i, j] : [j, i]
        // L'image d'à côté a le même détail, un peu décalé : ce n'est pas un symbole en plus
        if (slide(refs[has], x, y, TW, TH, refs[not], 8, 2).s > 0.45) return
        const v = score(has, t), seen = Math.max(spread(cards[has], x, y), spread(cards[not], x, y))
        const d = v > 0.7 ? 1 : seen < 0.26 * ink[has][t] && !burnt(cards[has], x, y) ? -1 : 0
        if (d) { sum += (has === i ? d : -d) * MARK; n += MARK }
        return
      }
      if (plain[i][t] || plain[j][t]) return
      const alike = like(refs[i], x, y, refs[j], x, y, TW, TH)
      if (alike > 0.8) return
      const near = slide(refs[i], x, y, TW, TH, refs[j], 4, 2).s
      if (near > 0.8) return
      const a = score(i, t), b = score(j, t), top = Math.max(a, b)
      // Un morceau illisible pour les deux (reflet, pochette) ne dit rien
      if (top < 0.4) return
      const k = (0.8 - Math.max(0, near)) * top
      sum += (a - b) * k; n += k
    })
    const d = sum / (n + 1.5)
    lead[i] = Math.min(lead[i], d); lead[j] = Math.min(lead[j], -d)
  }
  return lead
}
/** Un morceau de l'image, retrouvé sur la photo à 4 pixels près (de 2 en 2, puis au pixel) */
function fits(ref: Gray, x: number, y: number, card: Gray): number {
  let s = 0, at = [0, 0]
  const test = (dx: number, dy: number) => { const v = like(ref, x, y, card, x + dx, y + dy, TW, TH), a = v < 0 ? -v * 0.9 : v; if (a > s) { s = a; at = [dx, dy] } }
  for (let dy = -4; dy <= 4; dy += 2) for (let dx = -4; dx <= 4; dx += 2) test(dx, dy)
  const [cx, cy] = at
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (dx || dy) test(cx + dx, cy + dy)
  return s
}
/** Le Set de base n'a pas de symbole ; Base Set 2 en a un, à droite sous le dessin. Rend ce que la photo montre à cet endroit,
 *  par rapport à l'image de Base Set 2 : près de 0, rien (Set de base) ; près de 1, le symbole. null : illisible (reflet). */
export function symbolSeen(card: Gray, two: Gray): number | null {
  let a = 0, b = 0, n = 0
  for (const y of [456, 468]) for (const x of [508, 520]) { if (burnt(card, x, y)) return null; a += spread(card, x, y); b += spread(two, x, y); n++ }
  return n && b / n > 20 ? a / b : null
}
/** À quel point l'image est vraiment celle de la photo (0 à 1) : la moyenne des morceaux imprimés, nom et textes compris. */
export function sameness(card: Gray, ref: Gray): number {
  let sum = 0, n = 0
  for (let t = 0; t < TILES.length; t += 3) { const [x, y] = TILES[t]; if (like(ref, x, y, ref, x, y, TW, TH) > 0) { sum += fits(ref, x, y, card); n++ } }
  return n ? sum / n : 0
}
