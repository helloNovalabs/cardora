import { expect, it } from 'vitest'
import { locateFar } from './locate'

/** Une photo de 640 × 480 : une petite carte, à droite, sur une table unie */
const W = 640, H = 480, card = { x: 380, y: 210, w: 158, h: 220 }
const dot = (x: number, y: number, on: boolean) => { const u = x - card.x, v = y - card.y; return on && u >= 0 && v >= 0 && u < card.w && v < card.h ? (u < 6 || v < 6 || u > card.w - 7 || v > card.h - 7 ? 225 : 90 + ((u >> 3) * 31 + (v >> 3) * 57) % 120) : 40 }
const cut = (on: boolean) => (x: number, y: number, w: number, h: number, tw: number, th: number) => Uint8Array.from({ length: tw * th }, (_, i) => dot(Math.floor(x + (i % tw + 0.5) * w / tw), Math.floor(y + (Math.floor(i / tw) + 0.5) * h / th), on))

it('trouve une petite carte loin du centre de la photo', () => {
  const p = locateFar(W, H, cut(true))[0]
  expect(Math.abs(p.cx - (card.x + card.w / 2))).toBeLessThan(12)
  expect(Math.abs(p.cy - (card.y + card.h / 2))).toBeLessThan(12)
  expect(Math.abs(p.w - card.w)).toBeLessThan(18)
})
it('ne voit pas de carte sur une table vide', () => { expect(locateFar(W, H, cut(false))).toEqual([]) })
