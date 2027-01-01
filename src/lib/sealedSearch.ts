import { plain } from './cardSearch'
import { esNamer } from './esNames'
import { frSets, isFr, loadMons, usOnly, sealedToFr, setToFr } from './frNames'
import { gameMeta } from './games'
import { guessKind } from './sealedKind'
import { tcgSealed, tcgSets, type TcgSealed } from './tcg'
import type { GameId, SetInfo } from './types'

/** Un article de la vitrine : le produit, son nom affiché, son extension, et les mots à taper dans une boutique. */
export type Item = { x: TcgSealed; set: SetInfo; setName: string; name: string; q: string; kind: KindId }
export type KindId = 'booster' | 'display' | 'coffret' | 'deck'

export function kindOf(name: string): KindId {
  if (/booster (box|display)/i.test(name)) return 'display'
  if (/booster bundle|\bfat pack\b/i.test(name)) return 'coffret'
  if (/\bintro pack\b/i.test(name)) return 'deck'
  if (/collection pack$/i.test(name)) return 'booster'
  if (/build (&|and) battle|prerelease|trove|blister|collection|tin\b/i.test(name)) return /blister/i.test(name) ? 'booster' : 'coffret'
  const k = guessKind(name.replace(/\b(master case|case|display)\b/gi, ''))
  return k === 'booster' || k === 'display' || k === 'deck' ? k : 'coffret'
}

/** Comment nommer les articles d'un jeu : en français si l'appli l'est, sinon tels que TCGplayer les donne. */
export type Namer = { item: (x: TcgSealed, set: SetInfo) => Item; set: (name: string) => string }
export async function namer(game: GameId, fr: boolean): Promise<Namer> {
  const es = fr ? null : await esNamer(game)
  if (!fr) return { item: (x, set) => ({ x, set, setName: set.name, name: es ? es(x.name) : x.name, q: x.name.replace(/\s*\[.*?\]\s*/g, ' ').trim(), kind: kindOf(x.name) }), set: n => n }
  const [sets] = await Promise.all([frSets(game).catch(() => new Map<string, string>()), game.startsWith('pokemon') ? loadMons().catch(() => {}) : null])
  return {
    item: (x, set) => ({ x, set, setName: setToFr(set.name, sets), kind: kindOf(x.name), ...sealedToFr(x.name, set.name, sets, game) }),
    set: n => setToFr(n, sets),
  }
}

/** Les mots qui disent quel type d'article on cherche, pas son extension. */
const KIND_WORDS = new Set(['booster', 'boosters', 'display', 'displays', 'coffret', 'coffrets', 'deck', 'decks', 'pack', 'packs', 'box', 'boite', 'boites', 'etb', 'bundle', 'bundles', 'tin', 'tins', 'pokebox', 'blister', 'blisters', 'tripack', 'dresseur', 'elite', 'kit', 'collection', 'premium', 'commander', 'case', 'carton', 'cadeau', 'starter', 'demarrage', 'structure'])
const SKIP = new Set(['de', 'des', 'du', 'd', 'l', 'la', 'le', 'les', 'un', 'une', 'et', 'en', 'the', 'of', 'a', 'pour', 'avec', 'francais', 'francaise', 'fr', 'vf', 'carte', 'cartes', 'scelle', 'scelles', 'tcg', 'jcc'])
const ALIAS: Record<string, string> = { etb: 'dresseur', boite: 'coffret', boites: 'coffret', tin: 'pokebox', tins: 'pokebox', tripack: 'blister' }

const split = (s: string) => plain(s).replace(/['’]/g, ' ').split(/[^\p{L}\p{N}]+/u).filter(Boolean)
/** Ce qu'on cherche : les mots utiles, sans accents, sans petits mots ni nom du jeu. */
export function searchWords(q: string, gameName = ''): string[] {
  const game = new Set(split(gameName))
  return split(q).filter(w => !SKIP.has(w) && !game.has(w))
}
/** « charizard box » doit trouver une « Charizard ex Premium Collection » : le type d'article compte aussi. */
const KIND_EN: Record<KindId, string> = { booster: 'booster pack', display: 'display box', coffret: 'box coffret', deck: 'deck' }
/** Tous les mots sont dans le nom français, le nom anglais ou l'extension (au singulier comme au pluriel). */
export function matches(it: Item, words: string[]): boolean {
  const hay = ' ' + split(`${it.name} ${it.x.name} ${it.setName} ${it.set.name} ${KIND_EN[it.kind]}`).join(' ') + ' '
  return words.every(w => [w, ALIAS[w], w.length > 4 ? w.replace(/s$/, '') : w].some(v => !!v && hay.includes(' ' + v)))
}

/**
 * Cherche des produits scellés (boosters, displays, coffrets, decks) par leur nom français ou anglais.
 * Le nom de l'extension est reconnu : on va droit dessus. Sinon, les dernières extensions (et les produits divers).
 */
export async function findSealed(game: GameId, q: string, name: Namer, onBatch: (items: Item[]) => void, signal: AbortSignal): Promise<void> {
  const cat = gameMeta(game)?.tcg
  const words = searchWords(q, gameMeta(game)?.name)
  if (!cat || !words.length) return
  const sets = await tcgSets(cat).catch(() => [] as SetInfo[])
  const theme = words.filter(w => !KIND_WORDS.has(w))
  const named = theme.length ? sets.filter(s => { const h = ' ' + split(`${name.set(s.name)} ${s.name}`).join(' '); return theme.every(w => h.includes(' ' + w)) }) : []
  const recent = sets.filter(s => !s.soon || (s.date ?? '') <= new Date(Date.now() + 120 * 864e5).toISOString().slice(0, 10))
  const pick = named.length ? named.slice(0, 12) : [...sets.filter(s => /miscellaneous|collection products|box sets/i.test(s.name)), ...recent.slice(0, 14)]
  const todo = pick.filter((s, i) => pick.findIndex(x => x.id === s.id) === i)
  let n = 0
  for (let i = 0; i < todo.length && n < 48; i += 4) {
    const got = await Promise.all(todo.slice(i, i + 4).map(s => tcgSealed(cat, s.id).then(l => l.map(x => name.item(x, s))).catch(() => [] as Item[])))
    if (signal.aborted) return
    const hit = got.flat().filter(it => it.x.image && !(isFr() && usOnly(it.x.name)) && matches(it, words))
    n += hit.length
    if (hit.length) onBatch(hit)
  }
}
