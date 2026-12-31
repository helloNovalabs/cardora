import { copiesOf, type Copy } from './copies'
import type { Owned } from './store'
import type { Card, Price } from './types'
import { canonVersion, type TcgdexVariants } from './versions'

/** Ce qu'il faut savoir d'une carte pour le master set : ses versions à avoir, et le prix de chacune quand on le connaît. */
export interface MasterInfo { versions: string[]; prices: Record<string, Price>; rarity?: string
  /** Ce que dessine le reflet de sa Reverse : le symbole de son type, « ball » pour un Dresseur, « energie » */
  foil?: string
  /** Le brillant exact de chaque version (lib/mirror), quand il ne suit pas les Reverse occidentales */
  foils?: Record<string, string>
  /** La vraie photo d'une version, quand on l'a */
  pics?: Record<string, string> }

const ORDER = ['normal', 'holo', 'first', 'reverse', 'reverse-pokeball', 'reverse-masterball', 'reverse-energie']
const rank = (v: string) => { const i = ORDER.indexOf(v); return i < 0 ? ORDER.length : i }
export const byVersion = (a: string, b: string) => rank(a) - rank(b) || a.localeCompare(b)

/** Les clés de prix TCGplayer (« reverse-holofoil » aujourd'hui, « reverseHolofoil » avant) et leur version. */
const TP_VERSION: Record<string, string> = {
  normal: 'normal', unlimited: 'normal', holofoil: 'holo', unlimitedholofoil: 'holo', reverseholofoil: 'reverse',
  '1stedition': 'first', '1steditionnormal': 'first', '1steditionholofoil': 'first',
}
export const tpVersion = (key: string): string | undefined => TP_VERSION[key.toLowerCase().replace(/-/g, '')]

/** Reverse distribués en récompense ou en coffret, pas dans les boosters : hors master set */
const PROMO_FOIL = /league|player|reward|cosmos|cracked|tinsel/

const stampsOf = (x: { stamp?: string | string[] }) => (Array.isArray(x.stamp) ? x.stamp : x.stamp ? [x.stamp] : [])
const isFirst = (s: string[]) => s.length === 1 && /^1/.test(s[0])
/** Toutes les impressions portent un tampon (30e Anniversaire) : il fait partie de la carte, ce n'est pas un tirage à part. */
export const allStamped = (d: TcgdexVariants) => !!d.variants_detailed?.length && d.variants_detailed.every(x => stampsOf(x).length > 0 && !isFirst(stampsOf(x)))

/**
 * Les versions d'une carte à avoir pour le master set : celles des boosters (Normale, Holo, Reverse, Reverse Pokéball…, 1re édition).
 * Les tirages à part (tampon de magasin, Cosmos, cartes géantes) ne comptent pas.
 */
export function masterVersions(d: TcgdexVariants, tpKeys: string[], ex = false): string[] {
  const tp = new Set(tpKeys.map(tpVersion).filter((v): v is string => !!v))
  const out = new Set<string>()
  const printed = allStamped(d)
  for (const x of d.variants_detailed ?? []) {
    if (x.size && !/^(standard|est[aá]ndar|padr[aã]o)$/i.test(x.size)) continue
    const stamps = printed ? [] : stampsOf(x)
    // `ex`, extensions de 2004 à 2007 : les Reverse des boosters portent le logo de l'extension (notées Normal, Holo ou Reverse), ce n'est pas un tampon d'avant-première
    if (ex && stamps.length === 1 && /logo/i.test(stamps[0])) { out.add('reverse'); continue }
    if (stamps.length) { if (isFirst(stamps)) out.add('first'); continue }
    const v = canonVersion(x.foil ? `${x.type ?? ''}-${x.foil}` : x.type ?? '')
    if (x.foil && (!v.startsWith('reverse-') || PROMO_FOIL.test(v))) continue
    if (v) out.add(v)
  }
  if (!d.variants_detailed?.length) {
    if (d.variants?.normal) out.add('normal')
    if (d.variants?.holo) out.add('holo')
    if (d.variants?.reverse) out.add('reverse')
    if (d.variants?.firstEdition) out.add('first')
  }
  // Vieilles séries (XY, Soleil et Lune) : TCGdex note « Normale » partout, TCGplayer connaît les vraies versions
  const bare = out.size === 0 || (out.size === 1 && out.has('normal'))
  if (bare && tp.size) return [...tp].sort(byVersion)
  // Une Holo sortie aussi en Normale dans un deck à part : seule la version des boosters compte
  if (out.has('normal') && out.has('holo') && tp.size && tp.has('normal') !== tp.has('holo')) out.delete(tp.has('normal') ? 'holo' : 'normal')
  return out.size ? [...out].sort(byVersion) : ['normal']
}

/** La case d'un exemplaire. Une carte ajoutée sans préciser est « Normale » : si elle n'existe qu'en Holo, elle remplit la case Holo. */
export function slotOf(v: string, versions: string[]): string | null {
  const c = canonVersion(v)
  // Carte à version unique : « Normale » ou « Holo », c'est la même carte
  return versions.includes(c) ? c : c === 'normal' || (c === 'holo' && versions.length === 1) ? versions[0] ?? null : null
}

/** Les exemplaires rangés par case. */
export function heldBySlot(copies: Copy[], versions: string[]): Record<string, Copy[]> {
  const out: Record<string, Copy[]> = {}
  for (const c of copies) { const s = slotOf(c.v, versions); if (s) (out[s] ??= []).push(c) }
  return out
}

