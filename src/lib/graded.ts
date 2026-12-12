/** Ventes eBay d'une carte gradée, par note (« PSA 10 » → médiane en dollars, nombre de ventes, dernière vente). */
export type GradedSales = Record<string, { median: number; count: number; last?: string }>

/** Les ventes connues pour une note (société + note), en euros arrondis au centime ; null s'il n'y en a pas. */
export function salesFor(graded: GradedSales | null | undefined, grade: { by: string; g: string }, usdToEur: number) {
  const hit = graded?.[`${grade.by} ${grade.g}`]
  if (!hit) return null
  return { eur: Math.round(hit.median * usdToEur * 100) / 100, count: hit.count, last: hit.last }
}
