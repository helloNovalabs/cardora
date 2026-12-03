import { GAMES, gameName } from './games'
import { saleGain, saleNet, sealedUnit, unitValue, type Owned, type Sealed, type Snap, type State } from './store'
import type { Card } from './types'

export type PosKind = 'card' | 'graded' | 'sealed'
/** Une ligne du portefeuille : une carte (brute ou gradée) ou un objet scellé. */
export interface Position {
  id: string; kind: PosKind; name: string; sub: string; game: string
  qty: number; unit: number | null; value: number; buy: number | null; cost: number | null
  gain: number | null; pct: number | null; ch30: number | null; addedAt: number
  card?: Card; owned?: Owned; sealed?: Sealed
}

export function positions(s: State): Position[] {
  const out: Position[] = []
  for (const o of Object.values(s.owned)) {
    const unit = unitValue(o)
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
    })
  }
  for (const x of s.sealed ?? []) {
    const unit = sealedUnit(x)
    const value = unit * x.qty
    const cost = x.buy != null ? x.buy * x.qty : null
    const gain = cost != null ? value - cost : null
    out.push({
      id: x.id, kind: 'sealed', name: x.setName || gameName(x.game), sub: x.name, game: x.game,
      qty: x.qty, unit, value, buy: x.buy, cost, gain, pct: gain != null && cost ? (gain / cost) * 100 : null,
      ch30: null, addedAt: x.addedAt, sealed: x,
    })
  }
  return out
}

/** Ce que le portefeuille a gagné ou perdu sur une période, d'après les photos de chaque jour. */
export function perf(hist: Snap[], now: number, days: number | null) {
  if (!hist.length) return null
  let base: Snap | undefined
  if (days == null) base = hist[0]
  else {
    const from = new Date(Date.now() - days * 864e5).toLocaleDateString('sv-SE')
    for (const h of hist) { if (h.d <= from) base = h; else break }
  }
  if (!base || base.d === new Date().toLocaleDateString('sv-SE')) return null
  const ch = now - base.v
  return { ch, pct: base.v > 0 ? (ch / base.v) * 100 : null, since: base.d }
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
  return {
    pos, value, cost, worth, latent, latentPct: cost > 0 ? (latent / cost) * 100 : null,
    realized, cashed, fees, totalPct, missing: pos.filter(p => p.cost == null).length,
    byKind: (['card', 'graded', 'sealed'] as PosKind[]).map(k => ({ k, v: pos.filter(p => p.kind === k).reduce((n, p) => n + p.value, 0) })),
    byGame: GAMES.map(g => ({ g, v: pos.filter(p => p.game === g.id).reduce((n, p) => n + p.value, 0) })).filter(x => x.v > 0).sort((a, b) => b.v - a.v),
  }
}

export const KIND_LABEL: Record<PosKind, string> = { card: 'Cartes brutes', graded: 'Cartes gradées', sealed: 'Scellé' }
export const signed = (n: number, f: (v: number) => string) => (n >= 0 ? '+' : '−') + f(Math.abs(n))
export const pctTxt = (n: number | null) => n == null ? '—' : `${n >= 0 ? '+' : '−'}${Math.abs(n).toLocaleString('fr-FR', { maximumFractionDigits: Math.abs(n) < 10 ? 1 : 0 })} %`
export const posUrl = (p: Position) => p.card ? `/carte/${p.card.game}/${encodeURIComponent(p.card.setId)}/${encodeURIComponent(p.card.id)}` : `/investir/scelle?voir=${p.id}`
