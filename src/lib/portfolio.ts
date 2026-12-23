import { GAMES, gameName } from './games'
import { boughtOn, saleGain, saleNet, sealedUnit, unitValue, type Owned, type Sealed, type Snap, type State } from './store'
import type { Card } from './types'

export type PosKind = 'card' | 'graded' | 'sealed'
/** Une ligne du portefeuille : une carte (brute ou gradée) ou un objet scellé. */
export interface Position {
  id: string; kind: PosKind; name: string; sub: string; game: string
  qty: number; unit: number | null; value: number; buy: number | null; cost: number | null
  gain: number | null; pct: number | null; ch30: number | null; addedAt: number
  /** Date d'achat (vraie si notée, sinon date d'ajout), `dated` = notée par la personne, `annual` = rendement par an */
  bought: number; dated: boolean; days: number; annual: number | null
  card?: Card; owned?: Owned; sealed?: Sealed
}

const DAY = 864e5
/** Rendement ramené à un an. Seulement après 3 mois : avant, le chiffre ne veut rien dire. */
export const annualize = (value: number, cost: number | null, days: number) =>
  cost && cost > 0 && value > 0 && days >= 90 ? (Math.pow(value / cost, 365 / days) - 1) * 100 : null
const when = (x: { boughtAt?: number | null; addedAt: number }) => {
  const bought = boughtOn(x)
  return { bought, dated: x.boughtAt != null, days: Math.max(0, Math.floor((Date.now() - bought) / DAY)) }
}

export function positions(s: State): Position[] {
  const out: Position[] = []
  for (const o of Object.values(s.owned)) {
    const unit = unitValue(o)
    const w = when(o)
    const value = (unit ?? 0) * o.qty
    const cost = o.buy != null ? o.buy * o.qty : null
    const gain = cost != null && unit != null ? value - cost : null
    const p = o.price
    const ch30 = !o.grade?.value && p?.value != null && p.avg30 ? ((p.value - p.avg30) / p.avg30) * 100 : null
    out.push({
      id: o.card.key, kind: o.grade ? 'graded' : 'card', name: o.card.name,
      sub: [o.card.setName ?? o.card.setId, o.card.number && `n° ${o.card.number}`].filter(Boolean).join(', '),
      game: o.card.game, qty: o.qty, unit, value, buy: o.buy ?? null, cost, gain,
      pct: gain != null && cost ? (gain / cost) * 100 : null, ch30, addedAt: o.addedAt, card: o.card, owned: o,
      ...w, annual: unit != null ? annualize(value, cost, w.days) : null,
    })
  }
  for (const x of s.sealed ?? []) {
    const unit = sealedUnit(x)
    const w = when(x)
    const value = unit * x.qty
    const cost = x.buy != null ? x.buy * x.qty : null
    const gain = cost != null ? value - cost : null
    out.push({
      id: x.id, kind: 'sealed', name: x.setName || gameName(x.game), sub: x.name, game: x.game,
      qty: x.qty, unit, value, buy: x.buy, cost, gain, pct: gain != null && cost ? (gain / cost) * 100 : null,
      ch30: x.src && x.value != null && x.avg30 ? ((x.value - x.avg30) / x.avg30) * 100 : null, addedAt: x.addedAt, sealed: x, ...w, annual: annualize(value, cost, w.days),
    })
  }
  return out
}

const isoDay = (t: number) => new Date(t).toLocaleDateString('sv-SE')
/**
 * Ce que le portefeuille a gagné ou perdu sur une période, d'après les photos de chaque jour.
 * Une carte ajoutée n'est pas un gain : on retire ce qu'elle a coûté si elle a été achetée pendant la période,
 * sinon ce qu'elle vaut (elle était déjà à la personne). Une vente n'est pas une perte : l'argent reçu compte.
 */
export function perf(s: State, pos: Position[], days: number | null) {
  const hist = s.history ?? [], today = isoDay(Date.now())
  let base: Snap | undefined
  if (days == null) base = hist[0]
  else {
    const from = isoDay(Date.now() - days * 864e5)
    for (const h of hist) { if (h.d <= from) base = h; else break }
  }
  if (!base || base.d === today) return null
  const since = base.d
  let put = 0, out = 0
  for (const p of pos) if (isoDay(p.addedAt) > since) put += isoDay(p.bought) > since ? p.cost ?? p.value : p.value
  for (const x of s.sales ?? []) if (isoDay(x.at) > since) {
    out += saleNet(x)
    if (x.boughtAt != null && isoDay(x.boughtAt) > since) put += x.buy != null ? x.buy * x.qty : saleNet(x)
  }
  const ch = pos.reduce((n, p) => n + p.value, 0) + out - base.v - put
  return { ch, pct: base.v + put > 0 ? (ch / (base.v + put)) * 100 : null, since }
}

