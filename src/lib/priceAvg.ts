import type { Price } from './types'

/** Le chiffre du milieu : un seul prix fou (une vente abîmée, une erreur d'annonce) ne change plus rien. */
export function midPrice(xs: (number | null | undefined)[]): number | null {
  const ok = xs.filter((x): x is number => typeof x === 'number' && Number.isFinite(x) && x > 0).sort((a, b) => a - b)
  if (!ok.length) return null
  const m = ok.length >> 1
  return Math.round((ok.length % 2 ? ok[m] : (ok[m - 1] + ok[m]) / 2) * 100) / 100
}

const pos = (x?: number | null) => (typeof x === 'number' && Number.isFinite(x) && x > 0 ? x : null)
/**
 * Le prix de vente américain (« market », tiré de vraies ventes), ou null s'il n'y en a pas. Jamais une annonce à la place : avant le 24/12/2026,
 * la moyenne des annonces en tenait lieu, et une annonce écrite pour ne pas vendre donnait 213 589 $ à une carte Yu-Gi-Oh!.
 * Dix fois sous l'annonce la moins chère, c'est une erreur (1,45 $ pour une carte à 970 $). Moins loin, les ventes ont raison :
 * Kyogre ex, 280 $ d'après les ventes et 1 500 $ en annonce, s'est vendu 132 $ un peu joué (PriceCharting : 385 $ en note 7).
 */
export function saneMarket(market?: number | null, low?: number | null): number | null {
  const m = pos(market), l = pos(low)
  return m != null && !(l != null && l > 5 && m < l / 10) ? m : null
}
/** La version américaine à lire d'abord : la Holo quand la carte n'existe pas en Normale. Le même choix dans api/alerts.ts. */
export const usMain = (v?: { normal?: boolean; holo?: boolean }): [string, string] => (v?.holo && !v.normal ? ['holofoil', 'normal'] : ['normal', 'holofoil'])
/** À partir de là, une annonce est un chiffre écrit pour ne pas vendre. */
export const MAX_ASK = 20000
/** Prix, jour, et 1 si c'est une annonce et pas une vente (scripts/dernieres-ventes.py). */
export type LastSale = [number, string, 1?]
/** Sans vente récente : la dernière vente connue, sinon l'annonce la moins chère. Une vieille vente au-dessus de l'annonce du jour ne vaut plus : on peut l'acheter moins cher. */
export function noSale(low?: number | null, last?: LastSale): Partial<Price> | null {
  const l = pos(low), ask = l != null && l < MAX_ASK ? l : null
  // Jamais vendue, et plus aucune annonce aujourd'hui : la dernière annonce vue
  if (last?.[2]) return ask != null ? noSale(low) : { value: last[0], updated: last[1], source: 'Dernière annonce vue', est: 'ask' }
  if (last && !(ask != null && ask < last[0])) return { value: last[0], updated: last[1], source: 'Dernier prix connu', est: 'sale' }
  return ask == null ? null : { value: ask, source: 'Annonce la moins chère', est: 'ask' }
}

/** Anciennes cartes Pokémon (jusqu'à XY) : beaucoup se vendent usées, ce qui tire la moyenne Cardmarket vers le bas. */
const OLD = /^(base|basep|gym|neo|lc|si|ecard|wp|np|ex|pop|tk|dp|pl|ru|hgss|col|bw|xy|g1|dc|dv)/
export const isOldPoke = (id: string) => OLD.test(id) && !/^exu/.test(id)

/** Les autres jeux passent par le même calcul sous le nom « eu » : aucun repère vérifié pour eux, on garde Cardmarket. « jp » : les cartes Pokémon japonaises. */
const isPoke = (id: string) => id !== 'eu' && id !== 'jp'
/** Cartes japonaises : peu vendues aux États-Unis (Regice ex : 19 € là-bas, aucune annonce européenne sous 60 €). Quand l'annonce la moins chère et la moyenne du mois disent aussi plus cher, l'Europe a raison.
 *  Sauf si l'Europe demande plus de 10 fois plus et qu'une annonce américaine est au prix américain : Cardmarket parle d'une autre version (Pikachu ex 227/742 : 740 € au lieu de 7 €). */
