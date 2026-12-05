import type { SealedKind } from './store'

/** Le type d'un produit scellé d'après son nom TCGplayer (anglais). */
export function guessKind(n: string): SealedKind {
  const t = n.toLowerCase()
  if (/booster box|display|case/.test(t)) return 'display'
  if (/elite trainer|premium|ultra.premium|collection box|gift/.test(t)) return 'etb'
  if (/\btin\b/.test(t)) return 'tin'
  if (/deck/.test(t)) return 'deck'
  if (/pack|booster/.test(t)) return 'booster'
  return 'coffret'
}
