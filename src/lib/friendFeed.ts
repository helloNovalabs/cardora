import { friendValue, readFeed, type Feed, type GroupCard, type News } from './friendData'
import { fairness, fromFriend, fromOwned, toBalance, total, type Item } from './trade'
import { unitValue, type Owned } from './store'

export { readFeed, type Feed }
/** Un échange possible avec un ami. sure : tous les prix sont connus. spare : ce que je donne, je l'ai en double (il ne l'a pas demandé). */
export interface Deal { who: string; give: Item[]; get: Item[]; cash: number; sure: boolean; spare?: boolean }

/** Toutes les façons de prendre 1 à 3 cartes. */
function hands<T>(l: T[]): T[][] {
  const out: T[][] = []
  l.forEach((a, i) => { out.push([a]); l.slice(i + 1).forEach((b, j) => { out.push([a, b]); l.slice(i + j + 2).forEach(c => out.push([a, b, c])) }) })
  return out
}
/** L'argent à ajouter pour tomber juste, en euros ronds. null : l'écart est trop grand pour proposer cet échange. Positif : c'est moi qui ajoute. */
function gap(give: Item[], get: Item[]): number | null {
  if (fairness(give, get, 0).fair === 'juste') return 0
  const diff = total(get) - total(give), cash = Math.round(diff)
  if (!cash || Math.abs(diff) > Math.max(total(give), total(get)) * .25) return null
  return ['juste', 'presque'].includes(fairness(give, get, cash).fair) ? cash : null
}
const score = (d: Deal) => d.give.length + d.get.length - (4 * Math.abs(d.cash)) / Math.max(1, total(d.get))
const better = (a: Deal, b: Deal) => Number(b.sure) - Number(a.sure) || Number(!!a.spare) - Number(!!b.spare) || score(b) - score(a) || total(b.get) - total(a.get)

/** Le meilleur échange avec chaque ami, les plus équilibrés d'abord. `busy` : ceux à qui un échange est déjà proposé. */
export function findDeals(feed: Pick<Feed, 'get' | 'give'>, owned: Record<string, Owned>, busy: Set<string>): Deal[] {
  const out: Deal[] = []
  for (const who of new Set(feed.get.map(x => x.who))) {
    if (busy.has(who)) continue
    const wantAll = feed.get.filter(x => x.who === who), hisAll = feed.give.filter(x => x.who === who).flatMap(x => owned[x.card.key] ?? [])
    const worth = (a: number | null, b: number | null) => (b ?? 0) - (a ?? 0)
    const want = wantAll.filter(x => friendValue(x) != null).sort((a, b) => worth(friendValue(a), friendValue(b))).slice(0, 8).map(fromFriend)
    const his = hisAll.filter(o => unitValue(o) != null).sort((a, b) => worth(unitValue(a), unitValue(b))).slice(0, 8).map(fromOwned)
    const all: Deal[] = []
    const gives = hands(his)
    for (const get of hands(want)) for (const give of gives) { const cash = gap(give, get); if (cash != null) all.push({ who, give, get, cash, sure: true }) }
    // Rien d'équilibré avec ses envies : une carte que j'ai en double
    if (!all.length) {
      const twice = Object.values(owned).filter(o => o.qty > 1)
      for (const x of want) for (const o of toBalance(twice, new Set([x.key]), total([x]))) { const give = [fromOwned(o)], cash = gap(give, [x]); if (cash != null) all.push({ who, give, get: [x], cash, sure: true, spare: true }) }
    }
    // Un prix manque des deux côtés : on montre l'idée, sans rien compter
    if (!all.length && hisAll.length && (want.length < wantAll.length || his.length < hisAll.length)) {
      const x = wantAll.find(c => friendValue(c) == null) ?? wantAll[0], o = hisAll.find(c => unitValue(c) == null) ?? hisAll[0]
      all.push({ who, give: [fromOwned(o)], get: [fromFriend(x)], cash: 0, sure: false })
    }
    if (all.length) out.push(all.sort(better)[0])
  }
  return out.sort(better)
}

/** Ce qu'un ami a ajouté le même jour : une seule nouvelle, avec sa plus belle carte devant. */
export interface Fresh { id: string; who: string; at: number; best: GroupCard; n: number }
export function groupNews(news: News[]): Fresh[] {
  const by = new Map<string, News[]>()
  for (const x of news) { const k = `${x.who}|${new Date(x.at).toDateString()}`; by.set(k, [...(by.get(k) ?? []), x]) }
  return [...by.values()].map(l => {
    const best = [...l].sort((a, b) => Number(!!b.card.image) - Number(!!a.card.image) || (friendValue(b) ?? 0) - (friendValue(a) ?? 0))[0], at = Math.max(...l.map(x => x.at))
    return { id: `${best.who}|${best.card.key}|${best.at}`, who: best.who, at, best, n: l.length }
  }).sort((a, b) => b.at - a.at)
}
