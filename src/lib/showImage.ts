import { imgLarge, picFallback, picInLang } from './games'
import type { Card } from './types'

/** Une photo que le navigateur accepte de redessiner : certains sites le refusent, on passe alors par notre propre adresse. */
const open = (u: string) => u
  .replace(/^https:\/\/cards\.lorcast\.io\//, '/photo/lorcast/')
  .replace(/^https:\/\/images\.ygoprodeck\.com\//, '/photo/ygo/')
const load = (src: string) => new Promise<HTMLImageElement | null>(ok => {
  if (!src) { ok(null); return }
  const i = new Image()
  const stop = window.setTimeout(() => ok(null), 12000)
  i.crossOrigin = 'anonymous'
  i.onload = () => { window.clearTimeout(stop); ok(i) }
  i.onerror = () => { window.clearTimeout(stop); ok(null) }
  // Adresse à part : la photo déjà en mémoire, prise sans autorisation, serait refusée
  const u = open(src)
  i.src = u + (u.includes('?') ? '&' : '?') + 'image=1'
})
async function photo(c: Card) {
  const card = { ...c, image: picInLang(c) }
  return (await load(imgLarge(card))) ?? (await load(card.image)) ?? load(await picFallback(card))
}

/** L'image de la vitrine (1080 × 1350, le format des publications), avec les couleurs de la plus belle carte en fond. */
export async function showImage({ title, cards, prices }: { title: string; cards: Card[]; prices: (string | null)[] }): Promise<Blob> {
  const W = 1080, H = 1350
  const c = document.createElement('canvas'); c.width = W; c.height = H
  const x = c.getContext('2d')!
  const font = getComputedStyle(document.body).fontFamily
  const pics = await Promise.all(cards.map(photo))
  await document.fonts?.ready
  x.fillStyle = '#F6F6F4'; x.fillRect(0, 0, W, H)
  // Le fond : la première carte réduite à quelques points puis agrandie, donc très floue partout (Safari ne connaît pas le flou des images)
  const main = pics.find(Boolean)
  if (main) {
    const t = document.createElement('canvas'); t.width = 6; t.height = 8
    const m = t.getContext('2d')!
    m.drawImage(main, 0, 0, 6, 8)
    // Une carte sombre donnerait un fond gris : on garde ses teintes, en clair
    const px = m.getImageData(0, 0, 6, 8), d = px.data
    for (let i = 0; i < d.length; i += 4) { const k = 255 / Math.max(40, d[i], d[i + 1], d[i + 2]); for (let j = 0; j < 3; j++) d[i + j] = Math.min(255, d[i + j] * k) }
    m.putImageData(px, 0, 0)
    x.globalAlpha = 0.5; x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high'
    x.drawImage(t, 0, 0, W, H); x.globalAlpha = 1
  }
  const n = cards.length, cols = n === 1 ? 1 : n <= 4 ? 2 : 3, rows = Math.ceil(n / cols)
  const show = prices.some(Boolean), top = 170, bottom = 90, gap = 26, label = show ? 46 : 0
  const h = Math.min((H - top - bottom - gap * (rows - 1)) / rows - label, ((W - 120 - gap * (cols - 1)) / cols) * (88 / 63)), w = h * (63 / 88)
  const y0 = top + (H - top - bottom - rows * (h + label) - gap * (rows - 1)) / 2
  x.fillStyle = '#111113'; x.textAlign = 'center'; x.textBaseline = 'middle'
  let size = 66
  do x.font = `800 ${size}px ${font}`; while (x.measureText(title).width > W - 140 && --size > 26)
  x.fillText(title, W / 2, 98)
  cards.forEach((card, i) => {
    const r = Math.floor(i / cols), inRow = Math.min(cols, n - r * cols)
    const px = W / 2 - (inRow * w + (inRow - 1) * gap) / 2 + (i % cols) * (w + gap), py = y0 + r * (h + label + gap)
    x.save()
    x.shadowColor = 'rgba(0,0,0,.28)'; x.shadowBlur = 30; x.shadowOffsetY = 14
    x.fillStyle = '#fff'; x.beginPath(); x.roundRect(px, py, w, h, w * 0.048); x.fill()
    x.restore()
    x.save(); x.beginPath(); x.roundRect(px, py, w, h, w * 0.048); x.clip()
    const p = pics[i]
    if (p) x.drawImage(p, px, py, w, h)
    else { x.fillStyle = '#111113'; x.font = `700 ${Math.round(w / 9)}px ${font}`; x.fillText(card.name, px + w / 2, py + h / 2, w - 24) }
    x.restore()
    if (prices[i]) { x.fillStyle = '#111113'; x.font = `800 30px ${font}`; x.fillText(prices[i]!, px + w / 2, py + h + 30) }
  })
  x.fillStyle = 'rgba(17,17,19,.62)'; x.font = `700 26px ${font}`; x.fillText('Cardora', W / 2, H - 42)
  return new Promise((ok, no) => c.toBlob(b => (b ? ok(b) : no(new Error('image'))), 'image/jpeg', 0.93))
}
