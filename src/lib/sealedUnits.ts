import { isFr } from './frNames'
import type { SetData } from './games'
import { kindOf, namer, type Item } from './sealedSearch'
import { name30 } from './names30'
import { familyOf, frProducts } from './nomsProduits'
import { langPics, picLang } from './photosLangues'
import { loadProducts } from './products'
import { setSealed, type Boxed } from './setSealed'
import { toEur } from './store'
import type { GameId } from './types'

/** Un produit d'une collection : une photo par produit et par modèle, jamais les lots. */
export type Tile = Item & Pick<Boxed, 'badge' | 'solo'>
export type Unit = Tile & { /** Le nom affiché, avec le modèle */ title: string; /** Commun aux modèles d'un même produit */ family: string; opts: (Tile & { label: string })[]; /** Le modèle le moins cher */ from: number | null; /** 0 : de cette extension ; plus : il en mélange plusieurs */ far?: number }

const SHOP = /\b(costco|sam'?s club|walmart|target|gamestop|best buy|bj'?s|five below|dollar general|walgreens)\b/i
/** Tous les decks d'une extension, un présentoir de decks, un carton : personne ne l'achète à l'unité, et chaque deck a déjà sa case. */
const WHOLE = /\ball \d+ intro\b|\bintro (pack )?display\b|\b(theme|tournament|starter|structure) deck (display )?box$|\b(event|starter|structure|theme) decks? display\b|\bplayer starter display\b|\bspeed duel decks: .* display\b|\btournament collection display\b|\bmaster carton\b|\bkit \(\d+-pack\)/i
/** Plusieurs exemplaires vendus ensemble : carton, présentoir, « Set of 3 », « 5-Pack »… Un display de boosters n'en est pas un : c'est un produit à lui. */
export function isLot(name: string): boolean {
  if (/\bcase\b(?! file)/i.test(name) || /\b(?:set|bundle) of (\d+|two|three|four|five|six|eight|ten)\b/i.test(name) || /\bart bundle\b|\bhalf booster box(es)?\b|\bdeck pair\b/i.test(name)) return true
  if (WHOLE.test(name)) return true
  if (/\btins? \d+-?pack\b|\b\d+-pack (mini |poke ball )?tins?\b|collector 3-pack|\bset \[.* & .*\]/i.test(name)) return true
  if (/\btins?\b.* \+ /i.test(name)) return true
  if (SHOP.test(name) && /\bbundle\b|\d-(pack|tin)\b|\+/i.test(name)) return true
  return /\bdisplay\b/i.test(name) && (!/\bbooster (pack |box )?display\b/i.test(name) || /\b(sleeved|bundle)\b/i.test(name))
}
/** Un carton ou un lot de magasin : jamais utile à l'unité, même quand rien d'autre n'est connu. */
const never = (n: string) => WHOLE.test(n) || /\b(set|bundle) of \w+|\btins? \d+-?pack\b|\btins?\b.* \+ |\bart bundle\b/i.test(n) || /\bcase\b(?! file)/i.test(n) || (SHOP.test(n) && isLot(n))

/** Le tirage : « [1st Edition] », « (Unlimited Edition) », « - Unlimited Edition ». Le même produit, à un autre prix. */
const PRINT = /\s*(?:[[(](?:20\d\d )?(?:1st|unlimited|limited|revised unlimited)(?: edition)?[\])]|- (?:1st|unlimited) edition\b)/gi
/** Les parenthèses qui changent vraiment le produit : l'édition. Le reste (« [Espeon] », « (Retail Version) ») est un modèle. */
const KEEP = /edition|unlimited|1st|premium|collector|exclusive\)?$/i
export const baseOf = (name: string) => name
  .replace(/(?:\s+-)?\s+(?:north american|worldwide) english\b/i, '').replace(/([[(])(?:north american|worldwide) english\s+/i, '$1')
  // Le même emballage : 1re édition ou réimpression, sous étui carton, à suspendre en magasin
  .replace(PRINT, ' ').replace(/\bsleeved (?=(\w+ )?boosters?\b)/i, '').replace(/\b(booster) (hanger|retail) pack\b/i, '$1 Pack')
  .replace(/\s*[[(]([^\])]*)[\])]/g, (m, x: string) => (/^(international|retail) (version|edition)$/i.test(x) || SHOP.test(x) || !KEEP.test(x) ? '' : m))
  .replace(/\bsleeved booster/i, 'Booster').replace(/\b(checklane|enhanced)\s+(?=(\d|one|two|three)?[- ]?(pack )?(pin )?blister)/i, '').replace(/\b(\d)[- ]pack (?:pin )?blister( pack)?\b/i, '$1-Pack Blister')
  .replace(/\s+/g, ' ').trim()