/** L'exemplaire à retirer d'une case : un non scanné d'abord. */
export const copyToRemove = (list: Copy[]): Copy | undefined => list.find(c => c.qty > (c.scanned ?? 0)) ?? list[0]

const UNKNOWN: MasterInfo = { versions: ['normal'], prices: {} }
export const infoOf = (infos: Record<string, MasterInfo>, key: string) => infos[key] ?? UNKNOWN

/** La famille d'une case dans le compte : une carte qui n'existe qu'en une version n'est ni « Normale » ni « Holo » pour le collectionneur. */
export const SOLO = 'solo'
export const familyOf = (info: MasterInfo, v: string) => (info.versions.length === 1 ? SOLO : v)

export interface Tally { have: number; total: number; cost: number; unknown: number; value: number }
const zero = (): Tally => ({ have: 0, total: 0, cost: 0, unknown: 0, value: 0 })

/** Le compte du master set : en tout, et version par version (combien on en a, ce que ça vaut, ce qu'il reste à payer). */
export function masterStats(cards: Card[], infos: Record<string, MasterInfo>, owned: Record<string, Owned>, lang: string, eur: (p?: Price | null) => number | null) {
  const all = zero()
  const per: Record<string, Tally> = {}, rar: Record<string, Tally> = {}
  const full = new Set<string>(), left: number[] = []
  for (const c of cards) {
    const info = infoOf(infos, c.key)
    const held = owned[c.key] ? heldBySlot(copiesOf(owned[c.key], lang), info.versions) : {}
    for (const v of info.versions) {
      const n = (held[v] ?? []).reduce((k, x) => k + x.qty, 0)
      const p = eur(info.prices[v])
      if (!n && p != null) left.push(p)
      for (const t of [all, (per[familyOf(info, v)] ??= zero()), (rar[c.rarity ?? info.rarity ?? ''] ??= zero())]) {
        t.total++
        if (n) { t.have++; t.value += (p ?? 0) * n } else if (p == null) t.unknown++
        else t.cost += p
      }
    }
    if (info.versions.every(v => held[v])) full.add(c.key)
  }
  return { all, per: Object.entries(per).sort((a, b) => byVersion(a[0], b[0])), rar, full, left }
}

/** Quelques cartes hors de prix font tout le total : combien elles sont, et ce que coûte le reste. Rien si aucune ne pèse 10 % (et 100 €). */
export function withoutDear(left: number[]): { n: number; rest: number } | null {
  const all = left.reduce((a, b) => a + b, 0), dear = left.filter(p => p >= 100 && p >= all * .1)
  return dear.length && dear.length < left.length ? { n: dear.length, rest: all - dear.reduce((a, b) => a + b, 0) } : null
}

const PATTERNS: [RegExp, string][] = [
  [/poke ?ball/i, 'reverse-pokeball'], [/master ?ball/i, 'reverse-masterball'], [/energy/i, 'reverse-energie'], [/love ?ball/i, 'reverse-love-ball'],
  [/friend ?ball/i, 'reverse-copain-ball'], [/quick ?ball/i, 'reverse-rapide-ball'], [/dusk ?ball/i, 'reverse-sombre-ball'], [/team rocket/i, 'reverse-team-rocket'],
]
/** Les Reverse à motif sont des produits à part chez TCGplayer (« Exeggcute (Poke Ball Pattern) ») : leur prix, par numéro et version. */
export function patternPrices(cards: Card[], prices: Record<string, Price>): Record<string, Price> {
  const out: Record<string, Price> = {}
  for (const c of cards) {
    const tag = c.name.match(/\(([^()]*)\)\s*$/)?.[1]
    const v = tag && PATTERNS.find(([re]) => re.test(tag))?.[1]
    const n = parseInt(c.number, 10)
    if (v && n && prices[c.key]) out[`${n}|${v}`] ??= prices[c.key]
  }
  return out
}
/** Une photo prise à une autre carte (tcg.ts, borrowImages) : celle de la Normale, sans le motif. */
const borrowed = (c: Card) => { const id = c.image.match(/tcgplayer\.com\/product\/(\d+)_/)?.[1]; return !!id && id !== c.id }
/** Et leur photo : « Exeggcute (Poke Ball Pattern) » a la sienne, avec le motif. Jamais la photo de la Normale. */
export function patternPics(cards: Card[]): Record<string, string> {
  const out: Record<string, string> = {}
  for (const c of cards) {
    const tag = c.name.match(/\(([^()]*)\)\s*$/)?.[1]
    const v = tag && PATTERNS.find(([re]) => re.test(tag))?.[1], n = parseInt(c.number, 10)
    if (v && n && c.image && !borrowed(c)) out[`${n}|${v}`] ??= c.image
  }
  return out
}
export const patternKey = (c: Card, v: string) => `${parseInt(c.number, 10)}|${v}`
/** Ajoute ces prix aux cartes de l'extension. */
export function withPatternPrices(cards: Card[], infos: Record<string, MasterInfo>, pat: Record<string, Price>): Record<string, MasterInfo> {
  const out = { ...infos }
  for (const c of cards) {
    const info = infos[c.key]
    const n = /^\d+$/.test(c.number) ? Number(c.number) : 0
    if (!info || !n) continue
    const add = info.versions.filter(v => !info.prices[v] && pat[`${n}|${v}`])
    if (add.length) out[c.key] = { ...info, prices: { ...info.prices, ...Object.fromEntries(add.map(v => [v, pat[`${n}|${v}`]])) } }
  }
  return out
}
