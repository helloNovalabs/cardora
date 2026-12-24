import type { Place } from './eye'

/** Où est la carte ? On cherche ses quatre bords : droits, d'accord entre eux, aux proportions 63 × 88, et vus sur toute leur longueur.
 *  Les rainures d'un parquet ou le motif d'un tapis n'y suffisent pas. `g` : une petite image grise (une centaine de points de large). */
interface Side { p: number; s: number; share: number; force: number }
const RATIO = 63 / 88, N = 10

export function locate(g: Uint8Array, w: number, h: number, keep = 1, strict = false, tilted = false): Place[] {
  // `tilted` : photo prise de biais, les bords opposés ne sont plus parallèles
  const skew = tilted ? 0.4 : 0.08, turn = tilted ? 8 : 4
  // Les sauts de lumière de toute l'image, calculés une fois : vers la droite, puis vers le bas (rangé par colonne)
  const jx = new Float32Array(w * h), jy = new Float32Array(w * h)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const r = y * w, c = (v: number) => g[r + (v < 0 ? 0 : v >= w ? w - 1 : v)], d = (v: number) => g[(v < 0 ? 0 : v >= h ? h - 1 : v) * w + x]
    jx[r + x] = (c(x + 1) + c(x + 2) - c(x - 1) - c(x - 2)) / 2
    jy[x * h + y] = (d(y + 1) + d(y + 2) - d(y - 1) - d(y - 2)) / 2
  }
  /** Une ligne coupée en tronçons : la part où la lumière saute dans le même sens. Une ligne qui passe à un point près compte aussi. */
  const test = (jump: Float32Array, p: number, s: number, mid: number, a: number, b: number, parts: number) => {
    const M = jump === jx ? w : h, K = jump === jx ? h : w
    let pos = 0, neg = 0, sum = 0
    for (let n = 0; n < parts; n++) {
      let m = 0, c = 0
      for (let k = Math.round(a + (b - a) * n / parts), e = a + (b - a) * (n + 1) / parts; k < e; k++) {
        const q = Math.floor(p + s * (k - mid) + 0.5), l = k < 0 ? 0 : k >= K ? K - 1 : k
        m += jump[l * M + (q < 0 ? 0 : q >= M ? M - 1 : q)]; c++
      }
      m /= c || 1; sum += m
      if (m > 6) pos++; else if (m < -6) neg++
    }
    return { share: Math.max(pos, neg) / parts, force: Math.abs(sum) / parts }
  }
  /** Les lignes les plus nettes d'un côté, vues sur le milieu de la carte */
  const lines = (jump: Float32Array, from: number, to: number, len: number): Side[] => {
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
  /** Le coin où un bord debout croise un bord couché */
  const cross = (v: Side, c: Side) => { const x = (v.p + v.s * (c.p - c.s * w / 2 - h / 2)) / (1 - v.s * c.s); return [x + 0.5, c.p + c.s * (x - w / 2) + 0.5] }
  const found: { score: number; at: Place }[] = []
  for (const l of L) for (const r of R) {
    const W = r.p - l.p
    if (W < w * 0.36 || Math.abs(l.s - r.s) > skew) continue
    for (const t of T) for (const b of B) {
      const H = b.p - t.p, a = (t.s + b.s - l.s - r.s) / 4
      if ((tilted ? W / H < 0.6 || W / H > 0.9 : Math.abs(W / H - RATIO) > 0.06) || Math.abs(t.s - b.s) > skew || Math.abs(t.s + b.s + l.s + r.s) > 0.16) continue
      const y0 = t.p + H * 0.08, y1 = b.p - H * 0.08, x0 = l.p + W * 0.1, x1 = r.p - W * 0.1
      const v = [test(jx, l.p, l.s, h / 2, y0, y1, N), test(jx, r.p, r.s, h / 2, y0, y1, N), test(jy, t.p, t.s, w / 2, x0, x1, N), test(jy, b.p, b.s, w / 2, x0, x1, N)]
      const s = v.map(x => x.share).sort((x, y) => x - y)
      if (strict ? s[0] < 0.9 || s[1] < 1 : s[0] < 0.7 || s[1] < 0.9) continue
      const score = s[0] + s[1] + s[2] + s[3] + v.reduce((n, x) => n + Math.min(30, x.force), 0) / 120 + W / w
      found.push({ score: score - Math.abs(l.s - r.s) - Math.abs(t.s - b.s), at: { cx: (l.p + r.p) / 2 + 0.5, cy: (t.p + b.p) / 2 + 0.5, w: W, h: H, a, ...(tilted ? { quad: [cross(l, t), cross(r, t), cross(r, b), cross(l, b)].flat() } : {}) } })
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

/** Une carte petite, décalée ou prise de biais dans une grande photo : on cherche ses bords partout, à plusieurs tailles, puis on garde
 *  les contours dont les quatre bords sont nets d'un coin à l'autre. `views` : la même photo vue de plusieurs façons (la lumière, puis la force des couleurs :
 *  une carte grise sur un tapis jaune ne se voit que là). Les meilleurs de chaque vue à tour de rôle. Places dans les pixels de la photo. */
export function locateFar(views: Uint8Array[], W: number, H: number, keep = 8): Place[] {
  const lists = views.map(g => search(g, W, H, keep)), out: Place[] = []
  for (let n = 0; n < keep; n++) for (const l of lists) if (l[n] && out.length < keep && !out.some(o => same(o, l[n]))) out.push(l[n])
  return out
}
/** Presque le même contour : un seul suffit */
const same = (o: Place, p: Place) => [0, 2, 4, 6].every(n => Math.hypot(o.quad![n] - p.quad![n], o.quad![n + 1] - p.quad![n + 1]) < o.w * 0.09)

function search(g: Uint8Array, W: number, H: number, keep: number): Place[] {
  const all: { at: Place; score: number }[] = [], T = 84, U = 112, cut = windows(g, W, H), done = new Set<string>()
  for (const k of [1.15, 0.92, 0.72, 0.52, 0.38]) {
    // Une fenêtre un peu plus grande que la carte cherchée
    const h = Math.min(H, W * 4 / 3) * k * 1.12, w = h * T / U, nx = Math.max(1, Math.ceil((W - w) / (w * 0.22)) + 1), ny = Math.max(1, Math.ceil((H - h) / (h * 0.18)) + 1)
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const x = nx > 1 ? (W - w) * i / (nx - 1) : (W - w) / 2, y = ny > 1 ? (H - h) * j / (ny - 1) : (H - h) / 2, e = w / T
      for (const p of locate(cut(x, y, w, h, T, U), T, U, 8, false, true)) {
        if (p.w < T * 0.5) continue
        const quad = p.quad!.map((v, n) => (n % 2 ? y : x) + v * e), key = quad.map(v => Math.round(v / 6)).join()
        if (done.has(key)) continue
        done.add(key)
        // Le cadre du dessin et les objets du décor ont aussi des bords nets : à netteté égale, le plus grand contour est la carte
        all.push({ at: { cx: x + p.cx * e, cy: y + p.cy * e, w: p.w * e, h: p.h * e, a: p.a, quad }, score: outline(g, W, H, quad) + 3 * Math.sqrt(p.w * e * p.h * e / (W * H)) })
      }
    }
  }
  const out: Place[] = []
  for (const { at: p } of all.sort((a, b) => b.score - a.score)) {
    if (out.length >= keep) break
    if (out.some(o => same(o, p))) continue
    // Trouvé dans une petite image, le contour est juste à quelques points près : on le recale sur la photo
    const q = { ...p, quad: snap(g, W, H, p.quad!) }
    if (!out.some(o => same(o, q))) out.push(q)
  }
  return out
}
/** Un bord entre deux points : la lumière saute-t-elle dans le même sens d'un bout à l'autre ? */
function edge(g: Uint8Array, w: number, h: number, ax: number, ay: number, bx: number, by: number): { share: number; force: number } {
  const at = (x: number, y: number) => g[Math.min(h - 1, Math.max(0, Math.floor(y))) * w + Math.min(w - 1, Math.max(0, Math.floor(x)))], N = 28
  const dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy) || 1, nx = -dy / len, ny = dx / len
  let pos = 0, neg = 0, sum = 0
  for (let i = 0; i < N; i++) {
    const u = 0.06 + 0.88 * i / (N - 1), x = ax + dx * u, y = ay + dy * u
    const d = (at(x + 1.5 * nx, y + 1.5 * ny) + at(x + 3 * nx, y + 3 * ny) - at(x - 1.5 * nx, y - 1.5 * ny) - at(x - 3 * nx, y - 3 * ny)) / 2
    sum += d; if (d > 9) pos++; else if (d < -9) neg++
  }
  return { share: Math.max(pos, neg) / N, force: Math.abs(sum) / N }
}
/** Les quatre bords sont-ils nets d'un coin à l'autre ? */
function outline(g: Uint8Array, w: number, h: number, q: number[]): number {
  const share: number[] = []
  let force = 0
  for (let s = 0; s < 4; s++) {
    const ax = q[s * 2], ay = q[s * 2 + 1], bx = q[(s * 2 + 2) % 8], by = q[(s * 2 + 3) % 8], len = Math.hypot(bx - ax, by - ay) || 1, nx = (ay - by) / len, ny = (bx - ax) / len
    let best = { share: 0, force: 0 }
    for (let t = -3; t <= 3; t++) { const r = edge(g, w, h, ax + nx * t, ay + ny * t, bx + nx * t, by + ny * t); if (r.share > best.share) best = r }
    share.push(best.share); force += Math.min(60, best.force) / 60
  }
  return share.reduce((a, b) => a + b) + 2 * Math.min(...share) + force * 0.25
}
/** Chaque bord glisse et pivote un peu, jusqu'à l'endroit le plus net (à netteté égale, vers l'extérieur : le liseré a aussi un bord intérieur) ; les coins sont là où les bords se croisent */
function snap(g: Uint8Array, w: number, h: number, q: number[]): number[] {
  const size = Math.hypot(q[2] - q[0], q[3] - q[1]), R = Math.max(4, Math.round(size * 0.09)), sides: number[][] = []
  for (let s = 0; s < 4; s++) {
    const ax = q[s * 2], ay = q[s * 2 + 1], bx = q[(s * 2 + 2) % 8], by = q[(s * 2 + 3) % 8], len = Math.hypot(bx - ax, by - ay) || 1, nx = (ay - by) / len, ny = (bx - ax) / len
    let best = [ax, ay, bx, by], top = -1
    for (let a = -R; a <= R; a += 2) for (let b = -R; b <= R; b += 2) {
      const l = [ax + nx * a, ay + ny * a, bx + nx * b, by + ny * b], r = edge(g, w, h, l[0], l[1], l[2], l[3]), v = r.share + Math.min(60, r.force) / 120 - (Math.abs(a) + Math.abs(b)) / R * 0.02 - (a + b) / R * 0.03
      if (v > top) { top = v; best = l }
    }
    sides.push(best)
  }
  const out: number[] = []
  for (let s = 0; s < 4; s++) {
    const [ax, ay, bx, by] = sides[(s + 3) % 4], [cx, cy, dx, dy] = sides[s], z = (bx - ax) * (dy - cy) - (by - ay) * (dx - cx)
    if (Math.abs(z) < 1) return q
    const t = ((cx - ax) * (dy - cy) - (cy - ay) * (dx - cx)) / z
    out.push(ax + (bx - ax) * t, ay + (by - ay) * t)
  }
  return out
}

/** Découpe des morceaux d'une image grise, à la taille voulue (moyenne des points, lue d'un coup dans un tableau de sommes) */
export function windows(g: Uint8Array, W: number, H: number) {
  const N = W + 1, sum = new Float64Array(N * (H + 1))
  for (let y = 0; y < H; y++) for (let x = 0, row = 0; x < W; x++) { row += g[y * W + x]; sum[(y + 1) * N + x + 1] = sum[y * N + x + 1] + row }
  return (x: number, y: number, w: number, h: number, tw: number, th: number) => {
    const out = new Uint8Array(tw * th), X = Array.from({ length: tw + 1 }, (_, i) => Math.min(W, Math.max(0, Math.round(x + w * i / tw))))
    for (let j = 0; j < th; j++) {
      const y0 = Math.min(H - 1, Math.max(0, Math.round(y + h * j / th))), y1 = Math.min(H, Math.max(y0 + 1, Math.round(y + h * (j + 1) / th)))
      for (let i = 0; i < tw; i++) { const x0 = Math.min(W - 1, X[i]), x1 = Math.max(x0 + 1, X[i + 1]); out[j * tw + i] = (sum[y1 * N + x1] - sum[y0 * N + x1] - sum[y1 * N + x0] + sum[y0 * N + x0]) / ((x1 - x0) * (y1 - y0)) }
    }
    return out
  }
}
