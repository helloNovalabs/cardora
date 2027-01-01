import type { Copy } from './copies'
import { GAMES } from './games'
import { readTrade, type TradeLink } from './share'
import { toEur } from './store'
import type { Card, Price } from './types'

/** Ce qui arrive de la base vient en partie d'autres personnes : rien n'est cru sur parole, tout est vérifié et raccourci ici. */
export interface Person { id: string; pseudo: string; photo: string | null }
export interface Friend extends Person { show: boolean }
export interface FriendTrade { id: string; mine: boolean; who: string; link: string; status: 'new' | 'yes' | 'no'; at: number }
export interface Mine { pseudo: string | null; photo: string | null; show: boolean; code: string }
export interface Circle { me: Mine | null; friends: Friend[]; asked: Person[]; sent: Person[]; trades: FriendTrade[] }
export const NOBODY: Circle = { me: null, friends: [], asked: [], sent: [], trades: [] }
/** Un groupe : ses membres (leurs id), celui qui le gère, si j'y montre mes échanges, les invitations sans réponse. */
export interface Group { id: string; name: string; boss: string; show: boolean; members: string[]; waiting: number; pic?: string }
export interface GroupAsk { id: string; name: string; by: string; n: number; pic?: string }
/** mates : tous les autres membres de mes groupes, amis ou non. */
export interface Bands { groups: Group[]; invites: GroupAsk[]; mates: Friend[] }
export const NO_BANDS: Bands = { groups: [], invites: [], mates: [] }

type Bag = Record<string, unknown>
const bag = (v: unknown): Bag => (v && typeof v === 'object' && !Array.isArray(v) ? v as Bag : {})
const list = (v: unknown, n: number) => (Array.isArray(v) ? v.slice(0, n) : [])
const text = (v: unknown, n: number) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u202a-\u202e\u2066-\u2069]/g, '').trim().slice(0, n) : '')
const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 1e7 ? v : null)

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
export const isUuid = (v: unknown): v is string => typeof v === 'string' && UUID.test(v)
const PSEUDO = /^[A-Za-z0-9À-ÖØ-öø-ÿ_.-]{3,20}$/
export const okPseudo = (v: string) => PSEUDO.test(v)
/** L'ancien pseudo (libre) transformé en pseudo possible, pour le proposer. '' s'il n'en reste pas assez. */
export function suggestPseudo(v?: string) {
  const s = (v ?? '').normalize('NFC').trim().replace(/\s+/g, '_').replace(/[^A-Za-z0-9À-ÖØ-öø-ÿ_.-]/g, '').slice(0, 20)
  return okPseudo(s) ? s : ''
}
export const MAX_PHOTO = 60000
/** Une bannière : 1 080 × 360, ou l'image d'une carte. */
export const MAX_BANNER = 150000
export const readBanner = (v: unknown): string | null => (typeof v === 'string' && v.length <= MAX_BANNER && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(v) ? v : safePic(v) || null)
/** L'image d'un groupe : une carte, ou une petite photo recadrée. */
export const readCover = (v: unknown): string => (okPhoto(v) ? v : safePic(v))
export const okPhoto = (v: unknown): v is string => typeof v === 'string' && v.length <= MAX_PHOTO && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(v)

const person = (v: unknown): Person | null => {
  const x = bag(v)
  return isUuid(x.id) && typeof x.pseudo === 'string' && okPseudo(x.pseudo) ? { id: x.id, pseudo: x.pseudo, photo: okPhoto(x.photo) ? x.photo : null } : null
}
const some = <T>(l: (T | null)[]) => l.filter((x): x is T => x !== null)

export function readCircle(v: unknown, mates: Person[] = []): Circle {
  const x = bag(v), me = bag(x.me)
  const friends = some(list(x.friends, 500).map(f => { const p = person(f); return p && { ...p, show: bag(f).show === true } }))
  return {
    me: isUuid(me.code) ? { pseudo: typeof me.pseudo === 'string' ? me.pseudo : null, photo: okPhoto(me.photo) ? me.photo : null, show: me.show !== false, code: me.code } : null,
    friends, asked: some(list(x.asked, 500).map(person)), sent: some(list(x.sent, 500).map(person)),
    trades: some(list(x.trades, 30).map((t): FriendTrade | null => {
      const r = bag(t), at = Date.parse(String(r.at))
      return isUuid(r.id) && (friends.some(f => f.id === r.who) || mates.some(f => f.id === r.who)) && typeof r.link === 'string' && readTrade(r.link) && (r.status === 'new' || r.status === 'yes' || r.status === 'no')
        ? { id: r.id, mine: r.mine === true, who: r.who as string, link: r.link, status: r.status, at: Number.isFinite(at) ? at : 0 } : null
    })),
  }
}