const words = (s: string) => new Set(s.toLowerCase().replace(/\(q\d \d{4}\)/g, ' ').replace(/[[(]?(set|bundle) of \w+[\])]?|\b(display|art bundle|bundle|case|pair|set|half)\b/g, ' ').split(/[^\p{L}\p{N}]+/u).filter(w => w.length > 1 || /\d/.test(w)).map(w => w.replace(/(x)es$|s$/, '$1')))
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

/** Ce qui ne change pas le produit : le pays, la taille du carton, le magasin. */
const SAME = /version|impression|1re édition|édition illimitée|édition limitée|à suspendre|^magasin$|\b(1st|unlimited|limited) edition|sous étui|emballage réduit|édition europe|carton|\b[13]-tab\b|exclusive|^lot de \d|^(set|bundle) of/i
const parts = (name: string) => [...name.matchAll(/[[(]([^()[\]]*)[\])]/g)].map(m => m[1].trim()).filter(Boolean)
/** Le modèle seul : « Mentali », « Pikachu et Gruikui ». Vide pour un booster : ses illustrations sont le même produit. */
export const modelOf = (t: Pick<Tile, 'name' | 'kind' | 'x'> & { title: string }) =>
  t.kind === 'display' || (t.kind === 'booster' && !/blister/i.test(t.x.name)) ? '' : parts(t.name).filter(p => !SAME.test(p) && !SHOP.test(p) && !t.title.includes(p)).join(', ')

type Named = Tile & { title: string; family?: string }
const EU = 'Version Europe'
/** Un exemplaire de chaque produit, chaque modèle à part (Mini-boîte Mentali, Mini-boîte Mew…). `opts` : le même vendu en plusieurs versions (Europe, magasin). */
export function groupUnits(list: Named[]): Unit[] {
  const by = new Map<string, Map<string, Named[]>>()
  for (const t of list) {
    const fam = t.solo ? `solo${t.x.id}` : (t.family ?? t.title).toLowerCase(), m = by.get(fam) ?? new Map<string, Named[]>(), k = t.solo ? '' : `${t.title} ${modelOf(t)}`.toLowerCase()
    m.set(k, [...(m.get(k) ?? []), t]); by.set(fam, m)
  }
  const eur = (t: Tile) => (t.x.price?.est || t.x.price?.thin ? null : toEur(t.x.price))
  return [...by].flatMap(([family, models]) => [...models.values()].map((g): Unit => {
    // Devant : le produit simple s'il existe, sinon la version d'Europe, sinon la moins chère qui a une photo
    const plainOne = g.find(t => t.x.image && baseOf(t.x.name) === t.x.name)
    const lead = plainOne ?? [...g].sort((a, b) => Number(!a.x.image) - Number(!b.x.image) || Number(b.badge === EU) - Number(a.badge === EU) || (eur(a) ?? 1e9) - (eur(b) ?? 1e9))[0]
    const prices = g.map(eur).filter((v): v is number => v != null), model = lead.solo ? '' : modelOf(lead)
    return {
      ...lead, family, title: lead.solo ? lead.name : model ? `${lead.title} – ${model}` : lead.title, badge: g.some(t => t.badge !== lead.badge) ? undefined : lead.badge,
      opts: g.map(t => ({ ...t, label: [labelOf(t.name), t.badge].filter((v, i, l) => v && !(i && l[0]?.includes('version internationale'))).join(', ') })), from: prices.length ? Math.min(...prices) : null,
    }
  }))
}

