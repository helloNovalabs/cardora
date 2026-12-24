/** Le scan automatique : voir, sur l'appareil et sans IA, qu'une carte ou une boîte est posée dans le cadre et ne bouge plus. */
export interface Look { detail: number; edges: number }
export const LOOK_W = 72

/** Une image en gris (0 à 255) à partir des pixels du canvas. */
export function toGray(d: Uint8ClampedArray): Uint8Array {
  const g = new Uint8Array(d.length / 4)
  for (let i = 0; i < g.length; i++) g[i] = (d[i * 4] * 77 + d[i * 4 + 1] * 150 + d[i * 4 + 2] * 29) >> 8
  return g
}
/** La force des couleurs (gris : 0, couleur vive : 255) : une carte grise se détache d'un tapis jaune aussi clair qu'elle */
export function vivid(d: Uint8ClampedArray): Uint8Array {
  const g = new Uint8Array(d.length / 4)
  for (let i = 0, o = 0; i < g.length; i++, o += 4) g[i] = Math.max(d[o], d[o + 1], d[o + 2]) - Math.min(d[o], d[o + 1], d[o + 2])
  return g
}
/** De combien l'image a changé (0 : pareil, 255 : tout), sans compter une lumière qui varie d'un bloc. */
export function change(a: Uint8Array, b: Uint8Array): number {
  if (a.length !== b.length) return 255
  let ma = 0, mb = 0
  for (let i = 0; i < a.length; i++) { ma += a[i]; mb += b[i] }
  const off = (ma - mb) / a.length
  let s = 0
  for (let i = 0; i < a.length; i++) s += Math.abs(a[i] - b[i] - off)
  return s / a.length
}
/** `detail` : à quel point le centre est imprimé (une table nue est presque lisse).
 *  `edges` : combien de bords droits et longs on voit autour, de 0 à 4 (ceux de la carte ou de la boîte). */
export function look(g: Uint8Array, w: number, h: number): Look {
  const at = (x: number, y: number) => g[y * w + x]
  const x0 = Math.round(w * 0.25), x1 = Math.round(w * 0.75), y0 = Math.round(h * 0.25), y1 = Math.round(h * 0.75)
  let s = 0, n = 0
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { s += Math.abs(at(x + 1, y) - at(x - 1, y)) + Math.abs(at(x, y + 1) - at(x, y - 1)); n++ }
  // Un bord : sur presque toute la longueur, un saut de lumière au même endroit (à 2 points près, la carte peut pencher)
  const side = (from: number, to: number, len: number, jump: (p: number, k: number) => number) => {
    const a = Math.round(len * 0.25), b = Math.round(len * 0.75)
    let best = 0
    for (let p = Math.max(4, from); p < to - 2; p++) {
      let ok = 0
      for (let k = a; k < b; k++) if (Math.max(jump(p, k), jump(p - 1, k), jump(p + 1, k), jump(p - 2, k), jump(p + 2, k)) > 13) ok++
      best = Math.max(best, ok / (b - a))
    }
    return best > 0.78 ? 1 : 0
  }
  const jx = (x: number, y: number) => Math.abs(at(Math.min(w - 1, x + 1), y) - at(x - 1, y))
  const jy = (y: number, x: number) => Math.abs(at(x, Math.min(h - 1, y + 1)) - at(x, y - 1))
  return {
    detail: s / n,
    edges: side(2, Math.round(w * 0.3), h, jx) + side(Math.round(w * 0.7), w - 2, h, jx) + side(2, Math.round(h * 0.3), w, jy) + side(Math.round(h * 0.7), h - 2, w, jy),
  }
}

/** Y a-t-il un vrai rectangle dans le cadre ? Quatre bords droits, chacun plus clair ou plus foncé d'un même côté sur toute sa longueur.
 *  `look` compte aussi les rainures d'un parquet ou le grain d'un tapis (70 photos de sol sur 72 partaient, mesuré le 24/12/2026) ; ici, une seule.
 *  Rend sa largeur divisée par sa hauteur ; 0 : pas de rectangle. */
