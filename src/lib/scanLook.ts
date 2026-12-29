/** Reconnaître une carte sur une photo ou dans le cadre de la caméra, sans IA : l'œil d'abord, puis la comparaison de près.
 *  La carte peut être à l'endroit, à l'envers, couchée, petite ou de travers. */
import { ALIGNED, ALIGNED_FAR, fetchAhead, lookClose } from './closeUpClient'
import { byTongue, hunt, pickSeen, scout, seeCard, SURE, twinsOf, type Source, type Flat, type Seen } from './eyeClient'

/** En dessous, même de près, ce n'est aucune des cartes trouvées par l'œil */
export const WEAK = 0.55

/** `hits` : la bonne carte d'abord. `close` : comparée de près, et c'est bien elle. `other` : la même carte dans une autre langue. `seen` : tout ce que l'œil a vu.
 *  `kin` : les cartes du catalogue au même dessin que la première. */
export interface Look { hits: Seen[]; other: Seen[]; kin: Seen[]; close: boolean; sure: boolean; lang?: string; seen: Seen[] }
/** `ruled` : comparées de près, les cartes vues n'allaient pas. Il ne faut pas les proposer. */
export interface Answer { look: Look | null; seen: Seen[]; ruled: boolean }
export interface Frame { x: number; y: number; w: number; h: number }

/** L'œil a vu des cartes : on les compare de près. null : aucune ne va.
 *  `far` : la place a été cherchée dans toute la photo. `many` : combien de cartes essayer quand l'œil hésite. */
export async function judge(seen: Seen[], src: Flat, far = false, many?: number): Promise<{ look: Look | null; ruled: boolean }> {
  if (!far && !(seen[0]?.score >= WEAK)) return { look: null, ruled: false }
  const close = await lookClose(src.c, src.w, src.h, seen, far, many), good = !!close && close.ok >= (far ? ALIGNED_FAR : ALIGNED), ruled = !!close && !good
  // De près, ce n'est pas elle : on ne la propose jamais, même ressemblante (un tapis à motifs ressemble à une carte pour l'œil)
  if (!good && (far || ruled || seen[0].score < SURE)) return { look: null, ruled }
  const { main, other } = good ? { main: close.hits.slice(0, 8), other: [] } : byTongue(pickSeen(seen))
  // Pas comparée de près : le même dessin existe peut-être dans d'autres collections, on ne tranche pas à leur place
  const kin = main.length ? await twinsOf(main[0]) : []
  if (!good) for (const k of kin) if (k.game === main[0].game && main.length < 8 && !main.some(m => m.game === k.game && m.i === k.i)) main.push(k)
  return { look: main.length ? { hits: main, other, kin, close: good, sure: good ? close.sure : main.length === 1, lang: good ? close.lang : undefined, seen } : null, ruled }
}

/** L'image tournée de `deg` degrés (dans le sens des aiguilles d'une montre), tout entière */
export function turned(src: CanvasImageSource, w: number, h: number, deg: number): Flat {
  const a = deg * Math.PI / 180, cos = Math.abs(Math.cos(a)), sin = Math.abs(Math.sin(a)), c = document.createElement('canvas'), k = Math.min(1, 1800 / Math.max(w, h))
  c.width = Math.round((w * cos + h * sin) * k); c.height = Math.round((w * sin + h * cos) * k)
  const x = c.getContext('2d', { willReadFrequently: true })!
  x.imageSmoothingQuality = 'high'; x.translate(c.width / 2, c.height / 2); x.rotate(a); x.drawImage(src, -w * k / 2, -h * k / 2, w * k, h * k)
  return { c, w: c.width, h: c.height }
}
/** Le cadre, une fois l'image retournée (tête en bas) */
const flip = (f: Frame, w: number, h: number, k: number): Frame => ({ x: (w - f.x - f.w) * k, y: (h - f.y - f.h) * k, w: f.w * k, h: f.h * k })

