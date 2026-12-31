import { noSale, saneMarket, type LastSale } from './priceAvg'
import { cachedJson, cachedMap } from './cache'
import { boxRows, dayOf, euBox, euPrice, euRows, shinyOnly } from './euPrices'
import type { Card, GameId, Price, SetInfo } from './types'
import { USD_TO_EUR } from './rate'
import { groupDate } from './tcgDate'
import { boxContent, type Content } from './boxContent'
import { jpFlat, jpFoil } from './mirror'
import SEALED_PICS from '../data/sealedPics.json'
import BAD_PICS from '../data/badPics.json'

/** Données TCGplayer (via TCGCSV, mis à jour chaque jour) pour tous les jeux qui n'ont pas d'API à eux.
 *  Le site passe par /tcg/… (relayé par api/tcg.ts en ligne, et par Vite en local). */
const BASE = '/tcg'
const IMG = 'https://tcgplayer-cdn.tcgplayer.com/product/'

type G = { groupId: number; name: string; abbreviation?: string; isSupplemental: boolean; publishedOn: string }
type P = { productId: number; name: string; imageCount: number; extendedData: { name: string; value: string }[] }
type Pr = { productId: number; marketPrice: number | null; lowPrice: number | null; midPrice: number | null; subTypeName: string }

/** Ce qu'on garde d'un produit (le fichier complet est lourd). */
interface Lite { id: number; name: string; num?: string; r?: string; /** Type de carte (« Grass », « Trainer - Item »), seulement pour les Mirror japonaises */ t?: string; img: boolean; wide?: boolean; /** Ce qu'il y a dedans (produit fermé) */ in?: Content[] }
/** Carte qui se joue à l'horizontale, mais photographiée debout : les Sites de Sorcery, les champs de bataille de Riftbound. */
export const isWide = (cat: number, ext: { name: string; value: string }[] = []) =>
  ext.some(e => (cat === 77 && e.name === 'CardCategory' && e.value === 'Site') || (cat === 89 && e.name === 'Card Type' && /battlefield/i.test(e.value)))
export interface TcgSealed { id: number; name: string; image: string; price: Price | null; src: string; /** Ce qu'il y a dedans, quand le vendeur le dit */ in?: Content[] }

/** TCGplayer laisse parfois des codes de page web dans les noms (« Yugi&apos;s »). */
export const plain = (s: string) => s.replace(/&(apos|#39);/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&')
const today = () => new Date().toISOString().slice(0, 10)
const year = (d: string) => d.slice(0, 4)

/** Extensions TCGplayer sorties depuis longtemps et toujours vides (ni carte ni produit, vu le 13/12/2026) : cachées. */
const EMPTY_GROUPS = new Set([23692, 23797, 24003, 24002, 23406, 3186, 23326, 23347, 17673, 22892, 3117, 23370, 23404, 24435, 23357, 1083, 1103, 2338])

export async function tcgSets(cat: number): Promise<SetInfo[]> {
  const sets = await cachedMap<{ results: G[] }, SetInfo[]>(`${BASE}/${cat}/groups`, 24, d =>
    d.results.filter(g => !EMPTY_GROUPS.has(g.groupId)).map(g => ({ id: String(g.groupId), name: plain(g.name), total: 0, date: groupDate(g.publishedOn), code: g.abbreviation })))
  const t = today()
  return [...sets]
    .sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''))
    .map(s => ({ ...s, soon: (s.date ?? '') > t, group: !s.date ? 'Autres' : s.date > t ? 'À venir' : year(s.date) }))
}

/** Une carte à code pour le jeu en ligne (« Code Card - … ») : ni une carte à collectionner ni du scellé, jamais montrée. */
export const isCodeCard = (p: { name: string; r?: string }) => /\bcode card\b/i.test(p.name) || /^code card$/i.test(p.r ?? '')

