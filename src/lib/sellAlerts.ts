import type { Position } from './portfolio'
import { isSold } from './priceAvg'

/** Une carte « flambe » quand elle vaut au moins 25 % de plus que sa moyenne sur 30 jours… */
export const HOT_PCT = 25
/** … et au moins 5 € : une carte à 0,20 € qui passe à 0,30 € ne vaut pas une alerte. */
export const HOT_MIN = 5

export interface SellSignal { p: Position; target: number | null; hot: number | null }

/** Les cartes bonnes à vendre : prix visé atteint, ou carte qui flambe. Les plus grosses d'abord. */
export function sellSignals(pos: Position[]): SellSignal[] {
  const out: SellSignal[] = []
  for (const p of pos) {
    // Jamais d'alerte sur un ancien prix ou une simple annonce (une carte gradée garde le sien)
    const price = p.owned?.price
    if (!p.owned || p.unit == null || (price?.est && p.owned.grade?.value == null)) continue
    const sell = p.owned.sell ?? null
    const target = sell != null && sell > 0 && p.unit >= sell ? sell : null
    // Prix instable, incertain, tiré d'une seule vente ou fixé à la main : la hausse n'en est peut-être pas une
    const sure = !price?.shaky && !price?.unsure && !price?.thin && !isSold(price)
    const hot = sure && p.ch30 != null && p.ch30 >= HOT_PCT && p.unit >= HOT_MIN ? p.ch30 : null
    if (target != null || hot != null) out.push({ p, target, hot })
  }
  return out.sort((a, b) => b.p.value - a.p.value)
}

/** Ce que la carte a gagné par rapport à sa moyenne du mois, en euros. */
export const gainOf = (x: SellSignal) => (x.hot == null || x.p.unit == null ? 0 : x.p.unit - x.p.unit / (1 + x.hot / 100))
/** Une raison par carte : fermé, le bandeau de l'accueil ne revient que pour une nouvelle carte ou une nouvelle raison. */
export const tagsOf = (l: SellSignal[]) => l.flatMap(x => [...(x.target != null ? [`vente:${x.p.id}:${x.target}`] : []), ...(x.hot != null ? [`hausse:${x.p.id}`] : [])])
