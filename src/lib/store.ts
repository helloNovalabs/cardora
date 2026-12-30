import { putSafe } from './cache'
import { parentSet } from './subSeries'
import { isSport } from './sport'
import { USD_TO_EUR, loadRate } from './rate'
import { condRate, langRate } from './langPrice'
import { canonVersion } from './versions'
import { useSyncExternalStore } from 'react'
import type { Card, GameId, Price } from './types'
import { getAppLang } from './i18n'
import { getPokeLang } from './pokeLang'
import { migrateYgo } from './ygo'
import { addCopy, copiesOf, removeCopy, takeCopies, withCopies, type Copy, type Cond } from './copies'

/** `buy` = prix payé pour UNE carte (facultatif, saisi par la personne). */
export interface Owned { card: Card; qty: number; price: Price | null; addedAt: number; buy?: number | null; grade?: Grade | null; lang?: string
  /** Vraie date d'achat notée par la personne (sinon on prend la date d'ajout dans Cardora). */
  boughtAt?: number | null
  /** Prix de vente visé (pour une) : Cardora prévient quand la carte l'atteint. */
  sell?: number | null
  /** Le prix noté par la personne pour UNE carte (en euros), et quand. Il ne sert que si aucun prix trouvé ne compte. */
  mine?: { v: number; at: number } | null
  /** Combien d'exemplaires ont été ajoutés en scannant la carte (jamais plus que qty). */
  scanned?: number
  /** Le détail des exemplaires (version, langue, état). Absent sur les fiches d'avant : une Normale dans `lang`. */
  copies?: Copy[] }
/** Au moins un exemplaire a été ajouté par scan : la carte a le badge « Scannée ». */
export const isScanned = (o: Owned) => (o.scanned ?? 0) > 0
/** Date d'achat : celle notée par la personne, sinon le jour où l'objet a été ajouté. */
export const boughtOn = (x: { boughtAt?: number | null; addedAt: number }) => x.boughtAt ?? x.addedAt
/** Une date en « 2026-12-03 » (pour les champs date) et l'inverse (midi, heure locale). */
export const dayInput = (t: number) => new Date(t).toLocaleDateString('sv-SE')
export const fromDayInput = (v: string) => { const t = new Date(v + 'T12:00').getTime(); return Number.isFinite(t) ? Math.min(t, Date.now()) : null }
/** Carte gradée : société (PSA, CGC…), note, et sa valeur gradée notée par la personne (en euros). */
export interface Grade { by: string; g: string; value?: number | null; auto?: boolean; est?: boolean
  /** Combien d'exemplaires sont gradés (absent : tous), et le numéro de certificat de l'étiquette. */
  n?: number; cert?: string
  /** Le 10 au-dessus du 10 (Pristine chez CGC, Black Label chez BGS…), et les quatre sous-notes de BGS : centrage, coins, bords, surface. */
  top?: boolean; subs?: string[] }
/* auto = valeur mise par Cardora (remplacée dès que la personne note la sienne) ; est = c'est une estimation, pas de vraies ventes de cette note */

