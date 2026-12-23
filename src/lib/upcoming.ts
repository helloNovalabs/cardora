/** Les prochaines sorties : extensions annoncées (TCGplayer) et nouveaux jeux (liste vérifiée à la main). */
export interface Upcoming { game: string; name: string; date: string; id?: string; newGame?: boolean; note?: string }

/** Nouveaux jeux annoncés, vérifiés sur les sites officiels. Date « AAAA-MM » quand seul le mois est connu. */
export const NEW_GAMES: Upcoming[] = [
  { game: 'naruto', name: 'NARUTO CARD GAME', date: '2027-06', newGame: true, note: 'Bandai, sortie dans le monde entier' },
]

/** Visuels officiels d'extensions que TCGplayer n'a pas encore en photo, pris sur le site de l'éditeur (vérifiés le 23/12/2026).
 *  Clé : catégorie/groupe TCGplayer. `wide` : une image en largeur, qui remplit le cadre. Une vraie photo de produit passe toujours avant.
 *  Union Arena n'y est pas : son site interdit d'afficher ses images ailleurs, on montre donc le logo sur de vraies cartes. */
export const SET_PICS: Record<string, { src: string; wide?: boolean }> = {
  '63/24979': { src: 'https://world.digimoncard.com/images/products/pack/ver28/img_pkg.png' },
  '89/24832': { src: 'https://cmsassets.rgpub.io/sanity/images/dsfx7636/news_live/9d34ddcd273f4e2119ccad6c3b021f6166664a91-2880x1620.jpg?w=1100', wide: true },
  '89/24993': { src: 'https://cmsassets.rgpub.io/sanity/images/dsfx7636/news_live/014147566751abcc4bb07de4929b650f1cf292e4-1478x832.jpg?w=1100', wide: true },
}

export const NOISE = /release event|pre-?release|promo|commander:|event cards|art series|minigames|token|starter deck|structure deck|armory deck|blitz deck|deck set|\bkit\b|^st-?\d/i

/** Sorties après aujourd'hui (8 mois au plus pour les extensions), sans promos ni doublons, les plus proches d'abord. */
export function pickUpcoming(byGame: { game: string; sets: { id: string; name: string; date?: string }[] }[], curated: Upcoming[], today: string): Upcoming[] {
  const lim = new Date(today + 'T12:00:00Z'); lim.setUTCMonth(lim.getUTCMonth() + 8)
  const max = lim.toISOString().slice(0, 10)
  const sets = byGame.flatMap(g => g.sets
    .filter(s => s.date && s.date > today && s.date <= max && !NOISE.test(s.name))
    .map(s => ({ game: g.game, name: s.name, date: s.date!, id: s.id })))
  const news = curated.filter(c => c.date.length === 7 ? c.date >= today.slice(0, 7) : c.date > today)
  const byDate = (a: Upcoming, b: Upcoming) => a.date.localeCompare(b.date) || a.name.localeCompare(b.name)
  // Les nouveaux jeux d'abord (rares, attendus), puis les extensions par date
  return [...news.sort(byDate), ...sets.sort(byDate)]
}
