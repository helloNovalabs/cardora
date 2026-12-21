import type { DealRead } from './scanTypes'
import type { Card, Price } from './types'

export type Verdict = 'super' | 'bon' | 'normal' | 'cher' | 'louche' | 'inconnu'
export interface Deal { ad: DealRead; card: Card | null; image?: string; label?: string; market: number | null; price?: Price | null; sure: boolean; verdict: Verdict; off: number | null }

/** Le verdict d'une annonce : son prix comparé au prix du marché. `off` : l'écart en % (négatif = moins cher). */
export function judge(price: number, market: number | null, known: boolean): { verdict: Verdict; off: number | null } {
  if (!known || market == null || market <= 0 || price <= 0) return { verdict: 'inconnu', off: null }
  const off = Math.round(((price - market) / market) * 100)
  // Une carte chère à moins du quart de son prix : souvent une fausse, une photo ou un lot mal lu
  if (market >= 20 && price < market * 0.25) return { verdict: 'louche', off }
  return { verdict: off <= -25 ? 'super' : off <= -8 ? 'bon' : off <= 12 ? 'normal' : 'cher', off }
}

const RANK: Record<Verdict, number> = { super: 0, bon: 1, normal: 2, louche: 3, cher: 4, inconnu: 5 }
/** Les meilleures affaires d'abord : le verdict, puis ce qu'on économise en euros. */
export const byDeal = (a: Deal, b: Deal) => RANK[a.verdict] - RANK[b.verdict] || ((b.market ?? 0) - b.ad.price) - ((a.market ?? 0) - a.ad.price)

/** Les recherches déjà remplies chez les particuliers, avec un prix maximum. */
export function adLinks(q: string, max?: number | null) {
  const t = encodeURIComponent(q.trim()), m = max ? Math.max(1, Math.round(max)) : null
  return [
    { name: 'Leboncoin', url: `https://www.leboncoin.fr/recherche?text=${t}${m ? `&price=min-${m}` : ''}` },
    { name: 'Vinted', url: `https://www.vinted.fr/catalog?search_text=${t}${m ? `&price_to=${m}&currency=EUR` : ''}` },
    { name: 'eBay', url: `https://www.ebay.fr/sch/i.html?_nkw=${t}${m ? `&_udhi=${m}` : ''}&_sop=15` },
  ]
}