/** Ce que vaut UNE carte : sa valeur gradée si elle est notée, sinon le prix du marché (brut). */
export function unitValue(o: Owned): number | null {
  const raw = copiesValue(o), v = o.grade?.value
  if (v == null) return raw
  const n = gradedQty(o)
  // Un exemplaire gradé parmi d'autres : la moyenne, qui multipliée par la quantité donne le bon total
  return n >= o.qty || raw == null ? v : (v * n + raw * (o.qty - n)) / o.qty
}
/** Combien d'exemplaires de cette fiche sont gradés. */
export const gradedQty = (o: Owned) => (o.grade ? Math.min(o.grade.n ?? o.qty, o.qty) : 0)
/** Le prix d'UN exemplaire : celui de sa version (Reverse, Holo…) quand on le connaît, selon sa langue et son état. */
export function copyValue(price: Price | null | undefined, c: { v: string; lang?: string; cond?: Cond }, card?: Card | null): number | null {
  const base = counted(price)
  if (base == null) return null
  const own = price!.by?.[canonVersion(c.v)]
  const eur = own != null ? toEur({ ...price!, value: own })! : base
  return eur * langRate(card, price, c.lang, eur) * condRate(card, c.cond)
}
/** Le prix noté par la personne, tant qu'aucun prix trouvé ne compte dans les totaux. Un vrai prix passe devant. */
export const noted = (o: Owned | null | undefined) => (o?.mine && counted(o.price) == null ? o.mine : null)
/** « 1 200,50 » → 1200.5 ; null si ce n'est pas un montant. */
export function parseEuro(s: string): number | null {
  const x = s.replace(/[\s€]/g, '').replace(',', '.')
  if (!/^\d+(\.\d*)?$|^\.\d+$/.test(x)) return null
  const n = Math.round(Number(x) * 100) / 100
  return n > 0 && n < 1e7 ? n : null
}
/** Plusieurs exemplaires différents : la moyenne (multipliée par la quantité, elle donne le bon total). */
function copiesValue(o: Owned): number | null {
  const own = noted(o)
  if (own) return own.v
  const base = toEur(o.price)
  if (base == null || o.qty <= 0 || (!o.copies?.length && !o.lang)) return base
  const l = copiesOf(o, o.lang ?? 'fr'), n = l.reduce((k, c) => k + c.qty, 0)
  return n ? l.reduce((k, c) => k + copyValue(o.price, c, o.card)! * c.qty, 0) / n : base
}
export interface Followed { game: GameId; setId: string; name: string; total: number; logo?: string }

export type SealedKind = 'booster' | 'display' | 'etb' | 'coffret' | 'tin' | 'deck'
/** Objet scellé (booster, display, coffret…). Les prix sont saisis par la personne : on n'a pas de source gratuite. */
export interface Sealed {
  id: string; game: GameId; kind: SealedKind; name: string; setName?: string; logo?: string
  qty: number; buy: number | null; value: number | null; valueAt: number | null; addedAt: number
  boughtAt?: number | null
  /** Vraie photo du produit (TCGplayer) */
  image?: string
  /** Produit TCGplayer « jeu/extension/produit » : le prix se met à jour tout seul */
  src?: string
  /** Moyennes 7 et 30 jours (en euros), d'après les relevés du matin de Cardora */
  avg7?: number | null
  avg30?: number | null
}
/** Une photo par jour de ce que vaut tout (cartes + scellé), et de ce qui a été payé. */
export interface Snap { d: string; v: number; cards: number; sealed: number }
export interface State { owned: Record<string, Owned>; followed: Followed[]; sealed?: Sealed[]; history?: Snap[]; wish?: Record<string, Wish>; alerts?: Alerts; sales?: Sale[]
  /** Budget pour la liste « À acheter » (en euros), gardé dans la collection pour suivre sur tous les appareils. */
  budget?: number | null
  /** Les derniers scans, rangés ou non : rien de ce qu'on scanne n'est perdu. */
  scans?: ScanLog[] }
/** Un produit scellé reconnu par un scan. */
export interface ScanItem { game: GameId; setName: string; name: string; kind: SealedKind; image?: string; src: string }
/** Un scan : la carte ou le produit reconnu, et où il a été rangé (rien : il attend). */
export interface ScanLog { id: string; at: number; card?: Card; item?: ScanItem; price?: Price | null; lang?: string; v?: string; grade?: Grade; done?: 'owned' | 'wish' | 'sealed' }
/** Une vente : combien de cartes, à quel prix (pour une), les frais (en tout) et ce qu'elles avaient coûté (pour une, si noté). */
export interface Sale { id: string; card: Card; qty: number; price: number; fees: number; buy: number | null; at: number; grade?: Grade | null; lang?: string; boughtAt?: number
  /** Les exemplaires vendus (version, langue…), remis tels quels si on annule la vente. */
  copies?: Copy[] }
