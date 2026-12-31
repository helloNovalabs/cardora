import { isFr } from './frNames'
import type { SetData } from './games'
import { kindOf, namer, type Item } from './sealedSearch'
import { setSealed, type Boxed } from './setSealed'
import { toEur } from './store'
import type { GameId } from './types'

/** Un produit d'une collection, et `opts` : ses modèles (Mini-boîte Évoli, Mentali…). Une seule photo par produit, jamais les lots. */
export type Tile = Item & Pick<Boxed, 'badge' | 'solo'>
export type Unit = Tile & { /** Le nom sans le modèle */ title: string; opts: (Tile & { label: string })[]; /** Le modèle le moins cher */ from: number | null }

const SHOP = /\b(costco|sam'?s club|walmart|target|gamestop|best buy|bj'?s|five below|dollar general|walgreens)\b/i
/** Plusieurs exemplaires vendus ensemble : carton, présentoir, « Set of 3 », « 5-Pack »… Un display de boosters n'en est pas un : c'est un produit à lui. */
export function isLot(name: string): boolean {
  if (/\bcase\b(?! file)/i.test(name) || /\bset of (\d+|two|three|four|five|six|eight|ten)\b/i.test(name) || /\bart bundle\b|\bhalf booster box\b|\bdeck pair\b/i.test(name)) return true
  if (/\btins? \d+-?pack\b|\b\d+-pack (mini |poke ball )?tins?\b|collector 3-pack|\bset \[.* & .*\]/i.test(name)) return true
  if (SHOP.test(name) && /\bbundle\b|\d-(pack|tin)\b|\+/i.test(name)) return true
  return /\bdisplay\b/i.test(name) && (!/\bbooster (pack |box )?display\b/i.test(name) || /\b(sleeved|bundle)\b/i.test(name))
}
/** Un carton ou un lot de magasin : jamais utile à l'unité, même quand rien d'autre n'est connu. */
const never = (n: string) => /\bcase\b(?! file)/i.test(n) || (SHOP.test(n) && isLot(n))

/** Les parenthèses qui changent vraiment le produit : l'édition. Le reste (« [Espeon] », « (Retail Version) ») est un modèle. */
const KEEP = /edition|unlimited|1st|premium|collector|exclusive\)?$/i
export const baseOf = (name: string) => name
  .replace(/\s*[[(]([^\])]*)[\])]/g, (m, x: string) => (/^(international|retail) (version|edition)$/i.test(x) || SHOP.test(x) || !KEEP.test(x) ? '' : m))
  .replace(/\bsleeved booster/i, 'Booster').replace(/\b(checklane|enhanced)\s+(?=(\d|one|two|three)?[- ]?(pack )?(pin )?blister)/i, '').replace(/\b(\d)[- ]pack (?:pin )?blister( pack)?\b/i, '$1-Pack Blister')
  .replace(/\s+/g, ' ').trim()

const words = (s: string) => new Set(s.toLowerCase().replace(/\(q\d \d{4}\)/g, ' ').replace(/[[(]?set of \w+[\])]?|\b(display|art bundle|bundle|case|pair|set|half)\b/g, ' ').split(/[^\p{L}\p{N}]+/u).filter(w => w.length > 1 || /\d/.test(w)).map(w => w.replace(/s$/, '')))
const within = (a: Set<string>, b: Set<string>) => [...a].every(w => b.has(w))
/** Seulement ce qui s'achète à l'unité. Un lot reste s'il est la seule trace d'un produit (deck vendu seulement par deux). */
export function noLots<T extends { x: { name: string } }>(list: T[]): T[] {
  const units = list.filter(i => !isLot(i.x.name)), known = units.flatMap(i => [words(i.x.name), words(baseOf(i.x.name))])
  const kept: Set<string>[] = []
  const lone = new Set([...list].filter(i => isLot(i.x.name) && !never(i.x.name)).sort((a, b) => Number(/display/i.test(a.x.name)) - Number(/display/i.test(b.x.name))).filter(i => {
    const w = words(i.x.name)
    if (known.some(k => within(w, k) || within(k, w)) || kept.some(k => within(w, k) || within(k, w))) return false
    kept.push(w); return true
  }))
  return list.filter(i => !isLot(i.x.name) || lone.has(i))
}

/** Le modèle, lu dans le nom affiché : « Mini-boîte 30e Anniversaire (Mentali) » → « Mentali ». */
export const labelOf = (name: string) => [...name.matchAll(/\(([^()]*)\)/g)].map(m => m[1].trim()).filter(Boolean).join(', ')

const EU = 'Version Europe'
/** Un modèle par produit : ceux d'une autre langue ou d'un autre pays aussi. */
export function groupUnits(list: (Tile & { title: string })[]): Unit[] {
  const by = new Map<string, (Tile & { title: string })[]>()
  for (const t of list) { const k = t.solo ? `solo${t.x.id}` : `${t.title.toLowerCase()}`; by.set(k, [...(by.get(k) ?? []), t]) }
  return [...by.values()].map(g => {
    const eur = (t: Tile) => (t.x.price?.est || t.x.price?.thin ? null : toEur(t.x.price))
    // Devant : le produit simple s'il existe, sinon le modèle le moins cher qui a une photo
    const plainOne = g.find(t => t.x.image && baseOf(t.x.name) === t.x.name)
    const lead = plainOne ?? [...g].sort((a, b) => Number(b.badge === EU) - Number(a.badge === EU) || Number(!a.x.image) - Number(!b.x.image) || (eur(a) ?? 1e9) - (eur(b) ?? 1e9))[0]
    const prices = g.map(eur).filter((v): v is number => v != null)
    return { ...lead, title: g.length > 1 ? lead.title : lead.name, badge: g.length > 1 && g.some(t => t.badge !== lead.badge) ? undefined : lead.badge, opts: g.map(t => ({ ...t, label: [labelOf(t.name), t.badge].filter(Boolean).join(', ') })), from: prices.length ? Math.min(...prices) : null }
  })
}

/** Les produits d'une collection, nommés dans la langue de l'appli. */
export async function setUnits(game: GameId, data: SetData): Promise<Unit[]> {
  const [l, nm] = await Promise.all([setSealed(game, data), namer(game, isFr())])
  return groupUnits(noLots(l).map(({ x, set, own, badge, solo }) => {
    // Un coffret sorti dans une seule langue : son vrai nom, sans traduction
    if (solo) return { x, set, setName: '', name: own!, title: own!, q: own!, kind: kindOf(own!), badge, solo }
    const i = nm.item(x, set), title = nm.item({ ...x, name: baseOf(x.name) }, set).name
    return { ...i, badge, title, name: isFr() && own ? own : i.name }
  }))
}
export const unitUrl = (game: GameId, setId: string, id: number) => `/produit/${game}/${encodeURIComponent(setId)}/${id}`
