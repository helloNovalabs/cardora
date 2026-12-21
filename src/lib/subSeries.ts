/* Les séries spéciales d'une extension Pokémon (Galerie Galaroise, Galerie de dresseurs, Coffre chromatique,
 * Collection Classique, Collection Zarbi ; les Énergies restent à part, comme sur Pokécardex) : rangées à la suite de leur extension, comme sur Pokécardex.
 * Photos : celles du site officiel Pokémon dans la langue choisie quand elles existent, sinon TCGplayer (anglais). */

/** Extension TCGdex → ses séries spéciales TCGdex */
export const SUBS: Record<string, string[]> = {
  'swsh12.5': ['swsh12.5gg'], swsh12: ['swsh12tg'], swsh11: ['swsh11tg'], swsh10: ['swsh10tg'], swsh9: ['swsh9tg'],
  'swsh4.5': ['swsh4.5sv'], sm115: ['sma'], cel25: ['cel25cc'], '30th': ['30th-c'], ex10: ['exu'],
}
/** Groupe TCGplayer où prendre les photos quand POKE_SWAP n'en donne pas (la Collection Zarbi est dans « EX Unseen Forces ») */
export const TCG_PHOTOS: Record<string, number> = { exu: 1398 }
const CHILD = new Set(Object.values(SUBS).flat())
export const isSubSeries = (setId: string) => CHILD.has(setId)

/** Code des photos sur le site officiel (assets.pokemon.com) */
const OFFICIAL: Record<string, string> = {
  'swsh12.5gg': 'SWSH12PT5GG', swsh12tg: 'SWSH12TG', swsh11tg: 'SWSH11TG', swsh10tg: 'SWSH10TG', swsh9tg: 'SWSH9TG',
  'swsh4.5sv': 'SWSH45SV', sma: 'SMA',
}
/** Les extensions dont TCGdex n'a pas la photo française mais le site officiel français oui (vérifié carte par carte le 21/12/2026). */
const MAIN: Record<string, string> = {
  dp1: 'DP1', dp2: 'DP2', dp4: 'DP4', dp5: 'DP5', dp6: 'DP6', dp7: 'DP7', col1: 'COL1', hgss1: 'HGSS1', hgss3: 'HGSS3', hgss4: 'HGSS4',
  smp: 'SMP', 'sm3.5': 'SM35', 'sm7.5': 'SM75', sm10: 'SM10', sm11: 'SM11', sm115: 'SM115', det1: 'DET', swshp: 'SWSHP', xyp: 'XYP', xya: 'XYA', cel25: 'CEL25',
}
const LANG_DIR: Record<string, [dir: string, tag: string]> = {
  fr: ['cms2-fr-fr', 'FR'], en: ['cms2', 'EN'], de: ['cms2-de-de', 'DE'], es: ['cms2-es-es', 'ES'], it: ['cms2-it-it', 'IT'], pt: ['cms2-pt-br', 'PT'],
}

const officialUrl = (code: string | undefined, cardId: string, lang: string) => {
  const l = LANG_DIR[lang]
  return code && l ? `https://assets.pokemon.com/assets/${l[0]}/img/cards/web/${code}/${code}_${l[1]}_${cardId.slice(cardId.lastIndexOf('-') + 1)}.png` : undefined
}
/** La photo officielle d'une carte d'extension normale, dans une autre langue que l'anglais (TCGdex a déjà l'anglais). */
export const mainPic = (cardId: string, lang: string): string | undefined =>
  lang === 'en' ? undefined : officialUrl(MAIN[cardId.slice(0, cardId.lastIndexOf('-'))], cardId, lang)

/** La photo officielle d'une carte de série spéciale (id TCGdex « swsh12.5gg-GG01 ») dans cette langue, ou undefined. */
export function officialPic(cardId: string, lang: string): string | undefined {
  return officialUrl(OFFICIAL[cardId.slice(0, cardId.lastIndexOf('-'))], cardId, lang)
}

const norm = (s: string) => s.toLowerCase().replace(/\s*\(.*?\)\s*/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim()
const numKey = (s: string) => decodeURIComponent(s).split('/')[0].toUpperCase().replace(/^([A-Z]*)0+(\d)/, '$1$2')

/** La photo TCGplayer d'une carte : même nom anglais (s'il est seul), sinon même numéro (GG01, TG01, SV001, ! ou ? des Zarbi…),
 *  sinon même place dans la liste. Les numéros tout courts (« 004 ») ne servent pas : TCGplayer garde parfois le numéro d'origine (« 4/102 »). */
export function matchTcg(c: { localId: string; en?: string }, index: number, tcg: { number: string; name: string; image: string }[]): string | undefined {
  const en = c.en ? norm(c.en) : ''
  const byName = en ? tcg.filter(t => norm(t.name) === en) : []
  if (byName.length === 1) return byName[0].image
  if (/\D/.test(c.localId)) {
    const byNum = tcg.find(t => numKey(t.number) === numKey(c.localId))
    if (byNum) return byNum.image
  }
  return tcg[index]?.image
}
