import type { ScanKind, ScanRead, ScanReply } from './scanTypes'
import type { Card, SetInfo } from './types'
import type { TcgSealed } from './tcg'
import { guessKind } from './sealedKind.ts'

/** Du scan de l'IA à la vraie carte ou au vrai produit.
 *  Les fonctions de classement sont pures (testées dans scripts/identify.test.ts) ;
 *  les catalogues et Supabase ne sont chargés qu'au moment de scanner. */

const norm = (t: string) => t.toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g, '')

/** Même numéro de carte, écrit ou non de la même façon (« 004/165 » = « 4 », « op05-119 » = « OP05-119 »). */
export function sameNumber(a: string | undefined, b: string | undefined): boolean {
  if (!a || !b) return false
  const x = a.toUpperCase().replace(/\s/g, '').split('/')[0], y = b.toUpperCase().replace(/\s/g, '').split('/')[0]
  if (/^\d+$/.test(x) && /^\d+$/.test(y)) return Number(x) === Number(y)
  return x === y
}

const sameSet = (read: ScanRead, c: Card) => {
  const want = [read.setName, read.setCode].filter(Boolean).map(v => norm(v!))
  const have = [c.setName, c.setId].filter(Boolean).map(v => norm(v!))
  return want.some(w => w && have.some(h => h && (h === w || h.includes(w) || w.includes(h))))
}

/** Classe les cartes trouvées ; `sure` seulement si une seule carte sort clairement en tête. */
export function rankCards(read: ScanRead, list: Card[]): { sure: Card | null; top: Card[] } {
  const names = [read.name, read.nameEn].filter(Boolean).map(v => norm(v!))
  const score = (c: Card) => {
    let s = 0
    if (sameNumber(read.number, c.number)) s += 4
    if (sameSet(read, c)) s += 2
    const n = norm(c.name)
    if (names.includes(n)) s += 2
    else if (names.some(w => w && (n.includes(w) || w.includes(n)))) s += 1
    return s
  }
  const ranked = list.map(c => ({ c, s: score(c) })).sort((a, b) => b.s - a.s)
  const first = ranked[0]
  const sure = first && read.confidence >= 0.7 && sameNumber(read.number, first.c.number) && ranked[1]?.s !== first.s ? first.c : null
  return { sure, top: ranked.slice(0, 6).map(x => x.c) }
}

/** L'extension lue : par son code, puis par son nom (ou son nom anglais). Le nom le plus court gagne. */
export function findSet<T extends { id: string; name: string; code?: string }>(read: ScanRead, sets: T[], englishName?: string): T | null {
  if (read.setCode) {
    const hit = sets.find(s => s.code && s.code.toLowerCase() === read.setCode!.toLowerCase())
    if (hit) return hit
  }
  for (const want of [read.setName, englishName].filter(Boolean).map(v => norm(v!))) {
    if (!want) continue
    const fit = sets.filter(s => { const n = norm(s.name); return n === want || n.includes(want) || (n.length > 3 && want.includes(n)) })
    if (fit.length) return fit.sort((a, b) => a.name.length - b.name.length)[0]
  }
  return null
}

/** Les produits d'une extension, ceux du type lu d'abord ; jamais de caisses ni de lots. */
export function rankSealed(read: ScanRead, items: TcgSealed[]): TcgSealed[] {
  const ok = items.filter(p => !/\bcase\b|bundle of|\blot\b/i.test(p.name))
  if (!read.productType) return ok
  return [...ok.filter(p => guessKind(p.name) === read.productType), ...ok.filter(p => guessKind(p.name) !== read.productType)]
}

/** Réduit la photo (1 024 px au plus, JPEG 0,85) et la renvoie en base64 sans préfixe. */
export async function shrinkPhoto(file: Blob): Promise<string> {
  const bmp = await createImageBitmap(file)
  const scale = Math.min(1, 1024 / Math.max(bmp.width, bmp.height))
  const c = document.createElement('canvas')
  c.width = Math.round(bmp.width * scale); c.height = Math.round(bmp.height * scale)
  c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height)
  bmp.close?.()
  return c.toDataURL('image/jpeg', 0.85).split(',')[1]
}

/** Envoie la photo au serveur de scan, avec le jeton de la personne connectée. */
export async function scanPhoto(file: Blob, mode: ScanKind, game?: string): Promise<ScanReply> {
  const { supabase } = await import('./supabase')
  const token = (await supabase.auth.getSession()).data.session?.access_token
  if (!token) return { read: null, left: 0, error: 'login' }
  try {
    const image = await shrinkPhoto(file)
    const r = await fetch('/api/scan', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify({ image, mode, game }) })
    const j = (await r.json().catch(() => null)) as ScanReply | null
    return j ?? { read: null, left: 0, error: 'source' }
  } catch {
    return { read: null, left: 0, error: 'source' }
  }
}

export type Found =
  | { kind: 'card'; read: ScanRead; sure: Card | null; top: Card[] }
  | { kind: 'sealed'; read: ScanRead; game: string; set: SetInfo | null; items: TcgSealed[] }

/** Cherche dans les catalogues la carte ou le produit que l'IA a lu. */
export async function identify(read: ScanRead): Promise<Found> {
  const [{ canSearch, searchCards, gameMeta }, tcg] = await Promise.all([import('./games'), import('./tcg')])
  const game = read.game === 'autre' ? 'pokemon' : read.game
  const cat = gameMeta(game)?.tcg

  if (read.kind === 'sealed') {
    if (!cat) return { kind: 'sealed', read, game, set: null, items: [] }
    const englishName = game === 'pokemon' && read.setName ? await import('../components/Marks').then(m => m.englishPokemon(read.setName!)).catch(() => undefined) : undefined
    const set = findSet(read, await tcg.tcgSets(cat).catch(() => [] as SetInfo[]), englishName)
    const items = set ? rankSealed(read, await tcg.tcgSealed(cat, set.id).catch(() => [] as TcgSealed[])) : []
    return { kind: 'sealed', read, game, set, items }
  }

  let list: Card[] = []
  if (canSearch(game)) {
    for (const q of [...new Set([read.nameEn, read.name].filter(Boolean) as string[])]) {
      list = await searchCards(game, q).catch(() => [])
      if (list.length) break
    }
  } else if (cat) {
    const set = findSet(read, await tcg.tcgSets(cat).catch(() => [] as SetInfo[]))
    if (set) list = (await tcg.tcgSet(game, cat, set.id).catch(() => null))?.cards ?? []
  }
  return { kind: 'card', read, ...rankCards(read, list) }
}
