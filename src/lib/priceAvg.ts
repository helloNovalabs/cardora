/** Le chiffre du milieu : un seul prix fou (une vente abîmée, une erreur d'annonce) ne change plus rien. */
export function midPrice(xs: (number | null | undefined)[]): number | null {
  const ok = xs.filter((x): x is number => typeof x === 'number' && Number.isFinite(x) && x > 0).sort((a, b) => a - b)
  if (!ok.length) return null
  const m = ok.length >> 1
  return Math.round((ok.length % 2 ? ok[m] : (ok[m - 1] + ok[m]) / 2) * 100) / 100
}

/** Prix TCGplayer crédible : le « market » sauf s'il est très loin sous l'annonce la moins chère (carte presque jamais vendue). */
export function saneMarket(market?: number | null, low?: number | null, mid?: number | null): number | null {
  const ok = (x?: number | null) => (typeof x === 'number' && Number.isFinite(x) && x > 0 ? x : null)
  const m = ok(market), l = ok(low)
  if (m != null && !(l != null && l > 5 && m < l / 2)) return m
  return m != null ? l : ok(mid)
}

/** Anciennes cartes Pokémon (jusqu'à XY) : beaucoup se vendent usées, ce qui tire la moyenne Cardmarket vers le bas. */
const OLD = /^(base|basep|gym|neo|lc|si|ecard|wp|np|ex|pop|tk|dp|pl|ru|hgss|col|bw|xy|g1|dc|dv)/
export const isOldPoke = (id: string) => OLD.test(id) && !/^exu/.test(id)

/**
 * Le prix d'une carte Pokémon en bon état, en euros. `cm` : les chiffres Cardmarket (tous états mélangés), `tp` : TCGplayer converti en euros.
 * Carte récente : le chiffre du milieu de Cardmarket. Carte ancienne nettement plus chère chez TCGplayer : la moyenne des deux marchés.
 * `k` : de combien le prix a été relevé (1 = pas touché), pour garder les moyennes 7 et 30 jours à la même échelle.
 */
export function goodPrice(id: string, cm: (number | null | undefined)[], tp: number | null): { v: number; k: number } | null {
  const m = midPrice(cm)
  if (m == null) return null
  if (tp == null || !isOldPoke(id) || m < 2 || tp <= m * 1.3) return { v: m, k: 1 }
  const v = Math.round(((m + tp) / 2) * 100) / 100
  return { v, k: v / m }
}
