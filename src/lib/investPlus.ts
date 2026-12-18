import { gameName } from './games'
import type { Position } from './portfolio'

/** Une ligne de rendement : un jeu ou une extension. */
export interface Group {
  key: string; game: string; setId?: string; label: string
  n: number; value: number
  /** Seulement sur les objets dont le prix d'achat est noté. */
  paid: number; worth: number; gain: number | null; pct: number | null
  /** Variation 30 jours, moyenne pondérée par la valeur. */
  ch30: number | null
}

const norm = (t: string) => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '')

/** L'extension d'une position. Le scellé rejoint l'extension de mêmes cartes quand le nom correspond (« 151 » et « 151 »). */
const setOf = (p: Position, named: Map<string, { id: string; label: string }>) => {
  if (p.card) return { id: p.card.setId, label: p.card.setName || p.card.setId }
  const s = p.sealed!
  const name = s.setName || s.name
  return named.get(`${p.game}|${norm(name)}`) ?? { id: 'scelle:' + name, label: name }
}

/** Regroupe les positions par jeu ou par extension, avec ce qu'elles valent et ce qu'elles rapportent. */
export function groupReturns(pos: Position[], by: 'game' | 'set'): Group[] {
  const map = new Map<string, Group & { w30: number; s30: number }>()
  const named = new Map<string, { id: string; label: string }>()
  for (const p of pos) if (p.card?.setName) named.set(`${p.game}|${norm(p.card.setName)}`, { id: p.card.setId, label: p.card.setName })
  for (const p of pos) {
    const set = by === 'set' ? setOf(p, named) : null
    const key = by === 'game' ? p.game : `${p.game}|${set!.id}`
    let g = map.get(key)
    if (!g) {
      g = { key, game: p.game, setId: set?.id, label: set ? set.label : gameName(p.game), n: 0, value: 0, paid: 0, worth: 0, gain: null, pct: null, ch30: null, w30: 0, s30: 0 }
      map.set(key, g)
    }
    g.n += p.qty
    g.value += p.value
    if (p.cost != null && p.unit != null) { g.paid += p.cost; g.worth += p.value }
    if (p.ch30 != null && p.value > 0) { g.w30 += p.value; g.s30 += p.ch30 * p.value }
  }
  return [...map.values()].map(({ w30, s30, ...g }) => ({
    ...g,
    gain: g.paid > 0 ? g.worth - g.paid : null,
    pct: g.paid > 0 ? ((g.worth - g.paid) / g.paid) * 100 : null,
    ch30: w30 > 0 ? s30 / w30 : null,
  })).sort((a, b) => b.value - a.value)
}

/**
 * Meilleures et pires extensions, en rendement sur ce qui a été payé.
 * On ignore les toutes petites mises (moins de `min` euros) : un gain de 300 % sur 1 € ne dit rien.
 */
export function bestWorst(groups: Group[], n = 3, min = 5) {
  const ok = groups.filter(g => g.pct != null && g.paid >= min)
  const best = [...ok].filter(g => g.pct! > 0).sort((a, b) => b.pct! - a.pct!).slice(0, n)
  const worst = [...ok].filter(g => g.pct! < 0).sort((a, b) => a.pct! - b.pct!).slice(0, n)
  return { best, worst }
}

/** Variation 30 jours de tout le portefeuille (moyenne pondérée par la valeur), et la part qu'on peut suivre. */
export function portfolio30(pos: Position[]) {
  let w = 0, s = 0
  const total = pos.reduce((n, p) => n + p.value, 0)
  for (const p of pos) if (p.ch30 != null && p.value > 0) { w += p.value; s += p.ch30 * p.value }
  return { ch30: w > 0 ? s / w : null, share: total > 0 ? (w / total) * 100 : 0 }
}

/** « Si je vends tout aujourd'hui » : brut, frais du site (en %), frais d'envoi par objet, ce qu'on touche, le bénéfice. */
export function sellAll(pos: Position[], feePct: number, shipEach = 0) {
  const priced = pos.filter(p => p.unit != null && p.value > 0)
  const gross = priced.reduce((n, p) => n + p.value, 0)
  const items = priced.reduce((n, p) => n + p.qty, 0)
  const fees = Math.round(gross * feePct) / 100
  const ship = Math.round(shipEach * items * 100) / 100
  const net = Math.max(0, gross - fees - ship)
  const known = priced.filter(p => p.cost != null)
  const paid = known.reduce((n, p) => n + p.cost!, 0)
  // Le bénéfice compte seulement les objets au prix d'achat connu, avec leur part des frais.
  const knownGross = known.reduce((n, p) => n + p.value, 0)
  const knownItems = known.reduce((n, p) => n + p.qty, 0)
  const knownNet = knownGross - (knownGross * feePct) / 100 - shipEach * knownItems
  return {
    gross, fees, ship, net, items, paid,
    gain: known.length ? knownNet - paid : null,
    noBuy: priced.length - known.length,
    noPrice: pos.length - priced.length,
  }
}