export function outline(g: Uint8Array, w: number, h: number): number {
  const at = (x: number, y: number) => g[Math.max(0, Math.min(h - 1, y)) * w + Math.max(0, Math.min(w - 1, x))], N = 10
  const line = (from: number, to: number, len: number, a: number, b: number, jump: (p: number, k: number) => number) => {
    let share = 0, force = 0, p0 = 0
    for (let p = from; p <= to; p++) for (let t = -4; t <= 4; t++) {
      let pos = 0, neg = 0, sum = 0
      for (let n = 0; n < N; n++) {
        let m = 0, c = 0
        for (let k = Math.round(a + (b - a) * n / N); k < a + (b - a) * (n + 1) / N; k++) { m += jump(Math.round(p + t * (k / len - 0.5)), k); c++ }
        m /= c || 1; sum += m
        if (m > 7) pos++; else if (m < -7) neg++
      }
      const s = Math.max(pos, neg) / N, f = Math.abs(sum) / N
      if (s > share || (s === share && f > force)) { share = s; force = f; p0 = p }
    }
    return { share, p: p0 }
  }
  const jx = (x: number, y: number) => (at(x + 1, y) + at(x + 2, y) - at(x - 1, y) - at(x - 2, y)) / 2, jy = (y: number, x: number) => (at(x, y + 1) + at(x, y + 2) - at(x, y - 1) - at(x, y - 2)) / 2
  const W3 = Math.floor(w * 0.3), W7 = Math.floor(w * 0.7), H3 = Math.floor(h * 0.3), H7 = Math.floor(h * 0.7)
  const l = line(3, W3, h, h * 0.22, h * 0.78, jx), r = line(W7, w - 4, h, h * 0.22, h * 0.78, jx), t = line(3, H3, w, w * 0.24, w * 0.76, jy), b = line(H7, h - 4, w, w * 0.24, w * 0.76, jy)
  const sides = [l, r, t, b].map(x => x.share).sort((x, y) => x - y)
  return sides[0] >= 0.8 && sides[1] >= 0.9 ? (r.p - l.p) / (b.p - t.p) : 0
}

/** Décide quand prendre la photo. On lui donne une image environ toutes les 90 ms. */
export class AutoShutter {
  private prev: Uint8Array | null = null
  private done: Uint8Array | null = null
  private still = 0
  /** De 0 à 1 : où on en est avant la photo (le trait qui fait le tour du cadre) */
  progress = 0
  /** L'objet déjà scanné est toujours là, au même endroit */
  same = false
  /** Même objet que la dernière fois : on ne le rescanne pas tant qu'il n'a pas bougé. */
  keep(g: Uint8Array | null) { this.done = g; this.still = 0 }
  last() { return this.prev }
  /** 'none' : rien dans le cadre ; 'seen' : vu, il faut encore un instant ; 'shoot' : maintenant */
  see(g: Uint8Array, w: number, h: number): 'none' | 'seen' | 'shoot' {
    this.progress = 0; this.same = false
    const moved = this.prev ? change(g, this.prev) : 255
    this.prev = g
    if (this.done) { if (change(g, this.done) < 14) { this.same = true; return 'none' } this.done = null }
    const l = look(g, w, h)
    if (l.detail < 9) { this.still = 0; return 'none' }
    this.still = moved < 9 ? this.still + 1 : 0
    // Les bords se voient : 0,3 s sans bouger suffisent. Carte noire sur table noire : on attend 0,7 s, avec une image bien remplie
    if (l.edges < 2 && l.detail <= 16) return 'none'
    const need = l.edges >= 3 ? 3 : l.edges === 2 ? 6 : 8
    this.progress = Math.min(1, this.still / need)
    return this.still >= need ? 'shoot' : 'seen'
  }
}