export const jpSure = (id: string, f: PokeFigs, tp: number, usLow?: number | null) => id === 'jp' && !(usLow && usLow <= tp * 1.5 && (f.avg30 ?? 0) > tp * 10) && (f.low ?? 0) > tp * 1.5 && (f.avg30 ?? 0) > tp * 2
/** La part du prix américain (cartes en très bon état) quand il est nettement plus haut que Cardmarket (tous états mélangés). */
const usPart = (id: string) => (isOldPoke(id.replace(/^rev-/, '')) ? 1 : .6)

/**
 * Le prix d'une carte Pokémon en bon état, en euros. `cm` : les chiffres Cardmarket (tous états mélangés), `tp` : TCGplayer converti en euros.
 * Les deux marchés proches (à 30 % près) : le chiffre du milieu de Cardmarket. TCGplayer nettement plus cher : les cartes usées tirent Cardmarket vers le bas.
 * Réglé le 24/12/2026 sur les ventes eBay de 24 cartes notées PSA 7 à 9 : une ancienne vaut alors le prix américain
 * (Dracaufeu Set de Base : 897 €, ventes à 613 et 968 €) ; une récente, 40 % Europe et 60 % États-Unis (Dracaufeu-GX : 555 €, ventes à 387 et 624 €).
 * `k` : de combien le prix a été relevé (1 = pas touché), pour garder les moyennes 7 et 30 jours à la même échelle.
 */
