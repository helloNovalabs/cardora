import type { Place } from './eye'

/** Où est la carte ? On cherche ses quatre bords : droits, d'accord entre eux, aux proportions 63 × 88, et vus sur toute leur longueur.
 *  Les rainures d'un parquet ou le motif d'un tapis n'y suffisent pas. `g` : une petite image grise (une centaine de points de large). */
interface Side { p: number; s: number; share: number; force: number }
const RATIO = 63 / 88, N = 10

export function locate(g: Uint8Array, w: number, h: number, keep = 1, strict = false, tilted = false): Place[] {
  // `tilted` : photo prise de biais, les bords opposés ne sont plus parallèles
  const skew = tilted ? 0.3 : 0.08, turn = tilted ? 7 : 4
  const at = (x: number, y: number) => g[(y < 0 ? 0 : y >= h ? h - 1 : y) * w + (x < 0 ? 0 : x >= w ? w - 1 : x)]
  const jx = (x: number, y: number) => (at(x + 1, y) + at(x + 2, y) - at(x - 1, y) - at(x - 2, y)) / 2, jy = (y: number, x: number) => (at(x, y + 1) + at(x, y + 2) - at(x, y - 1) - at(x, y - 2)) / 2
  /** Une ligne coupée en tronçons : la part où la lumière saute dans le même sens. Une ligne qui passe à un point près compte aussi. */
  const test = (jump: (p: number, k: number) => number, p: number, s: number, mid: number, a: number, b: number, parts: number) => {
    let pos = 0, neg = 0, sum = 0
    for (let n = 0; n < parts; n++) {
      let m = 0, c = 0
      for (let k = Math.round(a + (b - a) * n / parts), e = a + (b - a) * (n + 1) / parts; k < e; k++) { m += jump(Math.round(p + s * (k - mid)), k); c++ }
      m /= c || 1; sum += m
      if (m > 6) pos++; else if (m < -6) neg++
    }
    return { share: Math.max(pos, neg) / parts, force: Math.abs(sum) / parts }
  }
  /** Les lignes les plus nettes d'un côté, vues sur le milieu de la carte */
  const lines = (jump: (p: number, k: number) => number, from: number, to: number, len: number): Side[] => {
    const all: Side[] = []
    for (let p = Math.round(from); p <= to; p++) {
      let best: Side | null = null
      for (let t = -turn; t <= turn; t++) { const s = t * 0.035, r = test(jump, p, s, len / 2, len * 0.34, len * 0.66, 6); if (!best || r.share > best.share || (r.share === best.share && r.force > best.force)) best = { p, s, ...r } }
      if (best!.share > 0.66) all.push(best!)
    }
    all.sort((a, b) => b.share * Math.min(40, b.force) - a.share * Math.min(40, a.force))
    const out: Side[] = []
    for (const x of all) if (out.length < 9 && !out.some(o => Math.abs(o.p - x.p) < 2)) out.push(x)
    return out
  }
  const L = lines(jx, 2, w * 0.42, h), R = lines(jx, w * 0.58, w - 3, h), T = lines(jy, 2, h * 0.42, w), B = lines(jy, h * 0.58, h - 3, w)
  const found: { score: number; at: Place }[] = []
  for (const l of L) for (const r of R) {
    const W = r.p - l.p
    if (W < w * 0.36 || Math.abs(l.s - r.s) > skew) continue
    for (const t of T) for (const b of B) {
      const H = b.p - t.p, a = (t.s + b.s - l.s - r.s) / 4
      if (Math.abs(W / H - RATIO) > (tilted ? 0.1 : 0.06) || Math.abs(t.s - b.s) > skew || Math.abs(t.s + b.s + l.s + r.s) > 0.16) continue
      const y0 = t.p + H * 0.08, y1 = b.p - H * 0.08, x0 = l.p + W * 0.1, x1 = r.p - W * 0.1
      const v = [test(jx, l.p, l.s, h / 2, y0, y1, N), test(jx, r.p, r.s, h / 2, y0, y1, N), test(jy, t.p, t.s, w / 2, x0, x1, N), test(jy, b.p, b.s, w / 2, x0, x1, N)]
      const s = v.map(x => x.share).sort((x, y) => x - y)
      if (strict ? s[0] < 0.9 || s[1] < 1 : s[0] < 0.7 || s[1] < 0.9) continue
      const score = s[0] + s[1] + s[2] + s[3] + v.reduce((n, x) => n + Math.min(30, x.force), 0) / 120 + W / w
      found.push({ score: score - Math.abs(l.s - r.s) - Math.abs(t.s - b.s), at: { cx: (l.p + r.p) / 2 + 0.5, cy: (t.p + b.p) / 2 + 0.5, w: W, h: H, a } })
    }
  }
  // Plusieurs rectangles l'un dans l'autre (bord de la carte, cadre imprimé, pochette) : les meilleurs, bien différents
  const out: Place[] = []
  for (const { at: p } of found.sort((x, y) => y.score - x.score)) {
    if (out.length >= keep) break
    if (!out.some(o => Math.hypot(o.cx - p.cx, o.cy - p.cy) < w * 0.035 && Math.abs(o.w - p.w) < w * 0.045)) out.push(p)
  }
  return out
}