/** Photos annoncées mais introuvables, « Image Coming Soon », dos de carte à la place du recto (relevé du 31/12/2026) : la carte prend la photo de sa jumelle. */
const NOT_A_PHOTO = new Set<number>(BAD_PICS)
const inside = (text?: string) => { const c = boxContent(text); return c.length ? { in: c } : {} }
async function products(cat: number, group: string) {
  const all = await cachedMap<{ results: P[] }, Lite[]>(`${BASE}/${cat}/${group}/products`, 24, d =>
    d.results.map(p => {
      const ext = (n: string) => p.extendedData?.find(e => e.name === n)?.value
      return { id: p.productId, name: plain(p.name), num: ext('Number'), r: ext('Rarity'), img: p.imageCount > 0, ...(cat === 85 && /mirror|pattern/i.test(p.name) ? { t: ext('CardType') } : {}), ...(isWide(cat, p.extendedData) ? { wide: true } : {}), ...(ext('Number') ? {} : inside(ext('CardText'))) }
    }))
  // Après le cache : une liste gardée avant ce tri est triée aussi
  return all.filter(p => !isCodeCard(p)).map(p => (p.img && NOT_A_PHOTO.has(p.id) ? { ...p, img: false } : p))
}

/** Prix du marché de chaque produit (normal d'abord, sinon foil / holo). */
type Fig = { v: number | null; low: number | null; foil?: number | null; normal?: boolean; /** La Reverse, quand elle est vendue à part */ rev?: [number, number | null]; /** Pas de vente récente : la dernière connue (prix, jour) */ last?: LastSale }
/** Les dernières ventes connues des produits sans prix du jour (scripts/dernieres-ventes.py). */
export const lastSales = (cat: number) => cachedMap<Record<string, LastSale>, Record<string, LastSale>>(`/data/ventes/${cat}.json`, 24, d => d, false).catch((): Record<string, LastSale> => ({}))
export async function tcgPrices(cat: number, group: string) {
  const all = await cachedMap<{ results: Pr[] }, Record<number, Fig>>(`${BASE}/${cat}/${group}/prices`, 6, d => {
    const out: Record<number, Fig> = {}, revs: Record<number, [number, number | null]> = {}
    // La Reverse en dernier : elle est parfois écrite avant la Holo, et son prix devenait celui de la carte
    const late = (p: Pr) => Number(p.subTypeName === 'Reverse Holofoil')
    for (const p of [...d.results].sort((x, y) => late(x) - late(y))) {
      const v = saneMarket(p.marketPrice, p.lowPrice)
      const cur = out[p.productId]
      const normal = p.subTypeName === 'Normal'
      if (p.subTypeName === 'Reverse Holofoil' && v != null) revs[p.productId] = [v, p.lowPrice]
      // Deux versions : le prix de la Normale, et celui de la brillante à part
      if (cur?.normal && !normal) { cur.foil ??= v; if (cur.v == null && cur.low == null) { cur.v = v; cur.low = p.lowPrice } }
      else if (!cur || (normal && !cur.normal) || (cur.v == null && v != null)) out[p.productId] = { v: v ?? cur?.v ?? null, low: p.lowPrice, normal, foil: normal ? cur?.v ?? null : null }
    }
    for (const i in revs) out[i].rev = revs[i]
    return out
  })
  const none = Object.entries(all).filter(([, x]) => x.v == null && !x.last)
  if (none.length) { const t = await lastSales(cat); for (const [id, x] of none) if (Array.isArray(t[id])) x.last = t[id] }
  return all
}

/** Le chiffre d'une carte. Sans aucune annonce aujourd'hui, elle n'a plus de ligne dans les prix du jour : on reprend sa dernière vente connue. */
async function figs(cat: number, pr: Record<number, Fig>, ids: number[]) {
  const t = ids.some(i => !pr[i]) ? await lastSales(cat) : {}
  return (i: number): Fig | undefined => pr[i] ?? (Array.isArray(t[i]) ? { v: null, low: null, last: t[i] } : undefined)
}
const unsold = (x: Fig): Price | null => { const p = noSale(x.low, x.last); return p && { value: null, low: x.low, currency: 'USD', source: '', ...p, ...(x.foil != null ? { by: { foil: x.foil } } : {}) } }
const priceOf = (x?: Fig): Price | null => !x ? null : x.v == null ? unsold(x) :
  { value: x.v, low: x.low, currency: 'USD', source: 'TCGplayer (via TCGCSV)', ...(x.foil != null ? { by: { foil: x.foil } } : {}) }

