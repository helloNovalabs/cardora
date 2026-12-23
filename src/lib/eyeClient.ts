import type { Card } from './types'
import type { Place } from './eye'
import { sameNumber } from './identify.ts'

/** Reconnaître une carte à son image : ce que le scan utilise d'abord. L'IA (api/scan.ts) ne sert que si l'œil hésite. */
export interface Seen { game: string; i: number; score: number }
type Shelf = { id: string; at?: string; cards: string[] }

/** À partir de là, c'est la bonne : aucune des 60 cartes inconnues montrées exprès n'est montée jusqu'ici (23/12/2026) */
export const SURE = 0.74
/** En dessous de SURE, une proposition « à vérifier » ; plus bas encore, on ne montre rien */
export const MAYBE = 0.64
/** Les cartes qui ont presque la même image (rééditions, autres versions) sont à moins de ça */
const NEAR = 0.05
/** Une ou plusieurs cartes possibles ; vide : pas reconnue */
export const pickSeen = (hits: Seen[], min = SURE): Seen[] => (hits[0]?.score >= min ? hits.filter(h => hits[0].score - h.score < NEAR).slice(0, 8) : [])

/** Les jeux sont répartis entre plusieurs ouvriers (un par cœur libre, 3 au plus) : chacun cherche dans les siens, on réunit les réponses. */
type Crew = { w: Worker; ready: number }
let crew: Crew[] = [], version = '', nextId = 1
const waiting = new Map<number, { left: number; hits: Seen[]; done: (h: Seen[]) => void }>(), shelves = new Map<string, Promise<Shelf[]>>()
const stop = () => { crew.forEach(c => c.w.terminate()); crew = []; waiting.forEach(x => x.done([])); waiting.clear() }

/** Partage les jeux pour que chaque ouvrier ait à peu près autant de cartes ; l'ordre demandé est gardé chez chacun. */
export function shareOut(games: [string, number][], n: number): string[][] {
  const parts = Array.from({ length: n }, () => ({ size: 0, games: [] as string[] }))
  for (const [g, size] of [...games].sort((a, b) => b[1] - a[1])) { const p = parts.reduce((a, b) => (b.size < a.size ? b : a)); p.size += size; p.games.push(g) }
  const rank = new Map(games.map(([g], i) => [g, i]))
  return parts.map(p => p.games.sort((a, b) => rank.get(a)! - rank.get(b)!)).filter(l => l.length)
}

/** Télécharge les empreintes (une fois, puis gardées sur l'appareil). `first` : les jeux à avoir tout de suite. */
export async function openEye(first: string[]): Promise<void> {
  if (opening || typeof Worker === 'undefined') return
  opening = true
  try {
    const idx = (await (await fetch('/empreintes/index.json', { cache: 'no-cache' })).json()) as { v: string; K: number; games: Record<string, number> }
    version = idx.v
    const games = [...new Set([...first.filter(g => g in idx.games), ...Object.keys(idx.games)])]
    const url = (f: string) => new URL(`/empreintes/${f}?v=${version}`, location.origin).href
    crew = shareOut(games.map(g => [g, idx.games[g]]), Math.max(1, Math.min(3, (navigator.hardwareConcurrency || 4) - 1))).map(mine => {
      const c: Crew = { w: new Worker(new URL('./eyeWorker.ts', import.meta.url), { type: 'module' }), ready: 0 }
      c.w.onmessage = (e: MessageEvent<{ ready?: string; failed?: boolean; id?: number; hits?: Seen[] }>) => {
        const m = e.data, x = m.id ? waiting.get(m.id) : undefined
        if (m.ready) c.ready++
        if (!x) return
        x.hits.push(...(m.hits ?? []))
        if (--x.left > 0) return
        waiting.delete(m.id!); x.done(x.hits.sort((a, b) => b.score - a.score).slice(0, 12))
      }
      c.w.onerror = () => { stop(); opening = false }
      c.w.postMessage({ load: { K: idx.K, url: url('lens.bin'), games: mine.map(g => ({ game: g, url: url(`${g}.bin`) })) } })
      return c
    })
  } catch { stop(); opening = false }
}
let opening = false
export const eyeOpen = () => crew.some(c => c.ready > 0)

/** `sizes` : la taille de la carte par rapport au cadre (1,2 : tenue trop près ; 0,8 : trop loin).
 *  Regarde une image. `frame` : le cadre, dans les mêmes pixels que la source. Sans cadre (photo choisie), on essaie plusieurs places. */
