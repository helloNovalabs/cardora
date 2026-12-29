import type { Card } from './types'
import type { Place } from './eye'
import { sameNumber } from './identify.ts'
import { locate } from './locate'
import { toGray, vivid } from './autoScan'
import { quadFit, straighten } from './closeUp'

/** Reconnaître une carte à son image : ce que le scan utilise d'abord. L'IA (api/scan.ts) ne sert que si l'œil hésite. */
/** `at` : où est la carte, dans une image ramenée à EYE_W pixels de large */
export interface Seen { game: string; i: number; score: number; at?: Place; /** Même image qu'une autre de la liste */ twin?: boolean }
export const EYE_W = 160
type Shelf = { id: string; at?: string; cards: string[] }

/** À partir de là, c'est la bonne : aucune des 60 cartes inconnues montrées exprès n'est montée jusqu'ici (23/12/2026) */
export const SURE = 0.74
/** En dessous de SURE, une proposition « à vérifier » ; plus bas encore, on ne montre rien */
export const MAYBE = 0.64
/** Les cartes qui ont presque la même image (rééditions, autres versions) sont à moins de ça */
const NEAR = 0.05
/** Vue à travers un reflet, une carte n'est jamais sûre avant d'avoir été comparée de près : sa note reste sous SURE */
const HAZY = 0.73
/** Une ou plusieurs cartes possibles ; vide : pas reconnue */
export const pickSeen = (hits: Seen[], min = SURE): Seen[] => (hits[0]?.score >= min ? hits.filter(h => hits[0].score - h.score < NEAR).slice(0, 8) : [])

/** Les jeux sont répartis entre plusieurs ouvriers (un par cœur libre, 3 au plus) : chacun cherche dans les siens, on réunit les réponses. */
type Crew = { w: Worker; ready: number }
let crew: Crew[] = [], version = '', nextId = 1
const waiting = new Map<number, { left: number; hits: Seen[]; done: (h: Seen[]) => void }>(), shelves = new Map<string, Promise<Shelf[]>>()
const asked = new Map<number, { left: number; got: unknown[]; done: (l: unknown[]) => void }>()
const stop = () => { crew.forEach(c => c.w.terminate()); crew = []; have.clear(); asked.forEach(x => x.done([])); asked.clear(); drawings.clear(); waiting.forEach(x => x.done([])); waiting.clear() }

/** Toujours chargés. Les autres (Vanguard, Weiss Schwarz…) seulement si on scanne dans ce jeu ou si on en a déjà : inutile de tout télécharger pour tous. */
const ALWAYS = new Set(['pokemon', 'pokemonjp', 'onepiece', 'dbfw', 'lorcana', 'swu', 'digimon', 'gundam', 'riftbound', 'unionarena', 'fab', 'dbs', 'yugioh', 'magic'])
export const wanted = (all: string[], first: string[], owned: string[]) => [...new Set([...first, ...owned, ...all])].filter(g => all.includes(g) && (ALWAYS.has(g) || first.includes(g) || owned.includes(g)))

/** Une carte Pokémon et sa jumelle japonaise ont la même image : on garde la française, sauf si la japonaise ressemble nettement plus. L'autre reste proposée. */
export const JP_GAP = 0.015
export function byTongue(l: Seen[]): { main: Seen[]; other: Seen[] } {
  const top = (g: string) => Math.max(-1, ...l.filter(h => h.game === g).map(h => h.score)), fr = top('pokemon'), jp = top('pokemonjp')
  if (fr < 0 || jp < 0) return { main: l, other: [] }
  const out = jp - fr > JP_GAP ? 'pokemon' : 'pokemonjp'
  return { main: l.filter(h => h.game !== out), other: l.filter(h => h.game === out) }
}

/** Partage les jeux pour que chaque ouvrier ait à peu près autant de cartes ; l'ordre demandé est gardé chez chacun. */
export function shareOut(games: [string, number][], n: number): string[][] {
  const parts = Array.from({ length: n }, () => ({ size: 0, games: [] as string[] }))
  for (const [g, size] of [...games].sort((a, b) => b[1] - a[1])) { const p = parts.reduce((a, b) => (b.size < a.size ? b : a)); p.size += size; p.games.push(g) }
  const rank = new Map(games.map(([g], i) => [g, i]))
  return parts.map(p => p.games.sort((a, b) => rank.get(a)! - rank.get(b)!)).filter(l => l.length)
}

