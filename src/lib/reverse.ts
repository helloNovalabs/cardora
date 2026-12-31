/* Le vrai reflet des Reverse : il change à chaque époque, et souvent avec le type de la carte.
   Les dessins sont refaits d'après de vraies photos (scripts/reverses) et rangés dans public/reverses. */

/** Le type d'une carte, quelle que soit la langue de sa fiche (fr, en, es, it, de, pt). */
const NAMES: Record<string, string> = {
  plante: 'plante grass planta erba pflanze', feu: 'feu fire fuego fuoco feuer fogo', eau: 'eau water agua acqua wasser', electrique: 'electrique lightning rayo lampo elektro eletrico',
  psy: 'psy psychic psiquico psico psycho', combat: 'combat fighting lucha lotta kampf lutador', obscurite: 'obscurite darkness oscura oscurita unlicht finsternis sombrio', metal: 'metal metalica metallo metall',
  fee: 'fee fairy hada folletto fada', dragon: 'dragon drago drache dragao', incolore: 'incolore colorless incolora farblos incolor',
}
const SLUG = Object.fromEntries(Object.entries(NAMES).flatMap(([k, v]) => v.split(' ').map(n => [n, k])))
/** Ce que dessine le reflet : le symbole du type, celui d'Incolore sur une Énergie, une Poké Ball sur un Dresseur. */
export function foilOf(d: { types?: string[] | null; category?: string | null }): string | undefined {
  const t = d.types?.[0]
  if (t) return SLUG[t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()]
  return !d.category ? undefined : /nerg/i.test(d.category) ? 'energie' : /^pok/i.test(d.category) ? undefined : 'ball'
}

type Look = 'contours' | 'geant' | 'tuiles' | 'eclats' | 'feux' | 'semis' | 'moulinets' | 'balls' | 'relief' | 'uni'
/** Extensions dont la feuille brille dans l'illustration, et pas autour (EX Légendes Oubliées à EX Gardiens du Pouvoir). */
const INSIDE: Record<string, Look> = { ex5: 'semis', ex6: 'semis', ex7: 'semis', ex8: 'moulinets', ex9: 'balls', ex10: 'relief' }
export function lookOf(setId: string): Look {
  if (setId === 'lc') return 'feux'
  if (INSIDE[setId]) return INSIDE[setId]
  if (/^(bw([2-9]|1[01])|dv1|xy([1-9]|1[01])|g1)$/.test(setId)) return 'contours'
  if (/^sm\d/.test(setId)) return 'geant'
  if (/^swsh\d/.test(setId)) return 'tuiles'
  if (/^sv\d/.test(setId)) return 'eclats'
  return 'uni'
}

/** Le cadre de l'illustration, en % de la carte : gauche, haut, droite, bas. */
type Box = [number, number, number, number]
function artBox(setId: string, foil?: string): Box {
  if (setId === 'lc') return [11, 12, 88.5, 52]
  if (/^ecard/.test(setId)) return [10, 12, 95, 50]
  const old = /^ex\d/.test(setId), dp = /^(dp|pl|hgss|col|ru)\d/.test(setId), bw = /^(bw|xy|dc|g|dv)\d/.test(setId)
  if (foil === 'energie') return old || dp || bw ? [7, 15, 93, 52] : [4, 11, 96, 64]
  if (foil === 'ball') return bw ? [8, 17, 92, 52] : old || dp ? [8, 14, 92, 51] : [5, 13, 95, 52.5]
  return old ? [8, 10, 92, 46.5] : dp ? [6.5, 9.5, 93.5, 52] : bw ? [7, 9.5, 93, 51.5] : [5.5, 9.5, 94.5, 51]
}

export interface Reverse { look: Look; img?: string; clip: string; logo?: string }
/** Le reflet d'une Reverse : son dessin, l'endroit où il brille, et le logo de l'extension tamponné dans l'image (EX Team Rocket Returns à EX Gardiens du Pouvoir). */
export function reverseOf(setId: string, foil?: string): Reverse {
  const look = lookOf(setId), typed = look === 'contours' || look === 'geant' || look === 'tuiles' || look === 'eclats'
  const n = Number(/^ex(\d+)$/.exec(setId)?.[1] ?? 0), inside = n >= 5
  const [l, t, r, b] = artBox(setId, foil), art = `${l}% ${t}%, ${r}% ${t}%, ${r}% ${b}%, ${l}% ${b}%`
  const [x, y] = look === 'feux' ? [0, 0] : [4, 3], edge = `${x}% ${y}%, ${100 - x}% ${y}%, ${100 - x}% ${100 - y}%, ${x}% ${100 - y}%`
  return {
    look,
    // Type pas encore connu (la fiche arrive) : le brillant seul, sans symbole au hasard
    img: look === 'uni' || (typed && !foil) ? undefined : `/reverses/${look}${typed ? `-${foil === 'energie' ? 'incolore' : foil}` : ''}.webp`,
    clip: inside ? `polygon(${art})` : `polygon(evenodd, ${edge}, ${x}% ${y}%, ${art}, ${l}% ${t}%)`,
    ...(n >= 7 ? { logo: `https://assets.tcgdex.net/en/ex/${setId}/logo.webp` } : {}),
  }
}
