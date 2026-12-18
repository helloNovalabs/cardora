import type { Position } from './portfolio'

/** Une carte « flambe » quand elle vaut au moins 25 % de plus que sa moyenne sur 30 jours… */
export const HOT_PCT = 25
/** … et au moins 5 € : une carte à 0,20 € qui passe à 0,30 € ne vaut pas une alerte. */
export const HOT_MIN = 5

export interface SellSignal { p: Position; target: number | null; hot: number | null }

/** Les cartes bonnes à vendre : prix visé atteint, ou carte qui flambe. Les plus grosses d'abord. */
export function sellSignals(pos: Position[]): SellSignal[] {
  const out: SellSignal[] = []
  for (const p of pos) {
    if (!p.owned || p.unit == null) continue
    const sell = p.owned.sell ?? null
    const target = sell != null && sell > 0 && p.unit >= sell ? sell : null
    const hot = p.ch30 != null && p.ch30 >= HOT_PCT && p.unit >= HOT_MIN ? p.ch30 : null
    if (target != null || hot != null) out.push({ p, target, hot })
  }
  return out.sort((a, b) => b.p.value - a.p.value)
}