/** Demande quelque chose à tous les ouvriers et réunit leurs réponses */
function askAll<T>(job: object): Promise<T[]> {
  if (!crew.length) return Promise.resolve([])
  const id = nextId++
  return new Promise(done => {
    asked.set(id, { left: crew.length, got: [], done: l => done(l as T[]) })
    for (const c of crew) c.w.postMessage({ ...job, id })
    window.setTimeout(() => { if (asked.delete(id)) done([]) }, 3000)
  })
}
const drawings = new Map<string, Promise<Seen[]>>()
/** Les autres cartes au même dessin (réédition, japonaise…), sans elle-même. Ça ne dépend pas de la photo : c'est comparé dans le catalogue. */
export function twinsOf(s: Seen): Promise<Seen[]> {
  const k = s.game + s.i
  let p = drawings.get(k)
  if (!p) {
    p = askAll<number>({ print: { game: s.game, i: s.i } }).then(async like => {
      const l = like.length ? await askAll<Seen>({ like, games: s.game.startsWith('pokemon') ? ['pokemon', 'pokemonjp'] : [s.game] }) : []
      if (!l.length) drawings.delete(k) // pas encore chargé : on redemandera
      return l.filter(x => x.game !== s.game || x.i !== s.i).sort((a, b) => b.score - a.score).slice(0, 24)
    })
    drawings.set(k, p)
  }
  return p
}

/** Télécharge les empreintes (une fois, puis gardées sur l'appareil). `first` : les jeux à avoir tout de suite. */
export async function openEye(first: string[], owned: string[] = []): Promise<void> {
  if (typeof Worker === 'undefined') return
  // Déjà ouvert, mais sans le jeu demandé : on l'ajoute
  if (opening) { if (first[0] && index && first[0] in index.games && !have.has(first[0])) { have.add(first[0]); crew[0]?.w.postMessage({ load: loadOf([first[0]]) }) } return }
  opening = true
  try {
    const idx = (await (await fetch('/empreintes/index.json', { cache: 'no-cache' })).json()) as Index
    version = idx.v; index = idx
    const games = wanted(Object.keys(idx.games), first, owned)
    games.forEach(g => have.add(g))
    crew = shareOut(games.map(g => [g, idx.games[g]]), Math.max(1, Math.min(3, (navigator.hardwareConcurrency || 4) - 1))).map(mine => {
      const c: Crew = { w: new Worker(new URL('./eyeWorker.ts', import.meta.url), { type: 'module' }), ready: 0 }
      c.w.onmessage = (e: MessageEvent<{ ready?: string; failed?: boolean; id?: number; hits?: Seen[]; got?: unknown[] }>) => {
        const m = e.data, x = m.id ? waiting.get(m.id) : undefined
        if (m.ready) c.ready++
        const y = m.got && m.id ? asked.get(m.id) : undefined
        if (y) { y.got.push(...m.got!); if (--y.left <= 0) { asked.delete(m.id!); y.done(y.got) } return }
        if (!x) return
        x.hits.push(...(m.hits ?? []))
        if (--x.left > 0) return
        waiting.delete(m.id!); x.done(x.hits.sort((a, b) => b.score - a.score).slice(0, 60))
      }
      c.w.onerror = () => { stop(); opening = false }
      c.w.postMessage({ load: loadOf(mine) })
      return c
    })
  } catch { stop(); opening = false }
}
let opening = false
type Index = { v: string; K: number; games: Record<string, number> }
let index: Index | null = null
const have = new Set<string>(), url = (f: string) => new URL(`/empreintes/${f}?v=${version}`, location.origin).href
const loadOf = (games: string[]) => ({ K: index!.K, url: url('lens.bin'), games: games.map(g => ({ game: g, url: url(`${g}.bin`) })) })
export const eyeOpen = () => crew.some(c => c.ready > 0)

