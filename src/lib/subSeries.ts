import { frPhoto } from './frPhotos'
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

const PARENT = new Map(Object.entries(SUBS).flatMap(([p, l]) => l.map(s => [s, p] as const)))
/** L'extension où compte une carte : la Collection Classique (« cel25cc ») compte dans Célébrations (« cel25 »). */
export const parentSet = (setId: string) => PARENT.get(setId) ?? setId
/** La série spéciale d'une carte d'après son identifiant (« 30th-c-005 » → « 30th-c »), sinon rien. */
export const subOf = (cardId: string) => { const s = cardId.slice(0, cardId.lastIndexOf('-')); return CHILD.has(s) ? s : undefined }
const CLASSIC = 'Collection Classique'
/** Le nom court d'une série spéciale, pour dire de quoi une extension est faite. */
export const subLabel = (sub: string) => (/^(cel25cc|30th-c)$/.test(sub) ? CLASSIC : sub === 'exu' ? 'Collection Zarbi' : sub.endsWith('gg') ? 'Galerie Galaroise' : sub.endsWith('tg') ? 'Galerie de dresseurs' : 'Coffre chromatique')
/** « Sans rareté » ne dit rien à personne : une carte de la Collection Classique porte ce nom-là. */
export const rarityOf = (cardId: string, r?: string) => (/^(cel25cc|30th-c)-/.test(cardId) && (!r || /^(none|sans raret[eé])$/i.test(r)) ? CLASSIC : r)

/** Code des photos sur le site officiel (assets.pokemon.com) */
const OFFICIAL: Record<string, string> = {
  'swsh12.5gg': 'SWSH12PT5GG', swsh12tg: 'SWSH12TG', swsh11tg: 'SWSH11TG', swsh10tg: 'SWSH10TG', swsh9tg: 'SWSH9TG',
  'swsh4.5sv': 'SWSH45SV', sma: 'SMA', cel25cc: 'CEL25C', '30th-c': '30TH-C',
}
/** Collection Classique de Célébrations : le site officiel garde le numéro d'origine (Dracaufeu CC002 → 4_A). Dans l'ordre CC001 à CC025. */
const CEL25C = '2_A 4_A 15_A1 73_A 8_A 15_A2 15_A3 24_A 20_A 66_A 9_A 86_A 88_A 93_A 17_A 15_A4 109_A 145_A 107_A 113_A 114_A 54_A 97_A 76_A 60_A'.split(' ')
/** Les extensions dont TCGdex n'a pas la photo française mais le site officiel français oui (vérifié carte par carte le 21/12/2026). */
const MAIN: Record<string, string> = {
  dp1: 'DP1', dp2: 'DP2', dp4: 'DP4', dp5: 'DP5', dp6: 'DP6', dp7: 'DP7', col1: 'COL1', hgss1: 'HGSS1', hgss3: 'HGSS3', hgss4: 'HGSS4',
  smp: 'SMP', 'sm3.5': 'SM35', 'sm7.5': 'SM75', sm10: 'SM10', sm11: 'SM11', sm115: 'SM115', det1: 'DET', swshp: 'SWSHP', xyp: 'XYP', xya: 'XYA', cel25: 'CEL25',
  dp3: 'DP3', pl1: 'PL1', pl2: 'PL2', pl3: 'PL3', pl4: 'PL4', // l'allemand et l'espagnol n'ont pas ces photos chez TCGdex
  hgss2: 'HGSS2', mep: 'MEP', svp: 'SVP', mee: 'MEE', sve: 'SVE',
}
/** Les photos récentes sont dans un autre dossier du site officiel, avec un numéro sans zéro devant (« 001 » → « 1 »). */
const NEW_DIR = new Set(['30TH-C', 'MEP', 'SVP', 'MEE', 'SVE'])
/** Cartes que le site français n'a pas non plus (vérifié une par une le 22/12/2026) : on ne promet pas leur photo. */
const NO_FR = new Set(['mep-032', 'mep-078', 'mep-079', 'mep-089', 'mep-090', 'mep-115', 'mep-116', 'mep-117', 'xyp-XY94',
  ...Array.from({ length: 16 }, (_, i) => `sve-${String(i + 9).padStart(3, '0')}`),
  ...[4, 7, 22, 23, 24, 44, 51, 53, 62, 63, 78, 98, 99, 119, 148, 170, 183, 184, 206, 207, 222, 223, 237, 238, 247, 248].map(n => `smp-SM${String(n).padStart(2, '0')}`)])
function officialNum(code: string, n: string): string {
  if (code === 'CEL25C') return CEL25C[parseInt(n.slice(2), 10) - 1] ?? n
  if (code === 'HGSS2' && n === 'TWO') return '96'
  return NEW_DIR.has(code) ? n.replace(/^0+(?=\d)/, '') : n
}
const LANG_DIR: Record<string, [dir: string, tag: string]> = {
  fr: ['cms2-fr-fr', 'FR'], en: ['cms2', 'EN'], de: ['cms2-de-de', 'DE'], es: ['cms2-es-es', 'ES'], it: ['cms2-it-it', 'IT'], pt: ['cms2-pt-br', 'PT-BR'],
}

const officialUrl = (code: string | undefined, cardId: string, lang: string) => {
  const l = LANG_DIR[lang]
  if (!code || !l || (lang === 'fr' && NO_FR.has(cardId))) return undefined
  return `https://assets.pokemon.com/${NEW_DIR.has(code) ? 'static-assets/content-assets' : 'assets'}/${l[0]}/img/cards/web/${code}/${code}_${l[1]}_${officialNum(code, cardId.slice(cardId.lastIndexOf('-') + 1))}.png`
}
/** La photo officielle d'une carte d'extension normale, dans une autre langue que l'anglais (TCGdex a déjà l'anglais). */
export const mainPic = (cardId: string, lang: string): string | undefined =>
  (lang === 'fr' ? frPhoto(cardId) : undefined) ?? (lang === 'en' ? undefined : officialUrl(MAIN[cardId.slice(0, cardId.lastIndexOf('-'))], cardId, lang))

/** Cartes que TCGdex n'a pas dans une langue alors que le site officiel de cette langue a leur photo (vérifié par sondage le 23/12/2026). */
const GAPS: Record<string, string> = {
  de: 'bwp xyp', es: 'dp1 dp2 dp3 dp4 dp6 dp7 pl1 pl4 hgss1 hgss2 bwp g1 sm115',
  it: 'dp1 dp2 dp3 dp4 dp5 dp6 dp7 pl1 pl2 pl4 hgss1 hgss2 hgss3 hgss4 col1 bwp xyp g1 sm115', pt: 'sm115',
}
export const gapPic = (cardId: string, lang: string): string | undefined => {
  const set = cardId.slice(0, cardId.lastIndexOf('-'))
  return GAPS[lang]?.split(' ').includes(set) ? officialUrl(MAIN[set] ?? set.toUpperCase(), cardId, lang) : undefined
}

/** La photo officielle d'une carte de série spéciale (id TCGdex « swsh12.5gg-GG01 ») dans cette langue, ou undefined. */
export function officialPic(cardId: string, lang: string): string | undefined {
  return (lang === 'fr' ? frPhoto(cardId) : undefined) ?? officialUrl(OFFICIAL[cardId.slice(0, cardId.lastIndexOf('-'))], cardId, lang)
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