/** Le parrainage : mes scans bonus, combien d'amis sont venus grâce à moi, combien attendent encore d'être mes amis. */
export interface Bonus { n: number; friends: number; wait: number; mine: 'wait' | 'done' | null }
export const GIFT = 50, GIFT_FRIENDS = 10
export function readBonus(v: unknown): Bonus | null {
  if (!v || typeof v !== 'object') return null
  const x = bag(v), n = (y: unknown) => Math.floor(num(y) ?? 0)
  return { n: n(x.n), friends: n(x.friends), wait: n(x.wait), mine: x.mine === 'wait' || x.mine === 'done' ? x.mine : null }
}
/** Ce qu'on voit d'un groupe en ouvrant son lien, avant de le rejoindre. */
export interface Peek { id: string; name: string; n: number; inside: boolean; pic: string }
export function readPeek(v: unknown): Peek | null {
  const x = bag(v), name = text(x.name, 40)
  return isUuid(x.id) && name ? { id: x.id, name, n: Math.max(1, Math.floor(num(x.n) ?? 1)), inside: x.in === true, pic: readCover(x.pic) } : null
}

export function readBands(v: unknown, pics?: unknown): Bands {
  const pic = (id: string) => { const u = readCover(bag(pics)[id]); return u ? { pic: u } : {} }
  const x = bag(v), count = (n: unknown) => (typeof n === 'number' && n > 0 ? Math.min(99, Math.floor(n)) : 0)
  return {
    groups: some(list(x.groups, 20).map((g): Group | null => { const r = bag(g), name = text(r.name, 40); return isUuid(r.id) && name ? { id: r.id, name, boss: isUuid(r.boss) ? r.boss : '', show: r.show === true, members: list(r.members, 60).filter(isUuid), waiting: count(r.waiting), ...pic(r.id) } : null })),
    invites: some(list(x.asked, 50).map((g): GroupAsk | null => { const r = bag(g), name = text(r.name, 40); return isUuid(r.id) && name ? { id: r.id, name, by: text(r.by, 20), n: Math.max(1, count(r.n)), ...pic(r.id) } : null })),
    mates: some(list(x.people, 700).map(f => { const p = person(f); return p && { ...p, show: bag(f).show === true } })),
  }
}

/** Les sites d'où viennent les photos de cartes. Une autre adresse n'est jamais ouverte : elle dirait à quelqu'un qui regarde, et d'où. */
const PICS = ['tcgdex.net', 'tcgplayer.com', 'pokemon.com', 'asia.pokemon-card.com', 'ygoprodeck.com', 'scryfall.io', 'lorcast.io', 'optcgapi.com', 'laststicker.com', 'ravensburger.com', 'd1i787aglh9bmb.cloudfront.net',
  'www.pokemon-card.com', 'static.wikia.nocookie.net', 'uvsultra.online', 'db.swdrenewedhope.com', 'api.gatcg.com', 'fowtcg.com', 'fowsim.s3.amazonaws.com', 'ws-tcg.com', 'www.dbs-cardgame.com', 'world.digimoncard.com', 'en.shadowverse-evolve.com', 'img.yugipedia.com', 'cmsassets.rgpub.io', 'www.takaratomy.co.jp',
  'upload.wikimedia.org', 'commons.wikimedia.org']
