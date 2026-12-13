/** Ventes eBay d'une carte gradée, par note (« PSA 10 » → médiane en dollars, nombre de ventes, dernière vente). */
export type GradedSales = Record<string, { median: number; count: number; last?: string }>

/** Les ventes connues pour une note (société + note), en euros arrondis au centime ; null s'il n'y en a pas. */
export function salesFor(graded: GradedSales | null | undefined, grade: { by: string; g: string }, usdToEur: number) {
  const hit = graded?.[`${grade.by} ${grade.g}`]
  if (!hit) return null
  return { eur: Math.round(hit.median * usdToEur * 100) / 100, count: hit.count, last: hit.last }
}

/** Valeur d'une note par rapport au prix brut (carte quasi neuve), chez PSA. Repères du marché, arrondis. */
function mult(g: string, raw: number) {
  const m10 = raw < 20 ? 3 : raw < 100 ? 2.2 : raw < 500 ? 1.8 : 1.6
  const m9 = 1.15
  const n = parseFloat(g)
  if (n >= 10) return m10
  if (n >= 9.5) return m9 + 0.55 * (m10 - m9)
  if (n >= 9) return m9
  if (n >= 8.5) return 1
  if (n >= 8) return 0.85
  if (n >= 7) return 0.7
  if (n >= 6) return 0.6
  return 0.5
}
/** Une même note vaut plus ou moins selon la société (PSA = 1). */
const COMPANY: Record<string, number> = { PSA: 1, BGS: 0.95, CGC: 0.8, SGC: 0.8, TAG: 0.75, PCA: 0.6, CollectAura: 0.6, ACE: 0.6 }
/** Plancher : une carte gradée coûte déjà la gradation, elle ne se revend presque jamais en dessous. */
const floor = (g: string) => { const n = parseFloat(g); return n >= 10 ? 25 : n >= 9 ? 15 : 10 }

export interface GradedEstimate { eur: number; low: number; high: number; from: 'sales' | 'card' | 'raw'; count?: number; base?: string }
const r2 = (x: number) => Math.round(x * 100) / 100

/** Valeur d'une carte gradée : ses vraies ventes, sinon les ventes d'une autre note de la même carte ajustées, sinon le prix brut × un rapport habituel. */
export function estimateGraded(rawEur: number | null | undefined, grade: { by: string; g: string }, graded: GradedSales | null | undefined, usdToEur: number): GradedEstimate | null {
  const real = salesFor(graded, grade, usdToEur)
  if (real) return { eur: real.eur, low: real.eur, high: real.eur, from: 'sales', count: real.count }
  const co = (b: string) => COMPANY[b] ?? 0.6
  const ref = rawEur ?? 50
  // Les ventes d'une autre note : on prend celle qui a le plus de ventes
  const others = Object.entries(graded ?? {}).filter(([, s]) => s.count > 0)
    .map(([k, s]) => ({ k, s, by: k.split(' ')[0], g: k.split(' ').slice(1).join(' ') })).sort((a, b) => b.s.count - a.s.count)
  if (others[0]) {
    const o = others[0]
    const v = o.s.median * usdToEur * (mult(grade.g, ref) * co(grade.by)) / (mult(o.g, ref) * co(o.by))
    const eur = r2(Math.max(floor(grade.g), v))
    return { eur, low: r2(eur * 0.8), high: r2(eur * 1.2), from: 'card', base: o.k }
  }
  if (rawEur == null || !(rawEur > 0)) return null
  const eur = r2(Math.max(floor(grade.g), rawEur * mult(grade.g, rawEur) * co(grade.by)))
  return { eur, low: r2(eur * 0.75), high: r2(eur * 1.25), from: 'raw' }
}
