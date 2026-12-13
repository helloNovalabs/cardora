import type { SetInfo } from './types'

/** Les trois catalogues Pokémon, comme sur Pokécardex : International (FR, EN…), Japon, Chine. */
export const POKE_REGIONS = [
  { id: 'pokemon', label: 'International' },
  { id: 'pokemonjp', label: 'Japon' },
  { id: 'pokemonzh', label: 'Chine' },
] as const
export const isPokemonGame = (g: string) => g === 'pokemon' || g === 'pokemonjp' || g === 'pokemonzh'

/** Les blocs japonais, du plus récent au plus ancien, avec leur date de début au Japon. */
const JP_BLOCS: [from: string, name: string][] = [
  ['2025-08-01', 'Méga-Évolution'],
  ['2023-01-20', 'Écarlate et Violet'],
  ['2019-12-06', 'Épée et Bouclier'],
  ['2016-12-09', 'Soleil et Lune'],
  ['2013-12-06', 'XY'],
  ['2010-12-03', 'Noir et Blanc'],
  ['2006-09-28', 'Diamant et Perle, Platine, LEGEND'],
  ['2003-01-01', 'ADV et PCG (ère ex)'],
  ['0000-00-00', 'Premières séries (1996-2002)'],
]
export const JP_SIDE = { promo: 'Promos', deck: 'Decks, coffrets et kits' } as const

const PROMO = /promo/i
const DECK = /\bdecks?\b|starter|\bkits?\b|\bbox\b|\bset\b|collection file/i

/** Le rayon d'une extension japonaise : promos et decks à part, sinon le bloc de sa date de sortie. */
export function jpShelf(s: SetInfo): string {
  if (s.soon) return 'À venir'
  if (PROMO.test(s.name)) return JP_SIDE.promo
  if (DECK.test(s.name)) return JP_SIDE.deck
  if (!s.date) return 'Autres'
  // Depuis Soleil et Lune, chaque vraie extension a son code (« SV9: … ») ; sans code ce sont des cartes d'événement
  if (s.date >= '2016-12-09' && !/^[A-Za-z0-9.+-]+:/.test(s.name)) return JP_SIDE.promo
  return JP_BLOCS.find(([from]) => s.date! >= from)![1]
}

/** Range les extensions japonaises : blocs du plus récent au plus ancien, puis promos, decks, autres et à venir. */
export function sortJp(list: SetInfo[]): SetInfo[] {
  const order = [...JP_BLOCS.map(b => b[1]), JP_SIDE.promo, JP_SIDE.deck, 'Autres', 'À venir']
  return list
    .map(s => ({ ...s, group: jpShelf(s) }))
    .sort((a, b) => order.indexOf(a.group) - order.indexOf(b.group) || (b.date ?? '').localeCompare(a.date ?? ''))
}

/** Les séries chinoises de TCGdex (noms en chinois) en français. */
const ZH_SERIES: Record<string, string> = { SV: 'Écarlate et Violet', S: 'Épée et Bouclier', SM: 'Soleil et Lune', M: 'Méga-Évolution' }
export const zhSerieName = (id: string) => ZH_SERIES[id] ?? 'Autres'

/** Les extensions chinoises, rangées par série puis par date de sortie de la même extension au Japon (même code).
 *  `jp` : code japonais en minuscules → { name, date } chez TCGplayer. */
export function sortZh(list: (SetInfo & { serie: string })[], jp: Map<string, { name: string; date?: string }>): SetInfo[] {
  const order = ['M', 'SV', 'S', 'SM']
  return list
    .map(s => {
      const j = jp.get(s.id.toLowerCase())
      return { s: { ...s, group: zhSerieName(s.serie), ...(j ? { alt: j.name } : {}) }, date: j?.date ?? '', rank: order.indexOf(s.serie) < 0 ? 99 : order.indexOf(s.serie) }
    })
    .sort((a, b) => a.rank - b.rank || b.date.localeCompare(a.date))
    .map(({ s }) => { const { serie: _, ...rest } = s; return rest })
}

/** « 191 cartes + 61 secrètes » : les secrètes sont celles après le dernier numéro officiel. */
export const secretCount = (s: SetInfo) => (s.last && s.total && s.last > s.total ? s.last - s.total : 0)