/** `sizes` : la taille de la carte par rapport au cadre (1,2 : tenue trop près ; 0,8 : trop loin).
 *  `haze` : cherche malgré un gros reflet, sans regarder les endroits effacés ; vide s'il n'y a pas de reflet.
 *  Regarde une image. `frame` : le cadre, dans les mêmes pixels que la source. Sans cadre (photo choisie), on essaie plusieurs places. */
export function seeCard(src: CanvasImageSource, sx: number, sy: number, sw: number, sh: number, frame: { x: number; y: number; w: number; h: number } | null, sizes: number[] = [1], known = false, haze = false): Promise<Seen[]> {
  const on = crew.filter(c => c.ready > 0)
  if (!on.length) return Promise.resolve([])
  const W = EYE_W, H = Math.max(40, Math.min(420, Math.round((sh / sw) * W)))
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
  // D'abord là où on voit les bords d'une carte (elle est rarement pile dans le cadre), sinon à la place attendue
  const q = document.createElement('canvas'), z = q.getContext('2d', { willReadFrequently: true })!
  q.width = 96; q.height = Math.round(H * 96 / W); z.imageSmoothingQuality = 'high'; z.drawImage(mid, 0, 0, q.width, q.height)
  const e = W / 96, edges = locate(toGray(z.getImageData(0, 0, q.width, q.height).data), q.width, q.height, known ? 1 : 2).map(p => ({ cx: p.cx * e, cy: p.cy * e, w: p.w * e * 1.04, h: p.h * e * 1.04, a: p.a }))
  const spots = !frame ? [fit(0.98), fit(0.84), fit(0.7)] : sizes.map(k => ({ cx: (frame.x + frame.w / 2 - sx) * W / sw, cy: (frame.y + frame.h / 2 - sy) * H / sh, w: k * frame.w * W / sw, h: k * frame.h * H / sh, a: 0 }))
  // `known` : carte remise à plat. Sa place d'abord ; un bord vu à l'intérieur ensuite (c'était celui de la pochette)
  const at = known ? (haze ? spots : [...spots, ...edges]) : [...edges, ...spots]
  const id = nextId++
  return new Promise(done => {
    waiting.set(id, { left: on.length, hits: [], done: haze ? l => done(l.map(h => ({ ...h, score: h.score * HAZY }))) : done })
    for (const c of on) c.w.postMessage({ id, px, W, H, at, known, haze })
    window.setTimeout(() => { if (waiting.delete(id)) done([]) }, 6000)
  })
}

/** Rien reconnu à la place attendue (photo choisie dans le téléphone) : la carte est peut-être petite, décalée ou de biais.
 *  On cherche ses bords partout, on la remet à plat à chaque place, et l'œil les regarde toutes. Puis `fits` compare de près, la plus ressemblante d'abord :
 *  l'œil seul se trompe de place. `fits` reçoit la carte remise à plat. true : trouvée. */
export interface Flat { c: HTMLCanvasElement; w: number; h: number }
const FW = 600, FH = 838, EDGE = 75
const drawn = (src: CanvasImageSource, w: number, h: number, max: number) => {
  const k = Math.min(1, max / Math.max(w, h)), W = Math.round(w * k), H = Math.round(h * k), c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true })
  if (!x) return null
  c.width = W; c.height = H; x.imageSmoothingQuality = 'high'; x.drawImage(src, 0, 0, W, H)
  return { d: x.getImageData(0, 0, W, H).data, W, H, k }
}
/** Deux ouvriers : la photo droite et la photo tournée se cherchent en même temps */
const finders: Worker[] = []
/** Les places possibles, dans les pixels de `src`. Peut partir avant de savoir si on en aura besoin : c'est autant de temps gagné. */
export function scout(src: CanvasImageSource, w: number, h: number): Promise<Place[]> {
  const s = typeof Worker === 'undefined' ? null : drawn(src, w, h, 640)
  if (!s) return Promise.resolve([])
  const id = nextId++, f = finders[id % 2] ??= new Worker(new URL('./locateWorker.ts', import.meta.url), { type: 'module' })
  return new Promise(done => {
    const end = (l: Place[]) => { f.removeEventListener('message', hear); done(l.map(p => ({ ...p, quad: p.quad?.map(v => v / s.k) }))) }
    const hear = (e: MessageEvent<{ id: number; places: Place[] }>) => { if (e.data.id === id) end(e.data.places) }
    f.addEventListener('message', hear); f.postMessage({ id, views: [toGray(s.d), vivid(s.d)], W: s.W, H: s.H }); window.setTimeout(() => end([]), 8000)
  })
}
export interface Source { c: CanvasImageSource; w: number; h: number; places: Promise<Place[]> }
/** Cherche dans plusieurs images à la fois (la photo droite, la photo couchée…), une place de chacune à tour de rôle.
 *  `hazy(n)` : regarde les `n` premières places malgré un reflet, sans vérifier.
 *  `go(n)` : regarde `n` places de plus et ne vérifie que les très ressemblantes ; `go()` : va jusqu'au bout. true : trouvée. */