/** Alertes : `email` = la personne veut un e-mail quand une envie atteint son prix cible (accord donné dans l'appli). */
export interface Alerts { email?: boolean }
/** Une carte voulue, et le prix auquel on veut l'acheter. */
export interface Wish { card: Card; price: Price | null; target: number | null; addedAt: number }

const KEY = 'cardora-collection-v1'
let state: State = load()
const subs = new Set<() => void>()

function load(): State {
  try {
    const raw = localStorage.getItem(KEY)
    // Anciennes fiches Yu-Gi-Oh! (une pour toutes les éditions) : passées à leur impression
    if (raw) return migrateYgo(JSON.parse(raw) as State)
  } catch { /* rien */ }
  return { owned: {}, followed: [] }
}
/** Le dernier texte lu ou écrit sur l'appareil par cet onglet, et si l'écriture a marché (iPhone plein : non). */
let written: string | null = null, stored = true
try { written = localStorage.getItem(KEY) } catch { /* pas de stockage */ }
export const isStored = () => stored
/** Un autre onglet a changé la collection : on la reprend, sinon le prochain ajout fait ici l'effacerait. */
export function takeOtherTab() {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw || raw === written || !stored) return
    state = migrateYgo(JSON.parse(raw) as State)
    written = raw
    subs.forEach(f => f())
  } catch { /* illisible : on garde la nôtre */ }
}
if (typeof window !== 'undefined' && typeof document !== 'undefined') {
  window.addEventListener('storage', e => { if (e.key === KEY) takeOtherTab() })
  document.addEventListener('visibilitychange', () => { if (!document.hidden) takeOtherTab() })
}
function save(next: State, fromCloud = false) {
  state = next
  const raw = JSON.stringify(state)
  stored = putSafe(KEY, raw, true)
  if (stored) written = raw
  subs.forEach(f => f())
  if (!fromCloud) onLocalChange?.()
}

/** Appelé après chaque changement fait sur cet appareil (sert à enregistrer dans le compte). */
let onLocalChange: (() => void) | null = null
export const setOnLocalChange = (f: (() => void) | null) => { onLocalChange = f }
export const getState = () => state
/** Remplace la collection par celle venue du compte (sans la renvoyer en ligne). */
export const replaceState = (s: State) => save(s, true)

// Nouveau taux du dollar : les totaux se recalculent tout de suite
void loadRate().then(ch => { if (ch) { state = { ...state }; subs.forEach(f => f()) } })

export function useCollection() {
  return useSyncExternalStore(f => { subs.add(f); return () => subs.delete(f) }, () => state)
}

export function addCard(card: Card, price: Price | null, set?: Followed, opts?: { scanned?: boolean; v?: string; lang?: string; cond?: Cond }) {
  const cur = state.owned[card.key]
  const lang = opts?.lang ?? cur?.lang ?? langFor(card)
  const base: Owned = { ...cur, card, price: price ?? cur?.price ?? null, qty: cur?.qty ?? 0, addedAt: cur?.addedAt ?? Date.now(), buy: cur?.buy ?? null, grade: cur?.grade ? { ...cur.grade, n: gradedQty(cur) } : null, lang: cur?.lang ?? lang }
  const copies = addCopy(cur ? copiesOf(cur, defaultLang(card.game)) : [], { v: opts?.v ?? 'normal', lang, cond: opts?.cond, scanned: opts?.scanned })
  const owned = { ...state.owned, [card.key]: withCopies(base, copies) }
  let followed = state.followed
  if (set && !followed.some(f => f.game === set.game && f.setId === set.setId)) followed = [set, ...followed]
  save({ ...state, owned, followed })
}

export function removeCard(key: string, which?: { v: string; lang: string; cond?: Cond }) {
  const cur = state.owned[key]
  if (!cur) return
  const owned = { ...state.owned }
  const left = removeCopy(copiesOf(cur, defaultLang(cur.card.game)), which)
  if (left.length) owned[key] = withCopies(cur, left)
  else delete owned[key]
  save({ ...state, owned })
}

