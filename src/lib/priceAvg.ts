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
 * Carte récente : le chiffre du milieu de Cardmarket. Carte ancienne nettement plus chère chez TCGplayer : 40 % Europe, 60 % États-Unis.
 * Réglé le 23/12/2026 sur 13 cartes anciennes : leurs ventes eBay notées PSA 7 valaient en gros le prix américain, 3 fois celui de Cardmarket.
 * `k` : de combien le prix a été relevé (1 = pas touché), pour garder les moyennes 7 et 30 jours à la même échelle.
 */
export function goodPrice(id: string, cm: (number | null | undefined)[], tp: number | null): { v: number; k: number } | null {
  const m = midPrice(cm)
  if (m == null) return null
  if (tp == null || !isOldPoke(id) || m < 2 || tp <= m * 1.3) return { v: m, k: 1 }
  const v = Math.round((m * .4 + tp * .6) * 100) / 100
  return { v, k: v / m }
}

/**
 * Les chiffres Cardmarket à retenir : la tendance seule quand elle suit la moyenne du mois (à 25 % près), sinon tous, pour en prendre le milieu.
 * La tendance se trompe parfois (0,02 € pour une carte à 42 €, 479 € pour une à 110 €) : une carte sur cinq en est loin (23/12/2026).
 */
export function steady(cm: { trend?: number | null; avg30?: number | null }, all: (number | null | undefined)[]): (number | null | undefined)[] {
  const t = cm.trend, a = cm.avg30
  return t && a && all.includes(t) && all.includes(a) && Math.max(t / a, a / t) <= 1.25 ? [t] : all
}
/** Prix instable : la tendance vaut le double (ou la moitié) de la moyenne du mois. Pas pour les cartes à moins de 5 €. */
export const shaky = (trend?: number | null, avg30?: number | null) => !!trend && !!avg30 && Math.max(trend, avg30) >= 5 && Math.max(trend / avg30, avg30 / trend) > 2
/** Trop peu de ventes : hier, la semaine et le mois donnent le même chiffre, donc une seule vente connue ; et aucun autre marché ne le confirme. */
export const thin = (f: PokeFigs, tp: number | null) => !!f.avg1 && f.avg1 >= 5 && f.avg1 === f.avg7 && f.avg1 === f.avg30 && (tp == null || Math.max(tp / f.avg1, f.avg1 / tp) > 2)

export interface PokeFigs { avg?: number | null; avg30?: number | null; trend?: number | null; avg7?: number | null; low?: number | null; avg1?: number | null }
/**
 * Le prix d'une carte Pokémon, en croisant les deux marchés. `tp` : TCGplayer converti en euros.
 * `wrong` : la source relie cette carte au mauvais produit Cardmarket (liste public/data/poke-wrong.json) ; on prend alors l'autre marché.
 * Même calcul dans api/alerts.ts (à garder pareil, un test compare les deux).
 */
export function pokePrice(id: string, cm: PokeFigs, tp: number | null, wrong = false): PokePrice | null {
  // Un chiffre très en dessous de l'annonce la moins chère est une panne de Cardmarket (tendance à 0,02 €), pas un prix
  const low = cm.low ?? 0
  const good = wrong ? null : goodPrice(id, steady(cm, [cm.avg, cm.avg30, cm.trend, cm.avg7].filter(x => x != null && x >= low / 2)), tp)
  if (!good) return tp == null ? null : { v: r2(tp), k: 1, us: true }
  const m = midPrice([good.v / good.k])!, flags = { ...(shaky(cm.trend, cm.avg30) ? { shaky: true } : {}), ...(thin(cm, tp) ? { thin: true } : {}) }
  if (tp == null || Math.max(m, tp) < 2) return { ...good, us: false, ...flags }
  // Bien plus cher en Europe qu'une carte neuve aux États-Unis : c'est une autre version de la carte
  if (m > tp * 3) return { v: r2(tp), k: 1, us: true }
  // Les deux marchés se contredisent (plus de 4 fois) : on le dira. Au-delà de 5 fois le prix européen, l'usure n'explique plus rien : on s'arrête là.
  const unsure = { ...(tp > m * 4 ? { unsure: true } : {}), ...flags }
  const v = r2(Math.min(good.v, Math.max(m * CAP, Math.sqrt(m * tp))))
  return good.k > CAP ? { v, k: v / m, us: false, ...unsure } : { ...good, us: false, ...unsure }
}
const CAP = 5
export type PokePrice = { v: number; k: number; us: boolean; unsure?: boolean; shaky?: boolean; thin?: boolean }

/**
 * Le prix européen d'un produit fermé. Cardmarket n'en donne que la moyenne et la tendance ; quand elles se contredisent (1,5 fois),
 * le prix américain départage : on garde le chiffre du milieu. Même calcul dans api/alerts.ts.
 */
export function boxPrice(avg: number | null, trend: number | null, us: number | null): { v: number; shaky?: boolean } | null {
  if (!avg && !trend) return null
  const far = avg && trend ? Math.max(avg / trend, trend / avg) : 1
  const v = far <= 1.5 ? trend ?? avg! : midPrice([avg, trend, us])!
  return { v: r2(v), ...(far > 2 && v >= 5 ? { shaky: true } : {}) }
}
const r2 = (x: number) => Math.round(x * 100) / 100

/** Ce que vaut une carte selon son état, par rapport à une carte neuve ou excellente (estimation). */
export const COND_RATE: Record<string, number> = { NM: 1, EX: .85, GD: .65, LP: .5, PL: .35, PO: .2 }
