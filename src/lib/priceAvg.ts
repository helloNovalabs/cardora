/** Le prix d'une carte : la moyenne des chiffres connus (prix moyen, moyenne 30 jours, tendance…), au centime.
 *  Un seul chiffre (la tendance) bouge trop sur les cartes peu vendues ; la moyenne lisse un prix fou isolé. */
export function avgPrice(xs: (number | null | undefined)[]): number | null {
  const ok = xs.filter((x): x is number => typeof x === 'number' && Number.isFinite(x) && x > 0)
  if (!ok.length) return null
  return Math.round((ok.reduce((a, b) => a + b, 0) / ok.length) * 100) / 100
}
