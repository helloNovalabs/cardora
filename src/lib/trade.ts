import type { Card, Price } from './types'
import type { LinkItem } from './share'
import { friendValue, type FriendCard } from './friendData'
import { addCard, deleteSealed, getState, restoreCards, saveSealed, setQty, unitValue, type Owned, type Sealed } from './store'

/** Une ligne d'un côté de l'échange. `own` : le prix changé à la main (il passe devant le marché). */
export interface Item {
  key: string; qty: number; market: number | null; own?: number | null
  card?: Card; tag?: string
  sealed?: Pick<Sealed, 'name' | 'kind' | 'game' | 'setName' | 'image'>
  price?: Price | null
}
export const fromOwned = (o: Owned): Item => ({ key: o.card.key, card: o.card, qty: 1, market: unitValue(o), price: o.price, tag: o.grade ? `${o.grade.by} ${o.grade.g}` : undefined })
export const fromFriend = (x: FriendCard): Item => ({ key: x.card.key, card: x.card, qty: 1, market: friendValue(x), price: x.price, tag: x.tag })
/** Où l'échange pas encore envoyé est gardé sur l'appareil : un par ami, plus celui des échanges par lien. */
export const draftKey = (friend?: string | null) => 'cardora-echange' + (friend ? '-' + friend : '')
/** Un produit scellé, à sa valeur notée seulement : ce qu'on a payé ne part jamais chez l'autre. */
export const fromSealed = (x: Sealed): Item => ({ key: x.id, qty: 1, market: x.value, sealed: { name: x.name, kind: x.kind, game: x.game, setName: x.setName, image: x.image } })
/** Un ancien brouillon pouvait contenir le prix payé : on reprend la valeur notée. */
export const hidePaid = (l: Item[], mine: Sealed[]) => l.map(x => { const o = x.sealed && mine.find(y => y.id === x.key); return o ? { ...x, market: o.value } : x })
export const unit = (x: Item) => x.own ?? x.market
export const total = (l: Item[]) => l.reduce((n, x) => n + (unit(x) ?? 0) * x.qty, 0)

export type Fair = 'vide' | 'inconnu' | 'juste' | 'presque' | 'gagne' | 'perd'
/** Le verdict : `cash` positif = j'ajoute de l'argent, négatif = l'autre en ajoute. */
export function fairness(give: Item[], get: Item[], cash: number): { a: number; b: number; diff: number; fair: Fair; tilt: number } {
  const a = total(give) + Math.max(0, cash), b = total(get) + Math.max(0, -cash)
  const diff = Math.round((b - a) * 100) / 100, top = Math.max(a, b)
  const off = top > 0 ? diff / top : 0
  const tilt = Math.max(-1, Math.min(1, off * 1.6))
  if (!give.length && !get.length) return { a, b, diff, fair: 'vide', tilt }
  if ([...give, ...get].some(x => unit(x) == null)) return { a, b, diff, fair: 'inconnu', tilt }
  if (Math.abs(diff) < 0.5 || Math.abs(off) <= 0.05) return { a, b, diff, fair: 'juste', tilt }
  if (Math.abs(off) <= 0.12) return { a, b, diff, fair: 'presque', tilt }
  return { a, b, diff, fair: diff > 0 ? 'gagne' : 'perd', tilt }
}

/** Les cartes de ma collection qui combleraient le mieux l'écart : au plus près du montant, les doubles d'abord. */
export function toBalance(owned: Owned[], used: Set<string>, gap: number, max = 4): Owned[] {
  if (gap < 1) return []
  return owned
    .map(o => ({ o, v: unitValue(o) ?? 0 }))
    .filter(x => !used.has(x.o.card.key) && x.v >= gap * 0.5 && x.v <= gap * 1.15)
    .sort((x, y) => Math.abs(gap - x.v) - (x.o.qty > 1 ? gap * 0.2 : 0) - (Math.abs(gap - y.v) - (y.o.qty > 1 ? gap * 0.2 : 0)))
    .slice(0, max).map(x => x.o)
}

export const toLink = (x: Item): LinkItem => x.sealed
  ? { game: x.sealed.game, name: x.sealed.name, kind: x.sealed.kind, qty: x.qty, price: unit(x) ?? undefined }
  // Le prix du marché est relu à l'ouverture ; on n'envoie que les prix à soi (changé à la main, carte gradée)
  : { game: x.card!.game, set: x.card!.setId, id: x.card!.id, qty: x.qty, price: x.own ?? (x.tag ? x.market ?? undefined : undefined), tag: x.tag }

/** « Échange fait » : ce que je donne sort de ma collection, ce que je reçois y entre. Rend de quoi annuler. */
export function applyTrade(give: Item[], get: Item[]): () => void {
  const s = getState()
  const before: Record<string, Owned | undefined> = {}
  for (const x of [...give, ...get]) if (x.card) before[x.card.key] = s.owned[x.card.key]
  const boxes = give.filter(x => x.sealed).map(x => (s.sealed ?? []).find(b => b.id === x.key)).filter((b): b is Sealed => !!b)
  const added: string[] = []
  for (const x of give) {
    if (x.card) { const o = getState().owned[x.card.key]; if (o) setQty(x.card.key, o.qty - x.qty); continue }
    const b = boxes.find(y => y.id === x.key)
    if (b) { if (b.qty > x.qty) saveSealed({ ...b, qty: b.qty - x.qty }); else deleteSealed(b.id) }
  }
  get.forEach((x, i) => {
    if (x.card) for (let n = 0; n < x.qty; n++) addCard(x.card, x.price ?? null)
    else if (x.sealed) {
      const id = `ech-${Date.now()}-${i}`
      added.push(id)
      saveSealed({ id, ...x.sealed, qty: x.qty, buy: null, value: unit(x), valueAt: Date.now(), addedAt: Date.now() })
    }
  })
  return () => { restoreCards(before); added.forEach(deleteSealed); boxes.forEach(saveSealed) }
}