/** Le prix du jour d'une carte : européen quand on l'a, sinon américain. */
export async function tcgCardPrice(cat: number, group: string, id: string): Promise<Price | null> {
  const [pr, eu] = await Promise.all([tcgPrices(cat, group), euRows(cat)])
  const fig = await figs(cat, pr, [Number(id)])
  return euPrice(eu?.[id], priceOf(fig(Number(id))), shinyOnly(cat, pr[Number(id)]?.normal), dayOf(eu), cat === 85)
}

export const tcgImage = (id: number | string, size: '200w' | '400w' | 'in_1000x1000' = '400w') => `${IMG}${id}_${size}.jpg`

/** Un produit scellé (boîte, booster, kit d'avant-première…) et pas une carte : ni numéro ni vraie rareté.
 *  TCGplayer met parfois la rareté « None » sur le scellé (Dragon Ball Super, Final Fantasy). */
const SEALED_NAME = /\b(booster (box|pack|case|display|bundle)|box case|prerelease (player )?(kit|pack)|player kit|starter (deck|set)|trial deck|challenger series deck|expansion (pack|deck set)|deck set|draft set|collectors? (pack|set)|collection box|gift box|phat pack|(battle|strike|core|amp) pack|battle matrix|card game\b.*\bset|bundle|display|playmat|sleeves|deck box)\b/i
/** Quick Starter Gift Set (Japon, 1998) : ses 50 cartes n'ont ni numéro ni rareté, ce ne sont pas des produits fermés. */
const GIFT_CARDS = [672673, 672722]
/** Des produits que TCGplayer range parmi les cartes, sans numéro et avec la rareté « None » : jouets Bakugan, coffrets, decks, carnets de jetons. */
const NOT_A_CARD = /^(bakugan|(core|deka|mythic series|platinum series|nova|.*series) bakugan)\b.*\b(pack|figure|brawl)|\baction figure\b|\b(clash|expert|boss|champion|starter|intro|demo|competitive|campaign) decks?\b|\b(set|draft|ultimate|turbo|starter|anniversary) box\b|\bbox set\b|anniversary box|\bbaku-tin\b|^legends collection pack|collection set \d{4} box|premium pack set|expansion set -|^judge pack vol|blitz box$|kit box$|^challenger series:.* decks\b|special edition tin|art book|PR card collection|kaiju booster$|energon edition$|^naruto boruto card game:|^collector's selection vol|punch card token sheet|tournament pack vol/i
export function isSealed(p: { id?: number; num?: string; r?: string; name: string }): boolean {
  if (p.num || (p.id && p.id >= GIFT_CARDS[0] && p.id <= GIFT_CARDS[1])) return false
  // « Event Pack 14 », « Judge Pack Vol.17 -Event- », « Special Anniversary Pack 2020 » : des paquets fermés aussi
  return !p.r || SEALED_NAME.test(p.name) || (/^none$/i.test(p.r) && NOT_A_CARD.test(p.name)) || (/^none$/i.test(p.r) && !/\bDLC\b/.test(p.name) && /^[^(]*\b(card game|pack|set|deck|kit|case|value box)( \d{1,4})?( vol\.? ?\d+)?( -[^-]*-)?$/i.test(p.name.trim()))
}

/** Seulement les numéros et les noms d'une extension (sans les prix) : pour chercher vite une carte dans tout un jeu. */
export const tcgNames = async (cat: number, group: string) => (await products(cat, group)).filter(p => p.num).map(p => ({ number: p.num!, name: p.name }))

export async function tcgSet(game: GameId, cat: number, group: string) {
  const [list, pr, sets, eu, box] = await Promise.all([products(cat, group), tcgPrices(cat, group).catch(() => ({} as Record<number, Fig>)), tcgSets(cat), euRows(cat), boxRows(cat)])
  const info = sets.find(s => s.id === group) ?? { id: group, name: group, total: 0 }
  const fig = await figs(cat, pr, list.map(p => p.id))
  const prices: Record<string, Price> = {}
  const cards: Card[] = []
  const sealed: TcgSealed[] = []
  for (const p of list) {
    const price = priceOf(fig(p.id))
    if (isSealed(p)) {
      sealed.push({ id: p.id, name: p.name, image: p.img ? tcgImage(p.id) : '', price: euBox(box, p.id, price), src: `${cat}/${group}/${p.id}`, ...(p.in ? { in: p.in } : {}) })
      continue
    }
    const key = `${game}:${p.id}`
    const best = euPrice(eu?.[p.id], price, shinyOnly(cat, pr[p.id]?.normal), dayOf(eu), cat === 85)
    if (best) prices[key] = best
    cards.push({ key, game, id: String(p.id), setId: group, setName: info.name, number: p.num ?? '', name: p.name, rarity: p.r, image: p.img ? tcgImage(p.id) : '', ...(p.wide ? { extra: { wide: true } } : {}) })
    const v = cat === 85 ? jpFoil(group, p.name, p.t) : undefined
    if (v) cards[cards.length - 1].extra = { v }
  }
  // Sans photo : celle de la même carte dans l'extension (variante « Master Ball », « Foil »…),
  // sinon dans l'autre édition de l'extension (« 2nd Edition », « Unlimited »…)
  borrowImages(cards, list)
  if (cards.some(c => !c.image)) {
    const twin = sets.find(s => s.id !== group && sameSetName(s.name, info.name))
    if (twin) borrowImages(cards, await products(cat, twin.id).catch(() => [] as Lite[]))
  }
  // La photo est celle de la Normale, ou une image à plat : Cardora dessine le brillant dessus
  for (const c of cards) if (c.extra?.v && c.image && (jpFlat(group) || !c.image.includes(`/${c.id}_`))) c.extra.foil = c.extra.v
  cards.sort((a, b) => (a.number ? 0 : 1) - (b.number ? 0 : 1) || a.number.localeCompare(b.number, 'en', { numeric: true }) || a.name.localeCompare(b.name))
  sealedPictures(sealed)
  const eurs = (x: TcgSealed) => (x.price?.value ?? 0) * (x.price?.currency === 'USD' ? USD_TO_EUR : 1)
  sealed.sort((a, b) => eurs(b) - eurs(a))
  return { set: { ...info, total: cards.length }, cards, prices, sealed }
}

/** Le nom d'une carte sans sa variante entre parenthèses ou crochets à la fin. */
const baseName = (n: string) => n.replace(/(\s*[([][^)\]]*[)\]])+\s*$/, '').trim().toLowerCase()
/** Aucune vente ni annonce connue : le prix de la version normale de la même carte (même nom, même numéro), dit comme un minimum. */
export function cheapestTwin(cards: Card[], prices: Record<string, Price>) {
  // « BD/W73-E026SPMb » et « BD/W73-E026 » : la même carte
  const id = (c: Card) => (/\d/.test(c.number) ? c.number.replace(/(\d)\s?[A-Za-z★*]+( [A-Z]+)?$/, '$1') + '|' + baseName(c.name) : '')
  const eur = (p: Price) => p.value! * (p.currency === 'USD' ? USD_TO_EUR : 1)
  const low = new Map<string, Price>()
  for (const c of cards) { const p = prices[c.key], k = id(c); if (k && p?.value != null && !p.est && baseName(c.name) === c.name.trim().toLowerCase() && (!low.has(k) || eur(p) < eur(low.get(k)!))) low.set(k, p) }
  for (const c of cards) { const p = low.get(id(c)); if (p && prices[c.key]?.value == null) prices[c.key] = { value: p.value, currency: p.currency, source: 'Version la moins chère', est: 'min' } }
}
/** Deux éditions de la même extension (« X » et « X (2nd Edition) », « X [Unlimited] »…). */
export const sameSetName = (a: string, b: string) => {
  const ed = /(\s*[([](1st|2nd|3rd|first|second|unlimited|limited)?\s*(edition|printing)?[)\]])+\s*$/i
  return a !== b && (ed.test(a) || ed.test(b)) && a.replace(ed, '').trim().toLowerCase() === b.replace(ed, '').trim().toLowerCase()
}
/** Donne aux cartes sans photo celle d'une carte de même numéro et même nom (hors variante). */
export function borrowImages(cards: Card[], donors: { id: number; name: string; num?: string; img: boolean }[]) {
  const pic = new Map<string, number>()
  for (const d of donors) if (d.img && d.num) { const k = d.num + '|' + baseName(d.name); if (!pic.has(k)) pic.set(k, d.id) }
  for (const c of cards) if (!c.image && c.number) { const id = pic.get(c.number + '|' + baseName(c.name)); if (id) c.image = tcgImage(id) }
}

