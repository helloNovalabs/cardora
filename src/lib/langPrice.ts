import type { Cond } from './copies'
import type { Card, Price } from './types'

/**
 * Le prix d'un exemplaire selon sa langue et son état, à partir du prix affiché.
 * Le prix affiché mélange toutes les langues (Cardmarket ne les sépare pas) et vaut pour une carte neuve
 * (vérifié le 24/12/2026 sur 72 cartes : il égale le prix « Near Mint » américain, à 16 % près).
 */

/** Ce que garde une carte usée, mesuré sur les prix par état de TCGplayer (8 extensions, 24/12/2026) puis rapproché des annonces européennes. Une carte ancienne perd bien plus qu'une récente. */
const RATES: Record<'old' | 'mid' | 'new' | 'any', Record<Cond, number>> = {
  old: { NM: 1, EX: .62, GD: .42, LP: .34, PL: .26, PO: .19 },
  mid: { NM: 1, EX: .77, GD: .66, LP: .53, PL: .41, PO: .33 },
  new: { NM: 1, EX: .89, GD: .76, LP: .61, PL: .48, PO: .4 },
  any: { NM: 1, EX: .78, GD: .64, LP: .52, PL: .41, PO: .32 },
}
type Who = Pick<Card, 'game' | 'setId' | 'id'>
/** L'âge d'une extension Pokémon, d'après son identifiant : Écarlate et Violet, Épée et Bouclier et après = récent ; Soleil et Lune = entre deux ; le reste = ancien. */
const era = (c?: Who | null) => {
  if (!c || c.game !== 'pokemon' || /^(tcg-|\d+$)/.test(c.setId)) return 'any' as const
  // Collections McDonald’s : « 2023sv » ; kits du dresseur : « tk-sm-r »
  const s = c.setId.replace(/^(20\d\d|tk-)/, '')
  return /^(me|sv|swsh|cel25|30th)/.test(s) ? 'new' as const : /^(sm|det)/.test(s) ? 'mid' as const : 'old' as const
}
export const condRate = (c: Who | null | undefined, cond?: Cond) => RATES[era(c)][cond ?? 'NM'] ?? 1

/** Prix des autres langues par rapport à l'anglais, selon le prix anglais : jusqu'à 1 €, 5 €, 20 €, 100 €, au-delà (médianes Cardmarket, carte neuve, octobre et décembre 2026). */
const STEPS = [1, 5, 20, 100]
const TO_EN: Record<string, number[]> = {
  fr: [1, 1.5, 1.21, 1.24, 1.07],
  es: [1, 1.51, 1.16, 1.02, .92],
  de: [1, 1, .94, .89, .79],
  it: [1, .66, .64, .68, .8],
}
/**
 * Cartes dont les langues n'ont rien à voir avec l'écart habituel : ce que vaut chaque langue par rapport au prix affiché.
 * « Hôtel Au paradis » 2024 et 2025, annonces Cardmarket en très bon état et ventes américaines du 25/12/2026 :
 * n° 150 = 97 € en français, 375 anglais, 80 allemand, 60 espagnol et italien ; n° 224 = 95, 315, 60, 35 et 45.
 */
export const OWN_LANG: Record<string, Record<string, number>> = {
  'svp-150': { fr: .84, en: 3.23, de: .69, es: .52, it: .52 },
  'svp-224': { fr: 1, en: 3.39, de: .64, es: .38, it: .48 },
}
/** L'édition du baromètre Manakodex d'où viennent les écarts carte par carte (mise à jour par scripts/langues.py). */
export const LANG_AT = '2026-12'
/** Les langues dont on connaît l'écart de prix (Pokémon seulement). */
export const PRICED_LANGS = ['fr', 'en', 'de', 'es', 'it']
export const hasLangPrice = (c?: Who | null) => c?.game === 'pokemon' && !/^\d+$/.test(c.id) && !/^tcg-/.test(c.setId)

/** De combien le prix affiché change dans cette langue ; 1 quand on ne sait pas. `eur` : le prix affiché, en euros. */
export function langRate(c: Who & Pick<Card, 'langs'> | null | undefined, price: Pick<Price, 'lg' | 'source' | 'k'> | null | undefined, lang: string | undefined, eur: number): number {
  if (!c || !lang || !hasLangPrice(c) || c.langs?.length === 1 || !PRICED_LANGS.includes(lang) || !(eur >= 1)) return 1
  const mine = OWN_LANG[c.id]
  if (mine) return /^(TCGplayer|Ventes eBay)/.test(price?.source ?? '') ? mine[lang] / mine.en : mine[lang]
  const i = STEPS.filter(s => eur >= s).length
  // Le prix affiché est entre le français et l'anglais : on partage l'écart en deux
  const [fr, en] = price?.lg ?? [Math.sqrt(TO_EN.fr[i]), 1 / Math.sqrt(TO_EN.fr[i])]
  const own = lang === 'fr' ? fr : lang === 'en' ? en : en * TO_EN[lang][i]
  // Un prix américain est déjà celui d'une carte anglaise
  if (/^(TCGplayer|Ventes eBay)/.test(price?.source ?? '')) return own / en
  // Carte ancienne : le prix tient déjà compte des ventes américaines, et les annonces « neuves » les moins chères sont souvent des cartes usées. On ne garde que la moitié de l'écart.
  return price?.k ? Math.sqrt(own) : own
}
