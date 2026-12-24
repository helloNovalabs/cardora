import { isSold } from './priceAvg'
import type { Price } from './types'

/** Un prix relevé un jour donné (« 2026-12-18 »). */
export interface DayPt { d: string; v: number }

const DAY = 864e5
const at = (d: string) => Date.parse(d + 'T12:00:00Z')
const pct = (a: number, b: number | null | undefined) => (b ? ((a - b) / b) * 100 : null)

/** Le prix relevé il y a `days` jours (le relevé le plus proche, pas plus d'un quart de la période d'écart). */
function priceAgo(pts: DayPt[], days: number, now: number): number | null {
  const target = now - days * DAY
  let best: DayPt | null = null
  for (const p of pts) if (!best || Math.abs(at(p.d) - target) < Math.abs(at(best.d) - target)) best = p
  if (!best) return null
  return Math.abs(at(best.d) - target) <= Math.max(1, days / 4) * DAY ? best.v : null
}

export interface Stock {
  /** Variations en % : 1 jour, 7 jours, 30 jours, 90 jours, 1 an (null si on ne sait pas) */
  ch: { d1: number | null; d7: number | null; d30: number | null; d90: number | null; y1: number | null }
  /** Plus haut et plus bas sur 1 an (ou depuis le début du suivi) */
  high: number | null
  low: number | null
  /** Premier jour suivi */
  since: string | null
}

/** Les chiffres « bourse » d'une carte : nos relevés du matin, complétés par les moyennes de la source (Cardmarket). */
export function stock(pts: DayPt[], price: Price | null, now = Date.now()): Stock {
  const v = price?.value ?? (pts.length ? pts[pts.length - 1].v : null)
  if (isSold(price)) return { ch: { d1: null, d7: null, d30: null, d90: null, y1: null }, high: null, low: null, since: null }
  const l = [...pts].filter(p => p.v > 0).sort((a, b) => a.d.localeCompare(b.d))
  const year = l.filter(p => now - at(p.d) <= 366 * DAY)
  const vals = [...year.map(p => p.v), ...(v != null ? [v] : [])]
  const from = (days: number) => (v == null ? null : pct(v, priceAgo(l, days, now)))
  return {
    ch: {
      d1: from(1),
      d7: from(7) ?? (v == null ? null : pct(v, price?.avg7)),
      d30: from(30) ?? (v == null ? null : pct(v, price?.avg30)),
      d90: from(90),
      y1: from(365),
    },
    high: vals.length ? Math.max(...vals) : null,
    low: vals.length ? Math.min(...vals) : null,
    since: l.length ? l[0].d : null,
  }
}
