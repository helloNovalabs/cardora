import type { SetCount } from './friendData'
import { parentSet } from './subSeries'
import type { Card, GameId } from './types'

/** La progression des extensions : chez un ami, à côté de la mienne, et dans un groupe. Rien que du calcul. */
export interface SetProgress { key: string; game: GameId; setId: string; name: string; his: number; mine: number }

/** Une série spéciale compte avec son extension. */
export const setKey = (game: GameId, setId: string) => `${game}:${parentSet(setId)}`
export const splitKey = (key: string): { game: GameId; setId: string } => { const at = key.indexOf(':'); return { game: key.slice(0, at) as GameId, setId: key.slice(at + 1) } }

/** Jamais 100 % tant qu'il manque une carte, jamais 0 % dès qu'il y en a une. */
export const pctOf = (have: number, total: number) => (!total || have <= 0 ? 0 : have >= total ? 100 : Math.min(99, Math.max(1, Math.floor((have / total) * 100))))

/** Combien de cartes différentes par extension. */
export function countSets(list: { card: Card }[]): Map<string, { n: number; name: string }> {
  const out = new Map<string, { n: number; name: string }>()
  for (const { card } of list) {
    const k = setKey(card.game, card.setId), x = out.get(k) ?? { n: 0, name: '' }
    x.n++
    // Le nom de l'extension elle-même, plutôt que celui de sa série spéciale
    if (card.setName && (!x.name || k === `${card.game}:${card.setId}`)) x.name = card.setName
    out.set(k, x)
  }
  return out
}

/** Les extensions d'un ami, avec où j'en suis dans chacune. */
export function friendSets(his: { card: Card }[], mine: { card: Card }[]): SetProgress[] {
  const me = countSets(mine)
  return [...countSets(his)].map(([key, x]) => ({ key, ...splitKey(key), name: x.name, his: x.n, mine: me.get(key)?.n ?? 0 }))
}

/** Les plus avancées d'abord ; celles dont on ne connaît pas le nombre de cartes à la fin. */
export function byProgress<T extends { key: string; his: number }>(rows: T[], total: (key: string) => number): T[] {
  const part = (x: T) => { const t = total(x.key); return t ? Math.min(1, x.his / t) : -1 }
  return [...rows].sort((a, b) => part(b) - part(a) || b.his - a.his || a.key.localeCompare(b.key))
}

/** Une extension chez deux personnes : ce que l'un a et pas l'autre. Les doubles d'abord (on les donne plus volontiers), puis les plus chères. */
export function swapSet<H extends { card: Card; qty: number }, M extends { card: Card; qty: number }>(key: string, his: H[], mine: M[], worth: (x: H | M) => number) {
  const inSet = (x: { card: Card }) => setKey(x.card.game, x.card.setId) === key
  const h = his.filter(inSet), m = mine.filter(inSet), has = (l: { card: Card }[]) => new Set(l.map(x => x.card.key))
  const hk = has(h), mk = has(m)
  const order = (a: H | M, b: H | M) => Number(b.qty > 1) - Number(a.qty > 1) || worth(b) - worth(a) || a.card.key.localeCompare(b.card.key)
  return { his: h, mine: m, get: h.filter(x => !mk.has(x.card.key)).sort(order), give: m.filter(x => !hk.has(x.card.key)).sort(order) }
}

/** Les extensions d'un groupe : celles que le plus de membres ont d'abord, puis celles où il y a le plus de cartes. */
export function groupSetList(counts: SetCount[], mine: { card: Card }[], meId: string): { key: string; game: GameId; setId: string; name: string; who: Map<string, number> }[] {
  const out = new Map<string, { name: string; who: Map<string, number> }>()
  const add = (key: string, name: string, who: string, n: number) => {
    const x = out.get(key) ?? { name: '', who: new Map<string, number>() }
    x.name ||= name
    x.who.set(who, (x.who.get(who) ?? 0) + n)
    out.set(key, x)
  }
  // Le nom de l'extension elle-même avant celui de ses séries spéciales
  for (const c of [...counts].sort((a, b) => Number(parentSet(a.set) !== a.set) - Number(parentSet(b.set) !== b.set))) add(setKey(c.game as GameId, c.set), c.name, c.who, c.n)
  for (const [key, x] of countSets(mine)) add(key, x.name, meId, x.n)
  const sum = (m: Map<string, number>) => [...m.values()].reduce((a, b) => a + b, 0)
  return [...out].map(([key, x]) => ({ key, ...splitKey(key), ...x })).sort((a, b) => b.who.size - a.who.size || sum(b.who) - sum(a.who) || a.key.localeCompare(b.key))
}

/** Le classement : du plus avancé au moins avancé. À égalité, même place. */
export function ranking<P extends { id: string }>(people: P[], who: Map<string, number>): { p: P; n: number; place: number }[] {
  const list = people.map(p => ({ p, n: who.get(p.id) ?? 0 })).sort((a, b) => b.n - a.n)
  return list.map(x => ({ ...x, place: list.findIndex(y => y.n === x.n) + 1 }))
}