export function safePic(v: unknown) {
  if (typeof v !== 'string' || v.length > 400) return ''
  // Nos propres photos françaises (src/lib/frPhotos.ts)
  if (/^\/fr\/[a-z0-9-]+\/[A-Za-z0-9]+\.webp$/.test(v)) return v
  try {
    const u = new URL(v)
    return u.protocol === 'https:' && !u.username && !u.port && PICS.some(h => u.hostname === h || u.hostname.endsWith('.' + h)) ? u.href : ''
  } catch { return '' }
}
const ref = (v: unknown) => { const s = text(v, 120); return s && !s.includes('..') && !/[?#\\]/.test(s) ? s : '' }

export function readCard(v: unknown): Card | null {
  const c = bag(v), game = text(c.game, 40), id = ref(c.id), setId = ref(c.setId), name = text(c.name, 120), key = text(c.key, 260)
  if (!GAMES.some(g => g.id === game) || !id || !setId || !name || !key.startsWith(game + ':')) return null
  const e = bag(c.extra), ph = text(e.ph, 80), tw = text(e.tw, 90), k = text(e.k, 20)
  const setName = text(c.setName, 120), en = text(c.en, 120), rarity = text(c.rarity, 60)
  const langs = list(c.langs, 20).filter((l): l is string => typeof l === 'string' && /^[a-z-]{2,7}$/i.test(l))
  return {
    key, game, id, setId, number: text(c.number, 30) || (typeof c.number === 'number' ? String(c.number) : ''), name, image: safePic(c.image),
    ...(setName ? { setName } : {}), ...(en ? { en } : {}), ...(rarity ? { rarity } : {}), ...(langs.length ? { langs } : {}),
    ...(c.extra ? { extra: { team: text(e.team, 60), sub: text(e.sub, 80), rc: e.rc === true, code: text(e.code, 12), ...(typeof e.soon === 'string' && /^\d{4}(-\d\d){0,2}$/.test(e.soon) ? { soon: e.soon } : {}), ...(/^[a-z]+$/.test(k) ? { k } : {}), ...(typeof e.was === 'string' ? { was: text(e.was, 60) } : {}), ...(/^[\w./-]+$/.test(ph) && !ph.includes('..') ? { ph } : {}), ...(/^\*?\d+\/[\w. -]+$/.test(tw) && !tw.includes('..') ? { tw } : {}) } } : {}),
  }
}
function readPrice(v: unknown): Price | null {
  const p = bag(v), value = num(p.value)
  return value == null ? null : { value, currency: p.currency === 'USD' ? 'USD' : 'EUR', source: text(p.source, 40) }
}

/** Une carte d'un ami : combien il en a, son prix du jour, sa note si elle est gradée, et la version de chaque exemplaire. */
export interface FriendCard { card: Card; qty: number; price: Price | null; tag?: string; copies?: Copy[] }
/** versions : la base envoie les versions (supabase/016_progression.sql) ; sans ça, pas de master set à comparer. */
export interface FriendCards { cards: FriendCard[]; wish: FriendCard[]; versions?: boolean }
const copy = (v: unknown): Copy | null => {
  const x = bag(v), lang = text(x.lang, 8)
  return typeof x.v === 'string' && /^[a-z0-9-]{1,40}$/.test(x.v) && typeof x.qty === 'number' && Number.isInteger(x.qty) && x.qty > 0 ? { v: x.v, lang: /^[a-z-]{2,7}$/i.test(lang) ? lang : '', qty: Math.min(999, x.qty) } : null
}
const one = (x: unknown): FriendCard | null => {
    const o = bag(x), card = readCard(o.card)
    if (!card) return null
    const copies = some(list(o.copies, 40).map(copy))
    const by = text(o.by, 12), g = text(typeof o.g === 'number' ? String(o.g) : o.g, 6)
    return { card, qty: typeof o.qty === 'number' && Number.isInteger(o.qty) ? Math.min(999, Math.max(1, o.qty)) : 1, price: readPrice(o.price), ...(by && g ? { tag: `${by} ${g}` } : {}), ...(copies.length ? { copies } : {}) }
}
/** null : ce n'est pas (ou plus) un ami, ou il garde ses cartes pour lui. */
export function readFriendCards(v: unknown): FriendCards | null {
  if (!v || typeof v !== 'object') return null
  // Une carte gradée n'a pas de prix ici (celui de la carte nue tromperait) : elle passe d'après son prix nu, mais il n'est pas affiché
  const worth = (x: FriendCard) => toEur(x.price) ?? 0
  const sorted = (l: unknown, n: number) => some(list(l, n).map(one)).sort((a, b) => worth(b) - worth(a))
  return { cards: sorted(bag(v).cards, 5000), wish: sorted(bag(v).wish, 1000), ...(bag(v).versions === true ? { versions: true } : {}) }
}
/** Une carte dans un groupe, et la personne à qui elle est (ou qui la cherche). */
export interface GroupCard extends FriendCard { who: string }
export interface GroupTrade { id: string; from: string; to: string; link: string; at: number }
export interface GroupData { get: GroupCard[]; give: GroupCard[]; trades: GroupTrade[] }
export const readGroupCards = (v: unknown): GroupCard[] => some(list(v, 200).map((x): GroupCard | null => { const c = one(x), who = bag(x).who; return c && isUuid(who) ? { ...c, who } : null })).sort((a, b) => (toEur(b.price) ?? 0) - (toEur(a.price) ?? 0))
export function readGroup(v: unknown): GroupData | null {
  if (!v || typeof v !== 'object') return null
  const x = bag(v)
  return { get: readGroupCards(x.get), give: readGroupCards(x.give), trades: some(list(x.trades, 30).map((t): GroupTrade | null => {
    const r = bag(t), at = Date.parse(String(r.at))
    return isUuid(r.id) && isUuid(r.from) && isUuid(r.to) && typeof r.link === 'string' && readTrade(r.link) && Number.isFinite(at) ? { id: r.id, from: r.from, to: r.to, link: r.link, at } : null
  })) }
}
/** Dans un groupe : combien de cartes différentes un membre a dans une extension (supabase/016_progression.sql). */
export interface SetCount { who: string; game: string; set: string; name: string; n: number }
export const readGroupSets = (v: unknown): SetCount[] => some(list(v, 6000).map((x): SetCount | null => {
  const r = bag(x), game = text(r.game, 40), set = ref(r.set), n = Math.floor(num(r.n) ?? 0)
  return isUuid(r.who) && GAMES.some(g => g.id === game) && set && n > 0 ? { who: r.who, game, set, name: text(r.name, 120), n } : null
}))
/** Ce qui se passe chez mes amis : leurs ajouts récents, ce que je cherche chez eux, ce qu'ils cherchent chez moi. */
export interface News extends GroupCard { at: number }
export interface Feed { news: News[]; get: GroupCard[]; give: GroupCard[] }
export function readFeed(v: unknown): Feed | null {
  if (!v || typeof v !== 'object') return null
  const x = bag(v)
  return { get: readGroupCards(x.get), give: readGroupCards(x.give), news: some(list(x.news, 300).map((n): News | null => {
    const c = one(n), r = bag(n), at = num0(r.at)
    return c && at && isUuid(r.who) ? { ...c, who: r.who, at } : null
  })) }
}
const num0 = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v > 0 && v <= Date.now() + 864e5 ? v : null)
/** Son prix, sauf pour une carte gradée : seul son propriétaire sait ce qu'elle vaut. */
export const friendValue = (x: FriendCard) => (x.tag ? null : toEur(x.price))

/** « Vous pouvez vous arranger » : ses cartes que je veux, et mes cartes qu'il veut. */
export function arrange<T extends { card: Card }>(his: FriendCards, mine: T[], myWish: Set<string>) {
  const want = new Set(his.wish.map(w => w.card.key))
  return { get: his.cards.filter(c => myWish.has(c.card.key)), give: mine.filter(o => want.has(o.card.key)) }
}

/** L'échange vu de l'autre côté. */
export const flipTrade = (t: TradeLink): TradeLink => ({ give: t.get, get: t.give, cash: t.cash ? -t.cash : 0 })
/** Un échange avec un ami, toujours vu de mon côté. */
export function tradeOf(t: FriendTrade): TradeLink | null {
  const r = readTrade(t.link)
  return r && (t.mine ? flipTrade(r) : r)
}

/** Ce qui est nouveau pour moi : demandes et échanges reçus sans réponse, réponses à mes échanges pas encore vues. */
export const newsCount = (c: Circle, seen: Set<string>) =>
  c.asked.length + c.trades.filter(t => (t.mine ? t.status !== 'new' && !seen.has(t.id) : t.status === 'new')).length