/** Remet une fiche telle quelle (« Annuler » après un retrait : prix payé, note et exemplaires compris). */
export function restoreCard(o: Owned) {
  save({ ...state, owned: { ...state.owned, [o.card.key]: o } })
}

/** Remet plusieurs fiches comme avant un ajout groupé (undefined : la carte n'y était pas). */
export function restoreCards(before: Record<string, Owned | undefined>) {
  const owned = { ...state.owned }
  for (const [k, o] of Object.entries(before)) if (o) owned[k] = o; else delete owned[k]
  save({ ...state, owned })
}

/** Nom, extension et photo en français posés sur des cartes déjà rangées ou vendues (le prix et les exemplaires ne changent pas). */
export function relabel(cards: Card[]) {
  const owned = { ...state.owned }, wish = { ...(state.wish ?? {}) }
  const by = new Map(cards.map(c => [c.key, c]))
  const put = (o: Card): Card => { const c = by.get(o.key); return c ? { ...o, name: c.name, en: c.en, image: c.image, setName: c.setName } : o }
  for (const c of cards) {
    if (owned[c.key]) owned[c.key] = { ...owned[c.key], card: put(owned[c.key].card) }
    if (wish[c.key]) wish[c.key] = { ...wish[c.key], card: put(wish[c.key].card) }
  }
  if (cards.length) save({ ...state, owned, wish, sales: state.sales?.map(x => (by.has(x.card.key) ? { ...x, card: put(x.card) } : x)) })
}
/** Pareil pour le scellé rangé avec son nom américain. */
export function relabelSealed(names: Record<string, { name: string; setName: string }>) {
  if (Object.keys(names).length) save({ ...state, sealed: (state.sealed ?? []).map(x => (names[x.id] ? { ...x, ...names[x.id] } : x)) })
}

export function updatePrices(prices: Record<string, Price>) {
  let changed = false
  const owned = { ...state.owned }
  for (const k in prices) {
    const o = owned[k]
    const n = prices[k], c = o?.price
    if (o && (n?.value !== c?.value || n?.avg30 !== c?.avg30 || n?.avg7 !== c?.avg7 || JSON.stringify(n?.by) !== JSON.stringify(c?.by))) { owned[k] = { ...o, price: n }; changed = true }
  }
  if (changed) save({ ...state, owned })
}

/** La rareté des cartes rangées sans elle (ajoutées depuis la recherche ou le scanner). */
export function setRarities(found: Record<string, string>) {
  const owned = { ...state.owned }
  let changed = false
  for (const k in found) if (owned[k] && !owned[k].card.rarity) { owned[k] = { ...owned[k], card: { ...owned[k].card, rarity: found[k] } }; changed = true }
  if (changed) save({ ...state, owned })
}

/** Prix du jour du scellé suivi (en euros), tous d'un coup : le total ne bouge qu'une fois. */
export function updateSealedPrices(found: Record<string, number>) {
  if (!Object.keys(found).length) return
  const now = Date.now()
  save({ ...state, sealed: (state.sealed ?? []).map(x => (found[x.id] == null ? x : { ...x, value: round(found[x.id]), valueAt: now })) })
}

/** Moyennes 7 et 30 jours du scellé suivi, tirées des relevés du matin de Cardora (en euros). */
export function updateSealedAvg(avg: Record<string, { avg7: number | null; avg30: number | null }>) {
  let changed = false
  const sealed = (state.sealed ?? []).map(x => {
    const a = avg[x.id]
    if (!a || (a.avg7 === (x.avg7 ?? null) && a.avg30 === (x.avg30 ?? null))) return x
    changed = true
    return { ...x, avg7: a.avg7, avg30: a.avg30 }
  })
  if (changed) save({ ...state, sealed })
}

export function follow(f: Followed) {
  if (state.followed.some(x => x.game === f.game && x.setId === f.setId)) return
  save({ ...state, followed: [f, ...state.followed] })
}

