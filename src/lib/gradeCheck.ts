import { estimateGraded, type GradedEstimate, type GradedSales } from './graded'

/** Ce que les sociétés de gradation regardent. 0 = parfait, 1 = petit défaut, 2 = défaut visible, 3 = abîmé. */
export type Level = 0 | 1 | 2 | 3
export const CRITERIA = ['centering', 'corners', 'edges', 'surface'] as const
export type Criterion = (typeof CRITERIA)[number]
export type Checks = Partial<Record<Criterion, Level>>
export interface Probable { likely: string; low: string; high: string }

/** La note probable d'après l'état : c'est le pire défaut qui décide. Null tant que les 4 points ne sont pas regardés. */
export function probableGrade(c: Checks): Probable | null {
  const l = CRITERIA.map(k => c[k])
  if (l.some(v => v == null)) return null
  const worst = Math.max(...(l as number[])), n = l.filter(v => v === worst).length
  if (worst === 0) return { likely: '10', low: '9', high: '10' }
  if (worst === 1) return n === 1 ? { likely: '9', low: '9', high: '10' } : n === 2 ? { likely: '9', low: '8', high: '9' } : { likely: '8', low: '7', high: '9' }
  if (worst === 2) return n === 1 ? { likely: '7', low: '6', high: '8' } : { likely: '6', low: '5', high: '7' }
  return { likely: '5', low: '1', high: '6' }
}

export interface Outcome { g: string; est: GradedEstimate; net: number }
/** Ce qui reste à chaque note, une fois retirés le prix brut et la gradation. */
export function outcomes(raw: number, by: string, cost: number, sales: GradedSales | null, usdToEur: number, grades = ['10', '9', '8', '7', '6', '5']): Outcome[] {
  return grades.flatMap(g => { const est = estimateGraded(raw, { by, g }, sales, usdToEur); return est ? [{ g, est, net: Math.round((est.eur - raw - cost) * 100) / 100 }] : [] })
}
/** La note la plus basse à partir de laquelle on gagne de l'argent à coup sûr (toutes les notes au-dessus aussi). */
export function neededGrade(l: Outcome[]): string | null {
  let need: string | null = null
  for (const o of [...l].sort((a, b) => Number(b.g) - Number(a.g))) { if (o.net <= 0) break; need = o.g }
  return need
}
