/** Collections françaises que TCGdex connaît (noms, numéros, prix européens) mais sans photo : McDonald's, kits du dresseur, promos DP, HGSS et Nintendo.
 *  Leurs photos françaises sont chez nous, dans public/fr/<extension>/<numéro>.webp (scripts/photos-fr.py). */
export const FR_OWN: Record<string, string> = {
  '2011bw': 'Collection McDonald’s 2011', '2012bw': 'Collection McDonald’s 2012', '2013bw': 'Collection McDonald’s 2013', '2014xy': 'Collection McDonald’s 2014', '2015xy': 'Collection McDonald’s 2015',
  '2016xy': 'Collection McDonald’s 2016', '2017sm': 'Collection McDonald’s 2017', '2018sm-fr': 'Collection McDonald’s 2018', '2019sm-fr': 'Collection McDonald’s 2019', '2021swsh': 'Collection McDonald’s 2021',
  '2022swsh': 'Collection McDonald’s 2022', '2023sv': 'Collection McDonald’s 2023', '2024sv': 'Collection McDonald’s 2024',
  'tk-ex-latia': 'EX Kit du dresseur Latias', 'tk-ex-latio': 'EX Kit du dresseur Latios', 'tk-ex-p': 'EX Kit du dresseur Posipi', 'tk-ex-m': 'EX Kit du dresseur Négapi',
  'tk-dp-m': 'D&P Kit du dresseur Manaphy', 'tk-dp-l': 'D&P Kit du dresseur Lucario', 'tk-hs-r': 'HS Kit du dresseur Raichu', 'tk-hs-g': 'HS Kit du dresseur Léviator',
  'tk-bw-e': 'N&B Kit du dresseur Minotaupe', 'tk-bw-z': 'N&B Kit du dresseur Zoroark', 'tk-xy-sy': 'XY Kit du dresseur Nymphali', 'tk-xy-n': 'XY Kit du dresseur Bruyverne',
  'tk-xy-w': 'XY Kit du dresseur Grodoudou', 'tk-xy-b': 'XY Kit du dresseur Scalproie', 'tk-xy-latia': 'XY Kit du dresseur Latias', 'tk-xy-latio': 'XY Kit du dresseur Latios',
  'tk-xy-p': 'XY Kit du dresseur Pikachu Catcheur', 'tk-xy-su': 'XY Kit du dresseur Suicune', 'tk-sm-l': 'SM Kit du dresseur Lougaroc', 'tk-sm-r': 'SM Kit du dresseur Raichu d’Alola',
  dpp: 'Promo DP', hgssp: 'Promo HGSS', np: 'Promo Nintendo',
}
/** La photo française gardée chez nous, ou undefined. « np-004 » → /fr/np/4.webp ; « 33b » est la 33 en brillante */
export function frPhoto(cardId: string): string | undefined {
  const at = cardId.lastIndexOf('-'), set = cardId.slice(0, at)
  return Object.hasOwn(FR_OWN, set) ? `/fr/${set}/${cardId.slice(at + 1).replace(/^0+(?=\d)|(?<=\d)b$/g, '')}.webp` : undefined
}