/** Met à jour le nombre de cartes d'un classeur déjà suivi (s'il a changé). */
export function refreshFollowed(f: Followed) {
  const cur = state.followed.find(x => x.game === f.game && x.setId === f.setId)
  if (!cur || (cur.total === f.total && cur.name === f.name)) return
  save({ ...state, followed: state.followed.map(x => (x === cur ? { ...cur, ...f } : x)) })
}
/** Le nom français des classeurs suivis avec leur nom américain. */
export function renameFollowed(name: (f: Followed) => string) {
  const followed = state.followed.map(f => { const n = name(f); return n === f.name ? f : { ...f, name: n } })
  if (followed.some((f, i) => f !== state.followed[i])) save({ ...state, followed })
}
export function unfollow(game: GameId, setId: string) {
  save({ ...state, followed: state.followed.filter(x => !(x.game === game && x.setId === setId)) })
}

export function setGrade(key: string, grade: Grade | null) {
  const cur = state.owned[key]
  if (!cur) return
  save({ ...state, owned: { ...state.owned, [key]: { ...cur, grade } } })
}

/** Ajoute UN exemplaire gradé : les autres exemplaires de la même carte gardent leur prix brut.
 *  Une fiche ne porte qu'une note : si une autre note y est déjà, la meilleure reste. false : la note existante a été gardée. */
export function addGraded(card: Card, price: Price | null, grade: Grade, opts?: { lang?: string }): boolean {
  const cur = state.owned[card.key], old = cur?.grade, n = cur ? gradedQty(cur) : 0
  addCard(card, price, undefined, { scanned: true, lang: opts?.lang })
  const same = old && old.by === grade.by && old.g === grade.g
  if (old && !same && parseFloat(old.g) >= parseFloat(grade.g)) return false
  setGrade(card.key, { ...grade, n: same ? n + 1 : 1 })
  return true
}

/** Langue d'une carte par défaut : celle des données du jeu (Pokémon et Yu-Gi-Oh! en français, japonais pour Pokémon japonais, sinon anglais). */
export const defaultLang = (g: GameId) => (g === 'pokemon' ? getPokeLang() : g === 'yugioh' || (isSport(g) && g !== 'f1' && g !== 'baseball' && getAppLang() !== 'en') ? 'fr' : g === 'pokemonjp' ? 'ja' : g === 'pokemonzh' ? 'zh' : 'en')
/** La langue proposée pour une carte : celle du jeu, sauf si la carte n'existe pas dans cette langue. */
export const langFor = (c: Card) => { const d = defaultLang(c.game); return !c.langs?.length || c.langs.includes(d) ? d : c.langs[0] }
export function setCardLang(key: string, lang: string) {
  const cur = state.owned[key]
  if (!cur) return
  // Écran d'avant (une seule langue) : tous les exemplaires passent dans cette langue
  let list: Copy[] = []
  for (const c of copiesOf(cur, defaultLang(cur.card.game))) for (let k = 0; k < c.qty; k++) list = addCopy(list, { v: c.v, lang, cond: c.cond, scanned: k < (c.scanned ?? 0) })
  save({ ...state, owned: { ...state.owned, [key]: withCopies(cur, list) } })
}

export function setBuy(key: string, buy: number | null) {
  const cur = state.owned[key]
  if (!cur || cur.buy === buy) return
  save({ ...state, owned: { ...state.owned, [key]: { ...cur, buy } } })
}
export function setSell(key: string, sell: number | null) {
  const cur = state.owned[key]
  if (!cur || (cur.sell ?? null) === sell) return
  save({ ...state, owned: { ...state.owned, [key]: { ...cur, sell } } })
}
/** Note (ou retire) mon prix pour une carte. */
export function setMine(key: string, v: number | null) {
  const cur = state.owned[key]
  if (!cur) return
  const { mine: _old, ...rest } = cur
  save({ ...state, owned: { ...state.owned, [key]: v == null ? rest : { ...rest, mine: { v, at: Date.now() } } } })
}
export function setBought(key: string, at: number | null) {
  const cur = state.owned[key]
  if (!cur || (cur.boughtAt ?? null) === at) return
  save({ ...state, owned: { ...state.owned, [key]: { ...cur, boughtAt: at } } })
}