/** L'ordre d'une étagère : boosters, displays, lots de boosters, coffrets Dresseur d'élite, coffrets, blisters, boîtes, decks. */
const SHELF: RegExp[] = [/^(?!.*(blister|bundle|box|display|collection box|tin\b)).*booster|collection pack$/i, /booster (box|display)/i, /booster bundle|gift bundle/i, /elite trainer box|trove/i]
export function shelf(t: Pick<Tile, 'kind' | 'x'>): number {
  const i = SHELF.findIndex(re => re.test(t.x.name))
  return i >= 0 ? i : t.kind === 'deck' ? 8 : /blister/i.test(t.x.name) ? 5 : /mini tin/i.test(t.x.name) ? 7 : /\btins?\b/i.test(t.x.name) ? 6 : t.kind === 'booster' ? 0 : t.kind === 'display' ? 1 : 4
}

/** Les produits d'une collection, nommés dans la langue de l'appli. */
export async function setUnits(game: GameId, data: SetData): Promise<Unit[]> {
  const lang = picLang(game)
  const [l, nm, inLang] = await Promise.all([setSealed(game, data), namer(game, isFr()), langPics(lang)])
  const poke = isFr() && game === 'pokemon', known = poke ? await frProducts() : undefined
  const kept = noLots(l.map(b => (/\[[^\]]*$/.test(b.x.name) ? { ...b, x: { ...b.x, name: b.x.name + ']' } } : b)))
  const far = new Map(kept.map(b => [b.x.id, b.far ?? 0]))
  const units = groupUnits(kept.map(({ x, set, own, badge, solo }) => {
    // Le nom de l'emballage français. Deux fiches du même nom : un seul produit. La photo est celle de la langue du catalogue
    const box = known?.(x), pic = inLang(x.id) || (lang === 'fr' && box?.pic)
    if (pic) x = { ...x, image: pic }
    if (solo && box?.name) own = box.name
    // Un coffret sorti dans une seule langue : son vrai nom, sans traduction
    if (solo) return { x, set, setName: '', name: own!, title: own!, q: own!, kind: kindOf(own!), badge, solo }
    if (box?.name) { const one = box.name.replace(/ \((1re édition|édition illimitée( révisée)?)\)/, ''); return { ...nm.item(x, set), badge, title: one, name: box.name, family: familyOf(one) } }
    const i = nm.item(x, set), title = nm.item({ ...x, name: baseOf(x.name) }, set).name, fr = poke ? name30(x.name) : undefined
    if (fr) return { ...i, badge, title: fr, name: fr, family: title }
    return { ...i, badge, title, name: isFr() && own ? own : i.name }
  }))
  return units.map((u, i) => ({ u, i })).sort((a, b) => (far.get(a.u.x.id) ?? 0) - (far.get(b.u.x.id) ?? 0) || shelf(a.u) - shelf(b.u) || a.i - b.i).map(o => ({ ...o.u, far: far.get(o.u.x.id) ?? 0 }))
}

/** L'extension où compter chaque produit : celle du catalogue « Produits ». Un coffret qui mélange trois extensions n'est compté qu'une fois. */
export async function setShelf(game: GameId, data: SetData): Promise<Unit[]> {
  const [units, all] = await Promise.all([setUnits(game, data), loadProducts(game).catch(() => [])])
  const home = new Map(all.flatMap(p => p.ids.map(i => [i, p] as const))), seen = new Set<number>()
  return units.filter(u => {
    const at = u.opts.map(o => home.get(o.x.id)).filter(p => p !== undefined)
    // Pas encore dans le catalogue : tout juste ajouté chez TCGplayer, on le montre
    if (!at.length) return !foreign(u.badge)
    // Deux fiches réunies en un seul produit : une seule case ici aussi
    const p = at.find(p => p.set === data.set.id && !seen.has(p.id))
    if (p) seen.add(p.id)
    return !!p
  })
}
/** En français, un produit vendu seulement dans une autre langue n'est pas montré dans les listes. */
export const foreign = (badge?: string) => isFr() && /^En |États-Unis/.test(badge ?? '')
export const unitUrl = (game: GameId, setId: string, id: number) => `/produit/${game}/${encodeURIComponent(setId)}/${id}`