export function hunt(sources: Source[], fits: (seen: Seen[], flat: Flat) => Promise<boolean>, ms = 6000, limit = Infinity): { go: (n?: number) => Promise<boolean>; hazy: (n: number) => Promise<{ seen: Seen[]; flat: Flat }[]> } {
  const fw = FW + 2 * EDGE, fh = FH + 2 * EDGE, bigs = sources.map(() => undefined as ReturnType<typeof drawn> | undefined)
  let rest: { seen: Seen[]; flat: Flat }[] = [], list: { s: number; p: Place }[] | null = null, n = 0, tried = 0
  const order = async () => { const all = await Promise.all(sources.map(s => s.places)); return Array.from({ length: Math.max(0, ...all.map(l => l.length)) }, (_, k) => all.flatMap((l, s) => (l[k] ? [{ s, p: l[k] }] : []))).flat() }
  /** Une place remise à plat, à l'endroit et tête en bas : un contour ne dit pas où est le haut */
  const flats = ({ s, p }: { s: number; p: Place }): HTMLCanvasElement[] | null => {
    const big = bigs[s] ??= drawn(sources[s].c, sources[s].w, sources[s].h, 1800), f = big && p.quad && quadFit(p.quad.map(v => v * big.k))
    if (!big || !f) return null
    const c = document.createElement('canvas'); c.width = fw; c.height = fh
    c.getContext('2d')!.putImageData(new ImageData(straighten(big.d, big.W, big.H, f, FW, FH, EDGE), fw, fh), 0, 0)
    const back = document.createElement('canvas'), z = back.getContext('2d', { willReadFrequently: true })!; back.width = fw; back.height = fh
    z.translate(fw, fh); z.rotate(Math.PI); z.drawImage(c, 0, 0)
    return [c, back]
  }
  const look = (l: HTMLCanvasElement[], haze = false) => Promise.all(l.map(async c => ({ flat: { c, w: fw, h: fh }, seen: await seeCard(c, 0, 0, fw, fh, { x: EDGE, y: EDGE, w: FW, h: FH }, [1.04], true, haze) })))
  const hazy = async (count: number) => {
    const out: { seen: Seen[]; flat: Flat }[] = []
    for (const x of (list ??= await order()).slice(0, count)) { if (Date.now() > limit) break; const two = flats(x); if (two) out.push(...(await look(two, true)).filter(l => l.seen.length)) }
    return out
  }
  const go = async (more = Infinity) => {
    const end = Date.now() + ms
    list ??= await order()
    for (const stop = Math.min(list.length, n + more); n < stop;) {
      if (Date.now() > limit) return false
      const two = flats(list[n++])
      if (two) {
        const both = await look(two)
        const l = both.sort((x, y) => (y.seen[0]?.score ?? 0) - (x.seen[0]?.score ?? 0))[0]
        if ((l.seen[0]?.score ?? 0) >= 0.48) rest.push(l)
      }
      // Très ressemblante, ou plutôt ressemblante une fois les trois meilleures places de chaque image vues : on vérifie sans regarder les autres. À la fin, on vérifie tout
      const bar = n === list.length && more === Infinity ? 0 : n < 3 * sources.length || more < Infinity ? 0.8 : 0.62
      rest.sort((x, y) => y.seen[0].score - x.seen[0].score)
      while (rest.length && rest[0].seen[0].score >= bar) {
        // Au premier scan, les images à comparer se téléchargent encore : on essaie toujours au moins trois places, sans dépasser le double du temps
        if (Date.now() > limit || Date.now() > end && (tried >= 3 || Date.now() > end + ms)) return false
        const l = rest[0]; rest = rest.slice(1); tried++
        if (await fits(l.seen, l.flat)) return true
      }
    }
    return false
  }
  return { go, hazy }
}

