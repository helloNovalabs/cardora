import { expect, it } from 'vitest'
import { locateFar } from './locate'

/** Une photo de 640 × 480 : une petite carte, à droite, sur une table unie */
const W = 640, H = 480, card = { x: 380, y: 210, w: 158, h: 220 }
const dot = (x: number, y: number, on: boolean) => { const u = x - card.x, v = y - card.y; return on && u >= 0 && v >= 0 && u < card.w && v < card.h ? (u < 6 || v < 6 || u > card.w - 7 || v > card.h - 7 ? 225 : 90 + ((u >> 3) * 31 + (v >> 3) * 57) % 120) : 40 }
const photo = (on: boolean) => Uint8Array.from({ length: W * H }, (_, i) => dot(i % W, Math.floor(i / W), on))

it('trouve une petite carte loin du centre de la photo', () => {
  const p = locateFar([photo(true)], W, H)[0]
  expect(Math.abs(p.cx - (card.x + card.w / 2))).toBeLessThan(12)
  expect(Math.abs(p.cy - (card.y + card.h / 2))).toBeLessThan(12)
  expect(Math.abs(p.w - card.w)).toBeLessThan(18)
})
it('ne voit pas de carte sur une table vide', () => { expect(locateFar([photo(false)], W, H)).toEqual([]) })
it('trouve les quatre coins d’une carte prise de biais', () => {
  // Plus large en bas qu'en haut, comme une carte posée devant soi
  const top = 60, low = 430, l = (y: number) => 190 - (y - top) * 0.1, r = (y: number) => 420 + (y - top) * 0.2
  const g = Uint8Array.from({ length: W * H }, (_, i) => { const x = i % W, y = Math.floor(i / W); if (y < top || y >= low || x < l(y) || x >= r(y)) return 40; const u = (x - l(y)) / (r(y) - l(y)), v = (y - top) / (low - top); return u < 0.04 || u > 0.96 || v < 0.03 || v > 0.97 ? 225 : 90 + (Math.floor(u * 20) * 31 + Math.floor(v * 28) * 57) % 120 })
  const q = locateFar([g], W, H)[0].quad!, want = [l(top), top, r(top), top, r(low), low, l(low), low]
  q.forEach((v, i) => expect(Math.abs(v - want[i])).toBeLessThan(16))
})
