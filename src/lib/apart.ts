import { midPrice, saneMarket } from './priceAvg'
import type { Price } from './types'
import { canonVersion, type TcgdexVariants } from './versions'

/** Plus de quatre fois d'écart entre les deux marchés. */
const apart4 = (a: number, b: number) => Math.max(a / b, b / a) > 4
/** Un écart qui compte : sous 2 €, une Reverse à 1 € en Europe et 0,25 € aux États-Unis est normale. */
const far = (eu: number, us: number) => apart4(eu, us) && Math.max(eu, us) >= 2

/**
 * Les versions vendues à part (Reverse Pokéball, Masterball…) : chacune a son propre produit Cardmarket et son propre prix.
 * TCGdex relie parfois la Pokéball au produit de la Masterball et l'inverse (Couverdure, Flamme Blanche, vu le 31/12/2026) : quand le prix américain
 * montre clairement l'échange, chaque prix retourne à sa version. Un prix encore plus de quatre fois loin des États-Unis est celui d'un autre
 * produit ou une panne : on affiche le prix américain, avec sa source.
 */
export function apartPrices(d: TcgdexVariants, mainId: number | undefined, rate: number): Record<string, Price> {
  const eu: Record<string, number> = {}, us: Record<string, number> = {}
  for (const x of d.variants_detailed ?? []) {
    const c = x.pricing?.cardmarket
    if (!x.foil || !c?.idProduct || c.idProduct === mainId) continue
    const v = canonVersion(`${x.type ?? ''}-${x.foil}`), m = midPrice([c.avg, c.avg30, c.trend, c.avg7])
    if (m == null || eu[v] != null) continue
    eu[v] = m
    for (const t of Object.values(x.pricing?.tcgplayer ?? {})) {
      const p = typeof t === 'object' && t ? saneMarket(t.marketPrice, t.lowPrice) : null
      if (p != null) us[v] ??= p
    }
  }
  const P = 'reverse-pokeball', M = 'reverse-masterball'
  if (eu[P] && eu[M] && us[P] && us[M]) {
    const p = us[P] * rate, m = us[M] * rate
    const mixed = eu[P] > eu[M] && p < m && (apart4(eu[P], p) || apart4(eu[M], m))
    if (mixed && !far(eu[M], p) && !far(eu[P], m)) [eu[P], eu[M]] = [eu[M], eu[P]]
  }
  return Object.fromEntries(Object.entries(eu).map(([v, value]): [string, Price] => [v, us[v] && far(value, us[v] * rate)
    ? { value: us[v], currency: 'USD', source: 'TCGplayer (via TCGdex)' }
    : { value, currency: 'EUR', source: 'Cardmarket (via TCGdex)' }]))
}