/** Nom d'un produit scellé pour comparer ; `loose` oublie aussi la variante entre crochets (« [Tyranitar] »). */
const boxName = (n: string, loose = false) => n.toLowerCase()
  .replace(/[[(][^\])]*\b(set of \d+|\d+ ?ct|edition|print(ing)?|unlimited)\b[^\])]*[\])]/g, ' ')
  .replace(loose ? /[[(][^\])]*[\])]/g : /[[(\])]/g, ' ')
  .replace(/[^a-z0-9]+/g, ' ').trim()
/** Le produit que contient une caisse, un présentoir ou un lot, du plus proche au plus lointain. */
const CONTAINS: [RegExp, string][] = [
  [/ case$/, ''], [/ display case$/, ''], [/ booster (display )?case$/, ' booster box'], [/ booster (display )?case$/, ' booster display'], [/ display$/, ''],
  [/ packs? art bundle$/, ' pack'], [/ sleeved booster (packs?( art bundle)?|pack case|case)$/, ' booster pack'], [/ packs$/, ' pack'], [/ art bundle$/, ''],
]
/** Scellé sans photo : celle retrouvée sur un site officiel, sinon celle du produit contenu (la caisse montre sa boîte, le lot son booster). */
export function sealedPictures(list: Pick<TcgSealed, 'id' | 'name' | 'image'>[], found: Record<string, string | number> = SEALED_PICS) {
  const strict = new Map<string, string>(), loose = new Map<string, string>()
  const known = (x: { id: number }) => { const v = found[x.id]; return typeof v === 'number' ? tcgImage(v) : v ?? '' }
  for (const x of list) if (x.image) for (const [m, k] of [[strict, boxName(x.name)], [loose, boxName(x.name, true)]] as const) if (!m.has(k)) m.set(k, x.image)
  for (const x of list) {
    if (x.image) continue
    x.image = known(x)
    if (x.image) continue
    const n = boxName(x.name), forms = CONTAINS.filter(([re]) => re.test(n)).map(([re, to]) => n.replace(re, to))
    x.image = strict.get(n) ?? forms.map(f => strict.get(f)).find(Boolean) ?? forms.map(f => loose.get(f)).find(Boolean) ?? ''
  }
}