const shelf = (game: string) => {
  let p = shelves.get(game)
  if (!p) { p = fetch(`/empreintes/${game}.json?v=${version}`).then(r => { if (!r.ok) throw new Error(String(r.status)); return r.json() as Promise<Shelf[]> }); shelves.set(game, p); p.catch(() => shelves.delete(game)) }
  return p
}
/** Les images d'une empreinte, sans passer par la fiche de la carte : assez grandes pour y lire le petit code du bas.
 *  Une carte Pokémon a une image par langue ; ailleurs, une seule. */
export async function picturesOf(s: Seen): Promise<{ url: string; lang?: string }[]> {
  let i = s.i
  for (const x of await shelf(s.game)) {
    if (i >= x.cards.length) { i -= x.cards.length; continue }
    // Magic, Yu-Gi-Oh!, Lorcana : l'image de leur source habituelle (en anglais ; le dessin et le cadre suffisent)
    if (s.game === 'magic') return [{ url: `https://api.scryfall.com/cards/${encodeURIComponent(x.id)}/${encodeURIComponent(x.cards[i])}?format=image&version=normal` }]
    if (s.game === 'yugioh') return [{ url: `/photo/ygo/images/cards/${x.cards[i]}.jpg` }]
    if (x.cards[i].startsWith('crd_')) return [{ url: `/photo/lorcast/card/digital/normal/${x.cards[i]}.avif` }]
    const [num, , l = 'fr'] = x.cards[i].split('|')
    if (x.at) return [...new Set([l, 'fr', 'en', 'de', 'es', 'it', 'pt'])].map(lang => ({ lang, url: `https://assets.tcgdex.net/${lang}/${x.at}/${num}/high.webp` }))
    if (/^\d+$/.test(x.cards[i])) return [{ url: `https://tcgplayer-cdn.tcgplayer.com/product/${x.cards[i]}_400w.jpg`, ...(s.game === 'pokemon' ? { lang: 'en' } : s.game === 'pokemonjp' ? { lang: 'ja' } : {}) }]
    return []
  }
  return []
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
    const g = await import('./games'), d = await g.loadSet('pokemon', set.id)
    const hit = [...d.cards, ...(d.otherLang?.cards ?? [])].find(c => c.id === set!.cards[i])
    return hit ? g.frTwin(hit) : null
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

/** La même carte existe avec un motif dans le fond (Poke Ball, Master Ball…), au même numéro : l'image se ressemble, le prix pas du tout (2 € ou 200 €).
 *  L'œil ne sait pas les départager : on rend toutes les versions, celle qu'il a vue d'abord. */
export function patterns(card: Card, set: Card[]): Card[] {
  const bare = (n: string) => n.replace(/\s*\([^)]*\bPattern\)/i, '').trim(), same = set.filter(c => c.number === card.number && bare(c.name) === bare(card.name))
  return card.number && same.some(c => bare(c.name) !== c.name) ? [card, ...same.filter(c => c.key !== card.key)] : [card]
}
export async function withPatterns(cards: Card[]): Promise<Card[]> {
  const all = (await Promise.all(cards.map(async c => {
    const { gameMeta } = await import('./games'), cat = c.game === 'pokemonjp' && c.setId ? gameMeta(c.game)?.tcg : undefined
    return cat ? patterns(c, (await (await import('./tcg')).tcgSet(c.game, cat, c.setId!)).cards) : [c]
  }).map((p, i) => p.catch(() => [cards[i]])))).flat()
  return all.filter((c, i) => all.findIndex(x => x.key === c.key) === i)
}

/** Entre des cartes à la même image, celle qui porte le numéro lu par l'IA. */
export function settle(number: string | undefined, cards: Card[], setId?: string): Card | null {
  const same = cards.filter(c => sameNumber(number, c.number))
  return same.length === 1 ? same[0] : same.find(c => c.setId === setId) ?? null
}
