import type { State } from './store'

const KEY = 'cardora-rappel-compte'
const MONTH = 30 * 864e5
/** Quand on a fermé le rappel, et combien d'objets on avait ce jour-là. */
export interface Closed { at: number; n: number }

/** Tout ce qu'on perdrait en perdant l'appareil : les cartes et le scellé. */
export const thingsOf = (s: State) => ({
  cards: Object.values(s.owned).reduce((n, o) => n + o.qty, 0),
  sealed: (s.sealed ?? []).reduce((n, x) => n + x.qty, 0),
})

/** Pas avant 3 cartes (ou un objet scellé). Une fois fermé : plus rien pendant un mois, sauf si la collection a doublé (10 de plus au moins). */
export function shouldRemind({ cards, sealed }: { cards: number; sealed: number }, closed: Closed | null, now: number) {
  if (cards < 3 && !sealed) return false
  if (!closed) return true
  return now - closed.at > MONTH || cards + sealed >= Math.max(closed.n * 2, closed.n + 10)
}

export function readClosed(): Closed | null {
  try {
    const x = JSON.parse(localStorage.getItem(KEY) ?? 'null')
    return x && Number.isFinite(x.at) && Number.isFinite(x.n) ? { at: x.at, n: x.n } : null
  } catch { return null }
}
export function writeClosed(c: Closed) { try { localStorage.setItem(KEY, JSON.stringify(c)) } catch { /* plein ou navigation privée */ } }