/** Produits scellés d'une extension (displays, boosters, coffrets…) avec leur photo et leur prix. */
export async function tcgSealed(cat: number, group: string) {
  return (await tcgSet('x', cat, group)).sealed
}

/** Prix à jour d'un produit scellé noté « cat/groupe/id ». */
export async function tcgSealedPrice(src: string): Promise<Price | null> {
  const [cat, group, id] = src.split('/')
  const [pr, box] = await Promise.all([tcgPrices(Number(cat), group), boxRows(Number(cat))])
  const fig = await figs(Number(cat), pr, [Number(id)])
  return euBox(box, id, priceOf(fig(Number(id))))
}

/** Parmi ces produits suivis (« cat/groupe/id »), ceux dont le prix vient de Cardmarket : leurs relevés d'avant, en dollars, ne se comparent plus. */
export async function euroSealed(srcs: string[]): Promise<Set<string>> {
  const out = new Set<string>()
  await Promise.all(srcs.map(async s => { const [cat, , id] = s.split('/'); if ((await boxRows(Number(cat)))?.[id]) out.add(s) }))
  return out
}

/** L'image d'une extension (son booster, sinon sa boîte, sinon sa plus belle carte), gardée sur l'appareil. */
const COVERS_KEY = 'cardora-covers-3' // -3 : les photos officielles comptent aussi ; -2 : les anciennes images (parfois une carte) sont oubliées
let covers: Record<string, string> | null = null
const coverWait = new Map<string, Promise<string>>()
let running = 0
const queue: (() => void)[] = []
const slot = () => new Promise<void>(r => { if (running < 3) { running++; r() } else queue.push(() => { running++; r() }) })
const free = () => { running--; queue.shift()?.() }
export function tcgCoverCached(cat: number, group: string): string | undefined {
  if (!covers) try { covers = JSON.parse(localStorage.getItem(COVERS_KEY) ?? '{}') } catch { covers = {} }
  return covers![`${cat}/${group}`]
}
export function tcgCover(cat: number, group: string): Promise<string> {
  const k = `${cat}/${group}`
  const known = tcgCoverCached(cat, group)
  if (known !== undefined) return Promise.resolve(known)
  if (!coverWait.has(k)) coverWait.set(k, (async () => {
    await slot()
    try {
      const res = await fetch(`${BASE}/${k}/products`)
      if (!res.ok) throw new Error('HTTP ' + res.status)
      const all = ((await res.json()) as { results: P[] }).results
      const official = SEALED_PICS as Record<string, string | number>
      const sealedOnly = all.filter(p => !isCodeCard(p) && (p.imageCount > 0 || official[p.productId]) && !p.extendedData.some(e => e.name === 'Number' || e.name === 'Rarity'))
      // Jamais une carte (choix de l'utilisateur) : le booster, sinon la boîte, sinon rien (logo du jeu et nom)
      const pick = [/booster pack/i, /\bpack\b/i, /booster (box|display)/i, /./]
        .map(re => sealedOnly.find(p => re.test(p.name) && !/case|bundle of|lot/i.test(p.name))).find(Boolean)
      const own = pick && pick.imageCount < 1 ? official[pick.productId] : undefined
      const url = !pick ? '' : typeof own === 'string' ? own : tcgImage(own ?? pick.productId, '200w')
      covers![k] = url
      try { localStorage.setItem(COVERS_KEY, JSON.stringify(covers)) } catch { /* plein */ }
      return url
    } catch { return '' } finally { free() }
  })())
  return coverWait.get(k)!
}

