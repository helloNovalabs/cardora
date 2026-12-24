import { describe, expect, it } from 'vitest'
import { align, CH, CW, fitOf, flatten, judgePrints, symbolSeen, type Fit, type Gray } from './closeUp'

/** Une carte imprimée : le même dessin partout, `name` change le bandeau du haut et `code` le coin du bas */
const card = (name: number, code: number, neg = false): Gray => {
  const px = new Float32Array(CW * CH)
  const noise = (s: number, x: number, y: number, k: number) => { const n = Math.sin(Math.floor(x / k) * 127.1 + Math.floor(y / k) * 311.7 + s * 74.7) * 43758.5453; return (n - Math.floor(n)) * 200 + 20 }
  for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) {
    const top = y > 30 && y < 80 && x > 60 && x < 360, low = y > 770 && y < 810 && x > 40 && x < 220
    const c = noise(code, x, y, 7)
    px[y * CW + x] = top ? noise(name, x, y, 9) : low ? (neg ? 240 - c : c) : noise(1, x, y, 23)
  }
  return { px, w: CW, h: CH } as Gray
}
/** Posée de travers dans une photo plus grande, un peu plus sombre */
const photo = (c: Gray, a: number, k: number): { g: Gray; fit: (dx: number) => Fit } => {
  const w = 700, h = 940, px = new Float32Array(w * h).fill(70), cos = Math.cos(a), sin = Math.sin(a)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const u = ((x - w / 2) * cos + (y - h / 2) * sin) / k + CW / 2, v = (-(x - w / 2) * sin + (y - h / 2) * cos) / k + CH / 2
    if (u >= 0 && v >= 0 && u < CW && v < CH) px[y * w + x] = c.px[Math.floor(v) * CW + Math.floor(u)] * 0.7 + 10
  }
  return { g: { px, w, h } as Gray, fit: dx => fitOf({ cx: w / 2 + dx, cy: h / 2 - dx, w: CW * k, h: CH * k, a: 0 }, 1) }
}
describe('regarder la carte de près', () => {
  const fr = card(2, 5), en = card(3, 5), again = card(2, 6)
  const p = photo(fr, 0.03, 0.95), a = align(p.g, p.fit(6), fr)
  it('recale une carte penchée, et refuse une autre carte', () => {
    expect(a.ok).toBeGreaterThan(0.5)
    const other = card(9, 9); for (let i = 0; i < other.px.length; i++) other.px[i] = (i * 7919 % 251)
    expect(align(p.g, p.fit(6), other).ok).toBeLessThan(0.3)
  })
  it('trouve la langue au nom, et l’extension au petit code du bas', () => {
    const flat = flatten(p.g, a.fit, CW, CH), lead = (l: Gray[]) => judgePrints(l.map(() => flat), l)
    const lang = lead([en, fr]), set = lead([again, fr])
    expect(lang[1]).toBeGreaterThan(0.06); expect(lang[0]).toBeLessThan(0)
    expect(set[1]).toBeGreaterThan(0.06); expect(set[0]).toBeLessThan(0)
  })
  it('lit aussi le petit code imprimé en négatif d’une reverse', () => {
    const q = photo(card(2, 5, true), 0.02, 0.95), b = align(q.g, q.fit(4), fr), flat = flatten(q.g, b.fit, CW, CH)
    expect(judgePrints([flat, flat], [again, fr])[1]).toBeGreaterThan(0)
  })
})

describe('Set de base ou Base Set 2', () => {
  const plain = card(2, 5); for (let y = 440; y < 500; y++) for (let x = 490; x < 580; x++) plain.px[y * CW + x] = 200
  const two = { ...plain, px: plain.px.slice() }; for (let y = 450; y < 490; y++) for (let x = 500; x < 570; x++) two.px[y * CW + x] = (x >> 2) % 2 ? 30 : 200
  const glare = { ...plain, px: plain.px.slice() }; for (let y = 440; y < 500; y++) for (let x = 490; x < 580; x++) glare.px[y * CW + x] = 252
  it('voit si le symbole est là, et ne dit rien sous un reflet', () => {
    expect(symbolSeen(plain, two)!).toBeLessThan(0.34)
    expect(symbolSeen(two, two)!).toBeGreaterThan(0.6)
    expect(symbolSeen(glare, two)).toBeNull()
  })
})
