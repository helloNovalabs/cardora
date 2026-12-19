import { USD_TO_EUR } from './store'
import type { Price } from './types'

export type Verdict = { level: 'bon' | 'moyen' | 'cher'; now: number; avg30: number; low: number | null; gap: number }

const eur = (v: number, p: Price) => (p.currency === 'USD' ? v * USD_TO_EUR : v)

/**
 * « Bon prix ? » : le prix du jour face à la moyenne des 30 derniers jours.
 * Au moins 8 % sous la moyenne : bon ; au moins 8 % au-dessus : cher ; sinon moyen.
 * Sans moyenne du mois (One Piece, Magic…), rien : on n'invente pas de « bon moment ».
 */
export function priceVerdict(p: Price | null | undefined): Verdict | null {
  if (!p || p.value == null || p.value <= 0 || !p.avg30 || p.avg30 <= 0) return null
  const gap = Math.round(((p.value - p.avg30) / p.avg30) * 100)
  const level = gap <= -8 ? 'bon' : gap >= 8 ? 'cher' : 'moyen'
  return { level, now: eur(p.value, p), avg30: eur(p.avg30, p), low: p.low && p.low > 0 ? eur(p.low, p) : null, gap }
}