// ----- Envies -----
export function toggleWish(card: Card, price: Price | null) {
  const wish = { ...(state.wish ?? {}) }
  if (wish[card.key]) delete wish[card.key]
  else wish[card.key] = { card, price, target: null, addedAt: Date.now() }
  save({ ...state, wish })
}
export function setWishTarget(key: string, target: number | null) {
  const w = state.wish?.[key]
  if (!w || w.target === target) return
  save({ ...state, wish: { ...state.wish, [key]: { ...w, target } } })
}
/** Mon budget pour la liste « À acheter » (null : pas de budget). */
export function setBudget(v: number | null) {
  const budget = v != null && v > 0 ? Math.round(v * 100) / 100 : null
  if ((state.budget ?? null) === budget) return
  const { budget: _old, ...rest } = state
  save(budget == null ? rest : { ...rest, budget })
}
export function setWishPrice(key: string, price: Price) {
  const w = state.wish?.[key]
  if (!w || w.price?.value === price.value) return
  save({ ...state, wish: { ...state.wish, [key]: { ...w, price } } })
}

// ----- Scellé -----
export function saveSealed(x: Sealed) {
  const list = state.sealed ?? []
  const next = list.some(s => s.id === x.id) ? list.map(s => (s.id === x.id ? x : s)) : [x, ...list]
  save({ ...state, sealed: next })
}
export function deleteSealed(id: string) {
  save({ ...state, sealed: (state.sealed ?? []).filter(s => s.id !== id) })
}
/** Range un produit scanné. Le même produit au même prix payé : la quantité augmente. Renvoie son id. */
export function addSealedItem(x: ScanItem, price: Price | null | undefined, qty: number, buy: number | null): string {
  const same = (state.sealed ?? []).find(s => s.src === x.src && (s.name === x.name || !/^Blister/.test(s.name + x.name)) && (s.buy ?? null) === buy)
  if (same) { saveSealed({ ...same, qty: same.qty + qty }); return same.id }
  const id = freshId(), eur = toEur(price), now = Date.now()
  saveSealed({ id, game: x.game, kind: x.kind, name: x.name, setName: x.setName || undefined, image: x.image || undefined, src: x.src, qty, buy, value: eur == null ? null : round(eur), valueAt: eur == null ? null : now, addedAt: now })
  return id
}

// ----- Mes scans -----
export const MAX_SCANS = 60
const freshId = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36)
/** Note ce qui vient d'être scanné (le plus récent en premier). */
export function logScans(list: Omit<ScanLog, 'id' | 'at'>[]): string[] {
  if (!list.length) return []
  const at = Date.now(), add = list.map(x => ({ ...x, id: freshId(), at }))
  save({ ...state, scans: [...add, ...(state.scans ?? [])].slice(0, MAX_SCANS) })
  return add.map(x => x.id)
}
export function editScan(id: string | undefined, patch: Partial<ScanLog>) {
  if (!id || !state.scans?.some(x => x.id === id)) return
  save({ ...state, scans: state.scans.map(x => (x.id === id ? { ...x, ...patch } : x)) })
}
export function dropScans(ids: string[]) {
  save({ ...state, scans: (state.scans ?? []).filter(x => !ids.includes(x.id)) })
}

/** Valeur d'un objet scellé : le prix saisi, sinon le prix payé (on le dit dans l'interface). */
export const sealedUnit = (x: Sealed) => x.value ?? x.buy ?? 0

// ----- Totaux pour l'investissement -----
export function totals(s: State) {
  const owned = Object.values(s.owned)
  const sealed = s.sealed ?? []
  const cards = owned.reduce((n, o) => n + (unitValue(o) ?? 0) * o.qty, 0)
  const sealedV = sealed.reduce((n, x) => n + sealedUnit(x) * x.qty, 0)
  // Plus-value : seulement sur ce dont on connaît le prix d'achat
  let paid = 0, worth = 0, tracked = 0
  for (const o of owned) if (o.buy != null) { paid += o.buy * o.qty; worth += (unitValue(o) ?? 0) * o.qty; tracked += o.qty }
  for (const x of sealed) if (x.buy != null) { paid += x.buy * x.qty; worth += sealedUnit(x) * x.qty; tracked += x.qty }
  return { cards, sealed: sealedV, total: cards + sealedV, paid, worth, gain: worth - paid, tracked }
}