/** Une extension TCGplayer retrouvée par son nom (cartes, photos, prix), ou null (pour Yu-Gi-Oh!). */
export async function tcgSetByName(game: GameId, cat: number, setName: string): Promise<(Awaited<ReturnType<typeof tcgSet>> & { alias?: boolean }) | null> {
  const groups = await cachedMap<{ results: G[] }, { id: number; name: string }[]>(`${BASE}/${cat}/groups`, 24, d => d.results.map(g => ({ id: g.groupId, name: g.name })))
  const n = setName.trim().toLowerCase()
  const g = groups.find(x => x.name.toLowerCase() === n) ?? groups.find(x => x.name.toLowerCase().replace(/^the /, '') === n.replace(/^the /, ''))
  if (g) return tcgSet(game, cat, String(g.id))
  // Pas le même nom des deux côtés (« 2014 Mega-Tin… », « 2014 Mega-Tins… ») : table faite d'après les numéros des cartes (scripts/ygo-groupes.py)
  const alias = cat === 2 ? (await cachedJson<Record<string, number[]>>('/data/ygo-groupes.json', 24).catch((): Record<string, number[]> => ({})))[setName.trim()] : undefined
  const parts = await Promise.all((alias ?? []).map(id => tcgSet(game, cat, String(id))))
  if (!parts.length) return null
  // Ce groupe peut contenir d'autres extensions : on y prend des prix, jamais des cartes en plus (`alias`)
  return { ...parts[0], cards: parts.flatMap(p => p.cards), prices: Object.assign({}, ...parts.map(p => p.prices)) as Record<string, Price>, alias: true }
}

/** Toutes les cartes d'une extension TCGplayer retrouvée par son nom, avec numéro, rareté et prix (pour Yu-Gi-Oh!). */
export async function tcgRowsByName(cat: number, setName: string): Promise<{ num: string; r?: string; price: Price }[]> {
  const r = await tcgSetByName('x', cat, setName)
  return (r?.cards ?? []).flatMap(c => { const price = r!.prices[c.key]; return c.number && price ? [{ num: c.number, r: c.rarity, price }] : [] })
}
