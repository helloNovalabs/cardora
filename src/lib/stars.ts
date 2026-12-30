import { getAppLang } from './i18n'

/** Les cartes montrées avant la connexion : une par jeu, pour qu'on voie que Cardora ne fait pas que Pokémon.
 *  Leurs images sont chez nous (public/etoiles), légères ; leur prix du jour est lu après, sans bloquer l'affichage. */
export interface Star { game: string; name: string; fr?: string; from: string; cat?: number; set?: string; id: string }
const ALL: Star[] = [
  { game: 'dbfw', name: 'Son Goku', from: 'Dragon Ball', cat: 80, set: '24569', id: '677550' },
  { game: 'onepiece', name: 'Roronoa Zoro', from: 'One Piece', cat: 68, set: '3188', id: '454513' },
  { game: 'yugioh', name: 'Blue-Eyes White Dragon', fr: 'Dragon Blanc aux Yeux Bleus', from: 'Yu-Gi-Oh!', cat: 2, set: '24808', id: '731471' },
  { game: 'magic', name: 'Ral, Crackling Wit', fr: 'Ral, l’intellect crépitant', from: 'Magic', cat: 1, set: '23447', id: '558348' },
  { game: 'lorcana', name: 'Ariel', from: 'Lorcana', cat: 71, set: '24414', id: '657885' },
  { game: 'swu', name: 'Darth Vader', fr: 'Dark Vador', from: 'Star Wars', cat: 79, set: '24660', id: '704335' },
  { game: 'riftbound', name: 'Diana', from: 'Riftbound', cat: 89, set: '24560', id: '684506' },
  { game: 'pokemon', name: 'Dracaufeu-ex', from: 'Pokémon', id: 'sv03.5-199' },
]
/** En français : pas de Dragon Ball (ce jeu n'existe pas en français, voir pickGames), et les noms français. */
const FR = ALL.filter(s => s.game !== 'dbfw').map(s => ({ ...s, name: s.fr ?? s.name }))
export const stars = () => (getAppLang() === 'fr' ? FR : ALL)
export const starPic = (s: Star) => `/etoiles/${s.game}.webp`

const prices = new Map<string, string>()
/** Le prix du jour déjà lu, écrit comme dans le reste de l'appli. */
export const starPrice = (s: Star) => prices.get(s.id)
/** Va lire le prix du jour. Sans réseau ou sans prix, on n'affiche rien plutôt qu'un chiffre inventé. */
export async function loadStarPrice(s: Star) {
  if (prices.has(s.id)) return
  try {
    const { fmt } = await import('./store')
    if (s.cat && s.set) {
      const p = await (await import('./tcg')).tcgCardPrice(s.cat, s.set, s.id)
      if (p?.value != null) prices.set(s.id, fmt(p.value, p.currency))
    } else {
      const { price } = await (await import('./games')).pokemonDetail(s.id)
      if (price.value != null) prices.set(s.id, fmt(price.value, price.currency))
    }
  } catch { /* pas de prix : la carte reste, sans chiffre */ }
}