export function seeCard(src: CanvasImageSource, sx: number, sy: number, sw: number, sh: number, frame: { x: number; y: number; w: number; h: number } | null, sizes: number[] = [1]): Promise<Seen[]> {
  const on = crew.filter(c => c.ready > 0)
  if (!on.length) return Promise.resolve([])
  const W = 160, H = Math.max(40, Math.min(420, Math.round((sh / sw) * W)))
  const c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true })
  if (!x) return Promise.resolve([])
  // En deux fois : réduire d'un coup abîme l'image sur certains téléphones
  const mid = document.createElement('canvas')
  mid.width = W * 3; mid.height = H * 3
  const m = mid.getContext('2d')!
  m.imageSmoothingQuality = 'high'; m.drawImage(src, sx, sy, sw, sh, 0, 0, mid.width, mid.height)
  c.width = W; c.height = H
  x.imageSmoothingQuality = 'high'; x.drawImage(mid, 0, 0, W, H)
  const px = x.getImageData(0, 0, W, H).data.buffer
  const fit = (k: number): Place => { const w = Math.min(W, H * 63 / 88) * k; return { cx: W / 2, cy: H / 2, w, h: w * 88 / 63, a: 0 } }
  const at = !frame ? [fit(0.98), fit(0.84), fit(0.7)] : sizes.map(k => ({ cx: (frame.x + frame.w / 2 - sx) * W / sw, cy: (frame.y + frame.h / 2 - sy) * H / sh, w: k * frame.w * W / sw, h: k * frame.h * H / sh, a: 0 }))
  const id = nextId++
  return new Promise(done => {
    waiting.set(id, { left: on.length, hits: [], done })
    for (const c of on) c.w.postMessage({ id, px, W, H, at })
    window.setTimeout(() => { if (waiting.delete(id)) done([]) }, 6000)
  })
}

const shelf = (game: string) => {
  let p = shelves.get(game)
  if (!p) { p = fetch(`/empreintes/${game}.json?v=${version}`).then(r => { if (!r.ok) throw new Error(String(r.status)); return r.json() as Promise<Shelf[]> }); shelves.set(game, p); p.catch(() => shelves.delete(game)) }
  return p
}
export const warmShelf = (game: string) => { void shelf(game).catch(() => {}) }

/** La vraie carte du catalogue derrière une empreinte (Magic, Yu-Gi-Oh! : toutes les éditions de cette illustration). */
export async function cardOf(s: Seen): Promise<Card | Card[] | null> {
  let i = s.i, set: Shelf | undefined
  for (const x of await shelf(s.game)) { if (i < x.cards.length) { set = x; break } i -= x.cards.length }
  if (!set) return null
  if (s.game === 'magic' || s.game === 'yugioh') return (await import('./games')).samePicture(s.game, set.id, set.cards[i])
  if (s.game !== 'pokemon') {
    const { gameMeta, loadSet } = await import('./games')
    const cat = gameMeta(s.game)?.tcg
    const cards = s.game === 'lorcana' || !cat ? (await loadSet(s.game, set.id)).cards : (await (await import('./tcg')).tcgSet(s.game, cat, set.id)).cards
    return cards.find(c => c.id === set!.cards[i]) ?? null
  }
  // Rayon ajouté après coup (galeries, McDonald's, promos…) : la carte est prise sur la page de son extension
  if (!set.at) {
    const d = await (await import('./games')).loadSet('pokemon', set.id)
    return [...d.cards, ...(d.otherLang?.cards ?? [])].find(c => c.id === set!.cards[i]) ?? null
  }
  const [num, name, l = 'fr'] = set.cards[i].split('|'), id = `${set.id}-${num}`
  const { listSets, pokeJson, swapPage, loadSet } = await import('./games')
  // Extension remplacée par une page TCGplayer (promos Wizards) : la même carte, sur cette page
  const swap = swapPage(set.id)
  const twin = swap && (await loadSet('pokemon', swap).catch(() => null))?.cards.find(c => sameNumber(c.number, num))
  if (twin) return twin
  const sets = await Promise.race([listSets('pokemon').catch(() => []), new Promise<[]>(r => setTimeout(() => r([]), 1500))])
  const base: Card = { key: `pokemon:${id}`, game: 'pokemon', id, setId: set.id, setName: sets.find(x => x.id === set!.id)?.name, number: num, name, image: `https://assets.tcgdex.net/${l}/${set.at}/${num}/low.webp` }
  // La fiche complète (rareté, nom dans la langue choisie) si elle arrive vite, sinon ce qu'on sait déjà suffit
  const d = await Promise.race([pokeJson<{ name?: string; rarity?: string; image?: string }>(`/cards/${encodeURIComponent(id)}`, 12).catch(() => null), new Promise<null>(r => setTimeout(() => r(null), 900))])
  return d?.name ? { ...base, name: d.name, rarity: d.rarity, image: d.image ? `${d.image}/low.webp` : base.image } : base
}
export const cardsOf = async (l: Seen[]) => {
  const all = (await Promise.all(l.map(s => cardOf(s).catch(() => null)))).flatMap(c => c ?? [])
  return all.filter((c, i) => all.findIndex(x => x.key === c.key) === i)
}

/** Entre des cartes à la même image, celle qui porte le numéro lu par l'IA. */
export function settle(number: string | undefined, cards: Card[], setId?: string): Card | null {
  const same = cards.filter(c => sameNumber(number, c.number))
  return same.length === 1 ? same[0] : same.find(c => c.setId === setId) ?? null
}