/** Une carte petite, décalée ou prise de biais dans une grande photo : on cherche ses bords partout, à plusieurs tailles.
 *  `cut` rend un morceau de la photo en gris, à la taille demandée. Les places rendues sont dans les pixels de la photo, les plus nettes d'abord. */
export function locateFar(W: number, H: number, cut: (x: number, y: number, w: number, h: number, tw: number, th: number) => Uint8Array, keep = 5): Place[] {
  const all: { at: Place; score: number }[] = [], T = 84, U = 112
  for (const k of [0.95, 0.72, 0.52, 0.38]) {
    // Une fenêtre un peu plus grande que la carte cherchée
    const h = Math.min(H, W * 4 / 3) * k * 1.12, w = h * T / U, nx = Math.max(1, Math.ceil((W - w) / (w * 0.22)) + 1), ny = Math.max(1, Math.ceil((H - h) / (h * 0.18)) + 1)
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const x = nx > 1 ? (W - w) * i / (nx - 1) : (W - w) / 2, y = ny > 1 ? (H - h) * j / (ny - 1) : (H - h) / 2, g = cut(x, y, w, h, T, U), e = w / T
      for (const p of locate(g, T, U, 2, false, true)) {
        if (p.w < T * 0.55) continue
        all.push({ at: { cx: x + p.cx * e, cy: y + p.cy * e, w: p.w * e, h: p.h * e, a: p.a }, score: sharp(g, T, U, p) + k * 0.15 })
      }
    }
  }
  const out: Place[] = []
  for (const { at: p } of all.sort((a, b) => b.score - a.score)) {
    if (out.length >= keep) break
    if (!out.some(o => Math.hypot(o.cx - p.cx, o.cy - p.cy) < o.w * 0.12 && Math.abs(o.w - p.w) < o.w * 0.14)) out.push(p)
  }
  return out
}
/** Combien il y a de détails à l'intérieur : une carte est imprimée partout, un morceau de table est vide */
function sharp(g: Uint8Array, w: number, h: number, p: Place): number {
  let s = 0, n = 0
  for (let y = Math.max(1, Math.round(p.cy - p.h * 0.42)); y < Math.min(h - 1, p.cy + p.h * 0.42); y++) for (let x = Math.max(1, Math.round(p.cx - p.w * 0.42)); x < Math.min(w - 1, p.cx + p.w * 0.42); x++) { s += Math.min(40, Math.abs(g[y * w + x + 1] - g[y * w + x - 1])) + Math.min(40, Math.abs(g[(y + 1) * w + x] - g[(y - 1) * w + x])); n++ }
  return n ? Math.min(1, s / n / 24) : 0
}