/** La carte est peut-être à l'envers. Rend ce que l'œil y voit, et l'image retournée. */
export async function upsideDown(src: CanvasImageSource, w: number, h: number, frame: Frame | null, sizes?: number[]): Promise<{ seen: Seen[]; src: Flat }> {
  const t = turned(src, w, h, 180)
  return { seen: await seeCard(t.c, 0, 0, t.w, t.h, frame && flip(frame, w, h, t.w / w), sizes), src: t }
}

/** Une photo entière. `frame` : le cadre de la caméra, quand la photo en vient. `ms` : le temps pour chercher partout. */
export async function find(c: CanvasImageSource, w: number, h: number, frame: Frame | null, strict = false, ms = 6000): Promise<Answer> {
  const src: Flat = { c: c as HTMLCanvasElement, w, h }, sizes = [1, 1.2, 0.8]
  // Au-delà, on arrête : personne n'attend plus longtemps devant son téléphone, et l'IA prend le relais
  let limit = Date.now() + ms + 4000, late = () => Date.now() > limit
  let look: Look | null = null, best: Seen[] = [], ruled = false
  const answer = (): Answer => ({ look, seen: best, ruled: ruled && !look })
  const fits = async (l: Seen[], f: Flat, many?: number) => { const r = await judge(l, f, true, many); look = r.look; return !!r.look }
  const spin = (deg: number): Source => { const t = deg ? turned(c, w, h, deg) : src; return { ...t, places: scout(t.c, t.w, t.h) } }
  /** Regarde l'image entière. true : c'est trouvé */
  const whole = async (x: { seen: Seen[]; src: Flat }) => {
    if ((x.seen[0]?.score ?? 0) > (best[0]?.score ?? 0)) best = x.seen
    const r = await judge(x.seen, x.src)
    ruled ||= r.ruled
    look = r.look
    return !!look
  }
  // Les bords d'abord, sur la photo droite et couchée : une fois la carte remise à plat, l'œil est rapide et sûr
  const far = hunt([spin(0), spin(90)], fits, ms, limit)
  if (await far.go(2)) return answer()
  if (await whole({ seen: await seeCard(c, 0, 0, w, h, frame, sizes), src })) return answer()
  if (late()) return answer()
  // Très penchée : les meilleures places tout de suite, le reste à la fin
  const lean = strict ? null : hunt([spin(30), spin(-30)], fits, ms / 2, limit)
  if (await lean?.go(4)) return answer()
  if (late()) return answer()
  // Un gros reflet : on regarde encore les meilleures places, sans tenir compte de ce qu'il efface. Seule la comparaison de près décide
  const hazy = [{ seen: await seeCard(c, 0, 0, w, h, frame, [1], false, true), flat: src }, ...await far.hazy(8)].filter(x => x.seen.length).sort((a, b) => b.seen[0].score - a.seen[0].score)
  // Avec un reflet, l'IA a du mal elle aussi : ça vaut deux secondes de plus
  if (hazy.length) limit += 2000
  hazy.slice(0, 7).forEach(x => fetchAhead(x.seen.filter(s => !s.twin), 4))
  for (const x of hazy.slice(0, 7)) { if (late()) return answer(); if (await fits([...x.seen.filter(s => !s.twin).slice(0, 8), ...x.seen.filter(s => s.twin).slice(0, 12)], x.flat, 4)) return answer() }
  if (late()) return answer()
  if (await far.go() || late()) return answer()
  // Bords invisibles (carte sombre sur table sombre) : l'image entière, tête en bas puis couchée
  const ways = [await upsideDown(c, w, h, frame, sizes)]
  if (!strict) for (const deg of [90, 270]) { const t = turned(c, w, h, deg); ways.push({ seen: await seeCard(t.c, 0, 0, t.w, t.h, null), src: t }) }
  for (const x of ways.sort((a, b) => (b.seen[0]?.score ?? 0) - (a.seen[0]?.score ?? 0)).slice(0, 2)) if (await whole(x) || late()) return answer()
  await lean?.go()
  return answer()
}