const today = () => new Date().toLocaleDateString('sv-SE') // AAAA-MM-JJ, heure locale

/** Note la valeur du jour (une seule ligne par jour, mise à jour si elle change). */
export function snapshot() {
  const t = totals(state)
  if (t.total <= 0 && !(state.history?.length)) return
  const d = today()
  const snap: Snap = { d, v: round(t.total), cards: round(t.cards), sealed: round(t.sealed) }
  const h = state.history ?? []
  const last = h[h.length - 1]
  if (last?.d === d && last.v === snap.v && last.sealed === snap.sealed) return
  const next = last?.d === d ? [...h.slice(0, -1), snap] : [...h, snap]
  save({ ...state, history: next.slice(-730) })
}
const round = (n: number) => Math.round(n * 100) / 100

export const ownedInSet = (s: State, game: GameId, setId: string) =>
  Object.values(s.owned).filter(o => o.card.game === game && parentSet(o.card.setId) === parentSet(setId))

export { USD_TO_EUR }

/** Valeur en euros (les dollars sont convertis, et on le dit dans l'interface). */
export const toEur = (p: Price | null | undefined) => (p?.value == null ? null : p.currency === 'USD' ? p.value * USD_TO_EUR : p.value)

/** Pour un total : le prix demandé dans une annonce n'a jamais été payé, celui de la carte japonaise n'est pas celui de la chinoise, et le prix neuf en boutique n'est pas un prix de revente. Ils ne comptent pas. */
export const counted = (p: Price | null | undefined) => (p?.est === 'ask' || p?.est === 'jp' || p?.est === 'west' || p?.est === 'shop' ? null : toEur(p))
/** Pour une cible ou une alerte : seulement un prix du jour, jamais un ancien prix ou un minimum. */
export const livePrice = (p: Price | null | undefined) => (p?.est ? null : toEur(p))

/** Un prix. En français et en espagnol, toujours en euros (un prix en dollars est converti) ; en anglais, dans sa monnaie. */
export function fmt(v: number | null | undefined, cur: 'EUR' | 'USD' = 'EUR') {
  if (v == null) return '—'
  return cur === 'USD' && getAppLang() !== 'en' ? money(v * USD_TO_EUR, 'EUR') : money(v, cur)
}
/** Un montant dans sa monnaie d'origine, sans conversion. */
export function money(v: number, cur: 'EUR' | 'USD') {
  return new Intl.NumberFormat('fr-FR', { style: 'currency', currency: cur, maximumFractionDigits: v < 10 ? 2 : 0 }).format(v).replace(/\u202f/g, '\u00a0')
}
/** Un nombre à la française (« 1 646 »), lisible aussi dans la police des chiffres. */
export const nb = (v: number) => v.toLocaleString('fr-FR').replace(/\u202f/g, '\u00a0')

/** Le type d'un produit scellé d'après son nom (anglais, TCGplayer). */
export { guessKind } from './sealedKind'

/** Une carte reprise d'une autre appli (import d'un fichier). */
export interface Imported { card: Card; price: Price | null; qty: number; buy: number | null; grade: Grade | null; lang?: string; boughtAt?: number | null; v?: string }
/** Ajoute d'un coup les cartes importées (les quantités s'ajoutent à celles déjà là). */
export function importCards(list: Imported[]) {
  const owned = { ...state.owned }
  for (const x of list) {
    const cur = owned[x.card.key]
    const lang = x.lang ?? cur?.lang ?? defaultLang(x.card.game)
    const base: Owned = {
      ...cur, card: x.card, price: x.price ?? cur?.price ?? null, qty: cur?.qty ?? 0, addedAt: cur?.addedAt ?? Date.now(),
      buy: cur?.buy ?? x.buy, grade: cur?.grade ?? x.grade, lang: cur?.lang ?? lang, boughtAt: cur?.boughtAt ?? x.boughtAt ?? null,
    }
    let copies = cur ? copiesOf(cur, defaultLang(x.card.game)) : []
    for (let k = 0; k < x.qty; k++) copies = addCopy(copies, { v: x.v ?? 'normal', lang })
    owned[x.card.key] = withCopies(base, copies)
  }
  save({ ...state, owned })
}