/** L'argent mis dans ce que la personne avait à cette date (cartes et scellé rangés, et cartes vendues depuis). */
export function paidAt(s: State, pos: Position[], d: string) {
  let n = 0
  for (const p of pos) if (p.cost != null && isoDay(p.addedAt) <= d) n += p.cost
  for (const x of s.sales ?? []) if (x.buy != null && isoDay(x.at) > d && x.boughtAt != null && isoDay(x.boughtAt) <= d) n += x.buy * x.qty
  return n
}

/** Les chiffres du portefeuille : valeur, investi, latent, réalisé, rendement total. */
export function summary(s: State) {
  const pos = positions(s)
  const value = pos.reduce((n, p) => n + p.value, 0)
  const known = pos.filter(p => p.cost != null)
  const cost = known.reduce((n, p) => n + (p.cost ?? 0), 0)
  const worth = known.reduce((n, p) => n + p.value, 0)
  const sales = s.sales ?? []
  const sold = sales.filter(x => saleGain(x) != null)
  const realized = sold.reduce((n, x) => n + saleGain(x)!, 0)
  const cashed = sales.reduce((n, x) => n + saleNet(x), 0)
  const fees = sales.reduce((n, x) => n + x.fees, 0)
  const latent = worth - cost
  const soldCost = sold.reduce((n, x) => n + (x.buy ?? 0) * x.qty, 0)
  const totalPct = cost + soldCost > 0 ? ((latent + realized) / (cost + soldCost)) * 100 : null
  // Depuis combien de temps l'argent est placé, en moyenne (pondéré par ce qui a été payé)
  const held = cost > 0 ? Math.round(known.reduce((n, p) => n + (p.cost ?? 0) * p.days, 0) / cost) : null
  return {
    held, annual: held != null ? annualize(worth, cost, held) : null, dated: pos.filter(p => p.dated).length,
    pos, value, cost, worth, latent, latentPct: cost > 0 ? (latent / cost) * 100 : null,
    realized, cashed, fees, totalPct, missing: pos.filter(p => p.cost == null).length,
    byKind: (['card', 'graded', 'sealed'] as PosKind[]).map(k => ({ k, v: pos.filter(p => p.kind === k).reduce((n, p) => n + p.value, 0) })),
    byGame: GAMES.map(g => ({ g, v: pos.filter(p => p.game === g.id).reduce((n, p) => n + p.value, 0) })).filter(x => x.v > 0).sort((a, b) => b.v - a.v),
  }
}

export const KIND_LABEL: Record<PosKind, string> = { card: 'Cartes brutes', graded: 'Cartes gradées', sealed: 'Scellé' }
export const signed = (n: number, f: (v: number) => string) => (Math.abs(n) < .005 ? '' : n >= 0 ? '+' : '−') + f(Math.abs(n))
export const pctTxt = (n: number | null) => n == null ? '—' : `${Math.abs(n) < .05 ? '' : n >= 0 ? '+' : '−'}${Math.abs(n).toLocaleString('fr-FR', { maximumFractionDigits: Math.abs(n) < 10 ? 1 : 0 })} %`
export const posUrl = (p: Position) => p.card ? `/carte/${p.card.game}/${encodeURIComponent(p.card.setId)}/${encodeURIComponent(p.card.id)}` : `/investir/scelle?voir=${p.id}`

/** « 3 mois », « 1 an et 2 mois », « 12 jours » */
export function since(days: number, tr: (k: string, v?: Record<string, string | number>) => string) {
  if (days < 31) return tr(days > 1 ? '{n} jours' : '{n} jour', { n: days })
  const m = Math.floor(days / 30.44)
  const mo = (n: number) => (n > 1 ? tr('{n} mois', { n }) : tr('1 mois'))
  if (m < 12) return mo(m)
  const y = Math.floor(m / 12), r = m % 12
  const ys = tr(y > 1 ? '{n} ans' : '{n} an', { n: y })
  return r ? tr('{a} et {m}', { a: ys, m: mo(r) }) : ys
}
