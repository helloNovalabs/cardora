/** Identifiant du jeu : pokemon, magic, onepiece, yugioh, lorcana, foot, f1, et tous les jeux TCGplayer (riftbound, digimon…). */
export type GameId = string

export interface SetInfo {
  id: string
  name: string
  total: number
  /** Numéro de la dernière carte, cartes secrètes comprises */
  last?: number
  /** Dossier des images de ses cartes (Pokémon) */
  art?: string
  logo?: string
  /** Petit symbole de l'extension (Pokémon) */
  symbol?: string
  date?: string
  code?: string
  /** Rangement dans la liste : série (Pokémon), année, type de produit… */
  group?: string
  /** Sport : « fr » = vendu en France et en Europe, « us » = cartes américaines, vide = partout */
  region?: string
  /** Pas encore sorti */
  soon?: boolean
  /** Son nom anglais (pour retrouver son booster chez TCGplayer) */
  alt?: string
  /** Ses cartes sont dans cette langue (ex. « en » pour une extension Pokémon prise chez TCGplayer) */
  lang?: string
  /** Sous-série rangée avec son extension principale (ex. Collection Classique avec 30ᵉ Anniversaire) : l'id de l'extension principale */
  parent?: string
  /** Extension principale : ses sous-séries (galerie, collection classique, énergies…) */
  subs?: { id: string; name: string; total: number }[]
  /** Pas de logo à elle : une marque (étoile promo, logo de son extension principale…) et ce qui la distingue */
  badge?: { img: string; text: string }
  /** Sa vraie série (Pokémon), même rangée ailleurs (ex. « Cartes en anglais ») */
  serie?: string
}

export interface Card {
  key: string // `${game}:${id}`
  game: GameId
  id: string
  setId: string
  setName?: string
  number: string
  name: string
  image: string
  /** Nom anglais, quand `name` est en français (pour les sites et les recherches en anglais) */
  en?: string
  rarity?: string
  /** Seulement ces langues : la carte n'est pas sortie dans les autres (ex. Pikachu Van Gogh, en anglais) */
  langs?: string[]
  /** Cartes de sport : équipe, sous-série, rookie… (elles sont dessinées, pas photographiées) */
  extra?: { /** Son brillant (lib/mirror), quand sa photo ne le montre pas */ foil?: string; /** Son brillant, même si sa photo le montre */ v?: string; /** Carte horizontale dont la photo est couchée (Sorcery, Riftbound) : redressée sur sa fiche */ wide?: boolean; team?: string; sub?: string; rc?: boolean; /** Tirage limité : nombre d’exemplaires */ run?: string; code?: string; k?: string; was?: string; /** Numéro de sa photo, « - » s’il n’y en a pas */ ph?: string; /** Sans photo : celle du même joueur, « collection/photo » (« * » devant : vient d’une autre collection) */ tw?: string; /** Pas encore d’image parce que l’extension n’est pas sortie : sa date de sortie */ soon?: string; /** Aucune photo française connue : carte dessinée, jamais la photo anglaise */ noFr?: string; /** Magic : cette version n'existe pas en français */ notFr?: string }
}

export interface Price {
  value: number | null
  currency: 'EUR' | 'USD'
  source: string
  avg30?: number | null
  /** Prix relevé pour une carte en bon état (cartes anciennes) : de combien, par rapport à la moyenne Cardmarket tous états */
  k?: number
  /** Le prix de chaque version (reverse, holo, brillante…), dans la même monnaie */
  by?: Record<string, number>
  /** Pokémon : ce que valent la française et l'anglaise par rapport à ce prix (public/data/langues/pokemon.json) */
  lg?: [number, number]
  /** Les deux marchés se contredisent : le prix est une estimation */
  unsure?: boolean
  /** Prix instable : il a doublé ou chuté de moitié par rapport au mois */
  shaky?: boolean
  /** Pas un prix du jour (src/lib/secours.ts) : dernière vente connue, dernière annonce, version la moins chère (un minimum), carte du même nom (un repère), une des deux cartes à assembler, la même carte en japonais (cartes chinoises), ou le prix neuf à l'unité dans la boutique de l'éditeur (Panini) */
  est?: 'sale' | 'ask' | 'min' | 'like' | 'part' | 'jp' | 'west' | 'shop'
  /** Une seule vente connue : pas de prix fiable */
  thin?: boolean
  avg1?: number | null
  avg7?: number | null
  low?: number | null
  updated?: string
}