export function goodPrice(id: string, cm: (number | null | undefined)[], tp: number | null): { v: number; k: number } | null {
  const m = midPrice(cm)
  if (m == null) return null
  if (tp == null || !isPoke(id) || m < 2 || tp <= m * 1.3) return { v: m, k: 1 }
  const w = usPart(id), v = Math.round((m * (1 - w) + tp * w) * 100) / 100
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
/** Prix instable : la tendance, la semaine et le mois se contredisent (plus du double). Pas pour les cartes à moins de 5 €. */
export const shaky = (...figs: (number | null | undefined)[]) => { const l = figs.filter((x): x is number => !!x && x > 0); return l.length > 1 && Math.max(...l) >= 5 && Math.max(...l) / Math.min(...l) > 2 }
/** Pour un prix instable : du plus bas au plus haut entre le prix affiché, la semaine et le mois. null quand l'écart ne dépasse pas 20 %. */
export function priceRange(p: Pick<Price, 'value' | 'avg7' | 'avg30'>): [number, number] | null {
  const l = [p.value, p.avg7, p.avg30].filter((x): x is number => typeof x === 'number' && x > 0)
  const a = Math.min(...l), b = Math.max(...l)
  return l.length > 1 && b > a * 1.2 ? [a, b] : null
}
/** Trop peu de ventes : hier, la semaine et le mois donnent le même chiffre, donc une seule vente connue ; et aucun autre marché ne le confirme. */
export const thin = (f: PokeFigs, tp: number | null) => !!f.avg1 && f.avg1 >= 5 && f.avg1 === f.avg7 && f.avg1 === f.avg30 && (tp == null || Math.max(tp / f.avg1, f.avg1 / tp) > 2)

/**
 * L'annonce la moins chère ne compte pas quand elle dépasse de loin les ventes de la semaine et du mois, qui sont d'accord entre elles :
 * Seulement sans prix américain pour départager (Android 18 : une vente à 5 €, annonces à 24 €, 21 € aux États-Unis : ce sont les annonces qui ont raison) ;
 * il ne reste qu'un vendeur qui rêve (30 000 € pour une carte vendue 41 € cette semaine et 45 € ce mois-ci).
 */
export function realLow<T extends PokeFigs>(f: T): T {
  const a = f.avg7 ?? 0, b = f.avg30 ?? 0
  // La tendance ou la dernière vente rejoint l'annonce : la carte est vraiment montée
  if (Math.max(f.trend ?? 0, f.avg1 ?? 0) >= (f.low ?? 0) / 2) return f
  // Tous les chiffres identiques : une seule vente, trop peu pour écarter l'annonce
  return a > 0 && b > 0 && (a !== b || f.avg !== a) && Math.max(a / b, b / a) <= 2.5 && (f.low ?? 0) > 4 * Math.max(a, b) ? { ...f, low: null } : f
}
export interface PokeFigs { avg?: number | null; avg30?: number | null; trend?: number | null; avg7?: number | null; low?: number | null; avg1?: number | null }
/**
 * Le prix d'une carte Pokémon, en croisant les deux marchés. `tp` : TCGplayer converti en euros.
 * `wrong` : la source relie cette carte au mauvais produit Cardmarket (liste public/data/poke-wrong.json) ; on prend alors l'autre marché.
 * Même calcul dans api/alerts.ts (à garder pareil, un test compare les deux).
 */
export function pokePrice(id: string, cm0: PokeFigs, us: number | null, wrong = false, usLow?: number | null): PokePrice | null {
  const tp = US_EN_ONLY.has(id) ? null : us
  const cm = tp == null ? realLow(cm0) : cm0
  // Un seul chiffre à plus de 20 000 €, sans aucune vente ce mois-ci : écrit pour ne pas vendre
  if (tp == null && !cm.avg30 && !cm.avg7 && Math.max(cm.avg ?? 0, cm.trend ?? 0) >= MAX_ASK) return null
  // Un chiffre très en dessous de l'annonce la moins chère est une panne de Cardmarket (tendance à 0,02 €), pas un prix
  const low = cm.low ?? 0
  const list = steady(cm, [cm.avg, cm.avg30, cm.trend, cm.avg7].filter(x => x != null && x >= low / 2))
  // Autres jeux : quand les chiffres européens se contredisent, le prix américain compte comme une voix de plus (comme boxPrice)
  const good = wrong ? null : goodPrice(id, !isPoke(id) && tp && list.length > 1 ? [...list, tp] : list, tp)
  if (!good) return tp == null ? null : { v: r2(tp), k: 1, us: true }
  const m = midPrice([good.v / good.k])!, flags = { ...(shaky(cm.trend, cm.avg30, cm.avg7) ? { shaky: true } : {}), ...(thin(cm, tp) ? { thin: true } : {}) }
  if (tp == null || Math.max(m, tp) < 2) return floor(good, m, low, tp, { us: false, ...flags })
  // Bien plus cher en Europe qu'une carte neuve aux États-Unis : c'est une autre version de la carte
  if (m > tp * 3 && !jpSure(id, cm, tp, usLow)) return { v: r2(tp), k: 1, us: true }
  // Autres jeux : dix fois moins cher qu'aux États-Unis, Cardmarket est en panne ou parle d'une autre version (0,16 € pour une carte à 100 €)
  if (!isPoke(id) && tp >= 5 && tp > m * 10) return { v: r2(tp), k: 1, us: true }
  // Les deux marchés se contredisent (plus de 4 fois) : on le dira. Au-delà de 5 fois le prix européen, l'usure n'explique plus rien : on s'arrête là.
  const unsure = { ...(tp > m * 4 ? { unsure: true } : {}), ...flags }
  const v = r2(Math.min(good.v, Math.max(m * CAP, Math.sqrt(m * tp)))), x = calm(id, good.k > CAP ? v : good.v, m, usLow)
  return floor(x === good.v ? good : { v: x, k: x / m }, m, low, tp, { us: false, ...unsure })
}
/**
 * Carte ancienne relevée au prix américain, alors qu'on en trouve une bien moins cher là-bas : entre les deux (Noctali Aquapolis : 3 600 $ d'après
 * deux ventes, annonce à 749 $). Réglé le 26/12/2026 sur 679 cartes anciennes : 88 % tombent dans les ventes PriceCharting (non notée à note 8) au lieu de 83 %.
 */
const calm = (id: string, v: number, m: number, usLow?: number | null) => (usLow && v > m && isOldPoke(id.replace(/^rev-/, '')) && v > usLow * 1.3 ? r2(Math.max(m, Math.sqrt(v * usLow * 1.3))) : v)
/** Jamais moins que l'annonce la moins chère. Une annonce à plus du double est peut-être rêvée : on s'arrête entre les deux. */
function floor(g: { v: number; k: number }, m: number, low: number, tp: number | null, rest: Omit<PokePrice, 'v' | 'k'>): PokePrice {
  if (low <= g.v || (tp != null && tp < g.v)) return { ...g, ...rest }
  const v = r2(low <= g.v * 2 ? low : Math.sqrt(low * g.v))
  return { v, k: v / m, ...rest }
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

/** Cartes que les deux marchés estiment mal : prix en euros tirés de leurs ventes eBay notées (relevé le SOLD_AT) : le milieu entre PSA 7 et PSA 8 ; pour ecard1-6 et col1-SL6, le milieu entre le prix américain non noté et le PSA. Pour pop5-16 et pop5-17, PSA 7 seul (trop peu de ventes en PSA 8). Même milieu pour dp3-14, hgss3-88 et col1-SL10. ex8-107 : ventes non notées en très bon état. Les autres, à partir de ex8-107 : relues en PSA le 25/12, ou PriceCharting (notes 7 et 8 à 75 %) quand il n'y a pas assez de ventes PSA. Le 26/12, 23 cartes de plus : quand le prix montait, le plus bas de ces deux avis. Attention, PriceCharting a une page par version (brillante ou non) : vérifier la bonne. À refaire de temps en temps. */
export const SOLD: Record<string, number> = { 'ex11-113': 3420, 'sv08.5-161': 990, 'ecard1-6': 950, 'ex3-100': 920, 'col1-SL6': 500, 'ex6-7': 78, 'ex15-100': 10950, 'ex13-104': 10160, 'ex8-105': 6560, 'ex13-102': 4840, 'ex15-101': 4830, 'bw8-134': 1025, 'np-7': 870, 'smp-SM166': 200, 'smp-SM148': 175, 'exu-H': 28, 'ex11-112': 3790, 'ex16-102': 2200, 'np-31': 175, 'ex8-107': 24500, 'ex8-106': 5100, 'ex14-99': 2840, 'ex14-100': 2210, 'ex12-92': 1700, 'dpp-DP05': 2000, 'dpp-DP25': 500, 'ex12-88': 680, 'bwp-BW74': 590, 'dp3-14': 445, 'np-5': 410, 'xy7-89': 45, 'ex13-6': 60, 'bwp-BW53': 60, 'ecard2-30': 60, 'ecard2-33': 80, 'hgss3-88': 415, 'ex11-12': 520, 'np-9': 175, 'ex15-94': 115, 'xy10-105a': 115, 'col1-SL10': 1570, 'pop4-5': 750, 'pop5-16': 11200, 'pop5-17': 9300, 'ex7-107': 9200, 'ex7-109': 5000, 'ecard2-H28': 1260, 'ecard2-150': 1690, 'dp5-99': 1070, 'col1-SL1': 900, 'ex3-90': 790, 'pop4-17': 745, 'ecard2-H21': 360, 'ecard2-H12': 255, 'pl2-105': 220, 'pop4-11': 150, 'bw8-137': 450, 'bw8-132': 420, 'sm9-164': 325, 'ex5-94': 310, 'ex11-16': 195, 'neo4-7': 190, 'xyp-XY110': 150, 'sm7.5-78': 100, 'hgss3-THREE': 100, 'hgss1-4': 70, 'xy7-88': 65, 'ecard2-22': 21 }
/** Cartes données dans chaque langue, dont l'anglaise vaut trois fois les autres : le prix américain ne vaut que pour elle (voir OWN_LANG dans langPrice.ts). Le même que dans api/alerts.ts. */
export const US_EN_ONLY = new Set(['svp-150', 'svp-224'])
export const SOLD_AT = '2026-12-25'
/** Fixées plus tard. ecard2-22 (Magnéton) : 8 ventes en très bon état d'octobre à décembre, de 15 à 38 $, milieu 22 $ ; Cardmarket donne 79 €. */
export const SOLD_LATE: Record<string, string> = { 'ecard2-22': '2026-12-31' }
/** Un prix fixé d'après les ventes eBay : ses anciens relevés sont calculés autrement, on n'en tire ni hausse ni baisse. */
export const isSold = (p?: { source: string } | null) => p?.source === 'Ventes eBay'
