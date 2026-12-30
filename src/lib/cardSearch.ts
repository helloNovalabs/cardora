import { cardsToFr } from './frNames'
import { canSearch, gameMeta, isTcgOnly, listSets } from './games'
import { toEur } from './store'
import { tcgSet, tcgSets } from './tcg'
import type { Card, GameId, Price, SetInfo } from './types'

/** Le texte comparé sans accents ni majuscules (« Évoli » = « evoli »). */
export const plain = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim()

/** Les jeux où l'on peut chercher une carte par son nom. */
export const canFind = (game: GameId) => canSearch(game) || isTcgOnly(game)

const MAX = 60
const AT_ONCE = 4

/**
 * Cherche les cartes d'un jeu par leur nom, lot par lot.
 * Pokémon, Magic, Yu-Gi-Oh! et Lorcana : un seul lot (leur propre recherche, prix chargés à part).
 * Jeux TCGplayer : extensions de la plus récente à la plus ancienne, 4 à la fois, jusqu'à 60 cartes.
 * Si `signal` est annulé (nouvelle lettre tapée), plus aucun lot n'est envoyé.
 */
export async function findCards(game: GameId, q: string, onBatch: (cards: Card[], prices: Record<string, Price>) => void, signal: AbortSignal, fr = false): Promise<void> {
  const want = plain(q)
  if (want.length < 2) return
  if (canSearch(game)) {
    const cards = await import('./nameSearch').then(m => m.askCards(game, q, fr)).catch(() => [] as Card[])
    if (!signal.aborted) onBatch(cards, {})
    return
  }
  const cat = gameMeta(game)?.tcg
  if (!isTcgOnly(game) || !cat) return
  const { sameNumber } = await import('./identify')
  const words = want.split(/\s+/)
  const sets = await tcgSets(cat).catch(() => [])
  let count = 0
  for (let i = 0; i < sets.length && count < MAX; i += AT_ONCE) {
    if (signal.aborted) return
    const got = await Promise.all(sets.slice(i, i + AT_ONCE).map(s => tcgSet(game, cat, s.id).catch(() => null)))
    if (signal.aborted) return
    const cards: Card[] = []
    const prices: Record<string, Price> = {}
    for (const r of got) {
      if (!r) continue
      // En français, « Poro ronchon » trouve la carte autant que « Pouty Poro »
      const list = fr ? await cardsToFr(r.cards).catch(() => r.cards) : r.cards
      for (const c of list) {
        if (count + cards.length >= MAX) break
        const n = plain(`${c.name} ${c.en ?? ''}`)
        if (!words.every(w => n.includes(w) || (/\d/.test(w) && sameNumber(w, c.number)))) continue
        cards.push(c)
        if (r.prices[c.key]) prices[c.key] = r.prices[c.key]
      }
    }
    count += cards.length
    if (cards.length) onBatch(cards, prices)
  }
}

export type Filters = { set?: string; rarity?: string; max?: number; sort: 'cheap' | 'dear' | 'new' }

/**
 * Rang de chaque extension, de la plus récente (0) à la plus ancienne.
 * Par date de sortie quand toutes celles qui en ont une sont datées ; sinon l'ordre de la liste (Pokémon : déjà la plus récente d'abord).
 * Une extension remplacée par sa copie TCGplayer (« tcg-… ») garde aussi son code d'origine.
 */
export function rankSets(sets: SetInfo[]): Map<string, number> {
  const dated = sets.some(s => s.date)
  const list = dated ? sets.map((s, i) => ({ s, i })).sort((a, b) => (b.s.date ?? '').localeCompare(a.s.date ?? '') || a.i - b.i).map(x => x.s) : sets
  const rank = new Map<string, number>()
  list.forEach((s, i) => {
    if (!rank.has(s.id)) rank.set(s.id, i)
    const from = (s as SetInfo & { from?: string }).from
    if (from && !rank.has(from)) rank.set(from, i)
  })
  return rank
}

/** Rang des extensions d'un jeu cherché par son nom (Pokémon, Magic, Yu-Gi-Oh!, Lorcana) ; null pour les autres, déjà dans l'ordre. */
export async function setRanks(game: GameId): Promise<Map<string, number> | null> {
  if (!canSearch(game)) return null
  return rankSets(await listSets(game).catch(() => [] as SetInfo[]))
}

/**
 * Filtre et trie les cartes trouvées.
 * « new » : les extensions les plus récentes d'abord quand `rank` est donné, sinon l'ordre d'arrivée ;
 * à égalité (même extension, ou extension inconnue), l'ordre d'arrivée.
 */
export function applyFilters(cards: Card[], prices: Record<string, Price | null | undefined>, f: Filters, rank?: Map<string, number> | null): Card[] {
  const eur = (c: Card) => toEur(prices[c.key])
  let out = cards.filter(c => (!f.set || c.setId === f.set) && (!f.rarity || c.rarity === f.rarity))
  if (f.max != null) out = out.filter(c => { const v = eur(c); return v != null && v <= f.max! })
  if (f.sort === 'new') {
    if (!rank?.size) return out
    const r = (c: Card) => rank.get(c.setId) ?? Infinity
    return out.map((c, i) => ({ c, i, r: r(c) })).sort((a, b) => (a.r === b.r ? 0 : a.r < b.r ? -1 : 1) || a.i - b.i).map(x => x.c)
  }
  const dir = f.sort === 'cheap' ? 1 : -1
  return out
    .map((c, i) => ({ c, i, v: eur(c) }))
    .sort((a, b) => (a.v == null ? 1 : 0) - (b.v == null ? 1 : 0) || (a.v != null && b.v != null ? (a.v - b.v) * dir : 0) || a.i - b.i)
    .map(x => x.c)
}

/** Noms à proposer pendant la frappe : ceux qui commencent par le texte d'abord, puis ceux qui le contiennent. */
export function nameSuggestions(cards: Card[], q: string, n = 6): string[] {
  const want = plain(q)
  if (!want) return []
  // « Monkey.D.Luffy (001) (Alternate Art) » → « Monkey.D.Luffy » : le nom seul, sans la variante
  const names = [...new Set(cards.map(c => c.name.replace(/(\s*[([][^)\]]*[)\]])+\s*$/, '').trim()).filter(Boolean))]
  const starts = names.filter(x => plain(x).startsWith(want))
  const has = names.filter(x => !plain(x).startsWith(want) && plain(x).includes(want))
  return [...starts, ...has].slice(0, n)
}