/** Active ou coupe l'e-mail quand une carte voulue atteint le prix cible. */
export function setEmailAlerts(on: boolean) {
  save({ ...state, alerts: { ...state.alerts, email: on } })
}
/** Les envies dont le prix du jour est au prix cible ou en dessous. */
export const wishHits = (s: State) => Object.values(s.wish ?? {}).filter(w => { const p = livePrice(w.price); return w.target != null && p != null && p <= w.target })

/** Change le nombre d'exemplaires d'une carte (0 = la retirer). */
export function setQty(key: string, qty: number) {
  const cur = state.owned[key]
  if (!cur) return
  const owned = { ...state.owned }
  if (qty <= 0) delete owned[key]
  else {
    let list = copiesOf(cur, defaultLang(cur.card.game))
    for (let n = cur.qty; n < qty; n++) list = addCopy(list, { v: 'normal', lang: cur.lang ?? defaultLang(cur.card.game) })
    for (let n = cur.qty; n > qty; n--) list = removeCopy(list)
    owned[key] = withCopies(cur, list)
  }
  save({ ...state, owned })
}

// ----- Ventes -----
/** Enregistre une vente : les cartes sortent de la collection et le bénéfice réel est gardé. */
export function sellCard(key: string, qty: number, price: number, fees: number) {
  const cur = state.owned[key]
  if (!cur || qty < 1) return
  const n = Math.min(qty, cur.qty)
  const owned = { ...state.owned }
  const { left, taken } = takeCopies(copiesOf(cur, defaultLang(cur.card.game)), n)
  if (left.length) owned[key] = withCopies(cur, left)
  else delete owned[key]
  const sale: Sale = { id: Math.random().toString(36).slice(2, 10) + Date.now().toString(36), card: cur.card, qty: n, price, fees, buy: cur.buy ?? null, at: Date.now(), grade: cur.grade ?? null, lang: cur.lang, boughtAt: boughtOn(cur), copies: taken }
  save({ ...state, owned, sales: [sale, ...(state.sales ?? [])] })
}
/** Annule une vente : les cartes reviennent dans la collection. */
export function cancelSale(id: string) {
  const x = (state.sales ?? []).find(y => y.id === id)
  if (!x) return
  const cur = state.owned[x.card.key]
  const lang = x.lang ?? defaultLang(x.card.game)
  const back = x.copies ?? [{ v: 'normal', lang, qty: x.qty }]
  const base: Owned = cur ?? { card: x.card, qty: 0, price: null, addedAt: Date.now(), buy: x.buy, grade: x.grade ?? null, lang, boughtAt: x.boughtAt ?? null }
  let list = cur ? copiesOf(cur, defaultLang(x.card.game)) : []
  for (const c of back) for (let k = 0; k < c.qty; k++) list = addCopy(list, { v: c.v, lang: c.lang, cond: c.cond, scanned: k < (c.scanned ?? 0) })
  const owned = { ...state.owned, [x.card.key]: withCopies(base, list) }
  save({ ...state, owned, sales: (state.sales ?? []).filter(y => y.id !== id) })
}
/** Ce qu'une vente a rapporté (frais déduits), et son bénéfice si le prix d'achat est connu. */
export const saleNet = (x: Sale) => x.price * x.qty - x.fees
export const saleGain = (x: Sale) => (x.buy == null ? null : saleNet(x) - x.buy * x.qty)
