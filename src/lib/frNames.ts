import { otherFr } from './autresJeuxFr'
import { POKE_TYPES, pokeAfter, pokeBefore, pokeTidy } from './pokeBoxFr'
import { cachedJson } from './cache'
import { politeFetch } from './polite'
import { getAppLang } from './i18n'
import { isJumbo, jumboCards } from './jumbos'
import { getPokeLang } from './pokeLang'
import { mainPic } from './subSeries'
import { tcgSets } from './tcg'
import type { Card, GameId, SetInfo } from './types'

/** Noms français officiels des articles du Marché (cartes, extensions, produits scellés). */

export const isFr = () => getAppLang() === 'fr'
const low = (s: string) => s.toLowerCase().replace(/[’]/g, "'").trim()
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

// ---------- Fichiers (chargés une fois, seulement si on en a besoin) ----------

type LorFile = { sets: Record<string, string>; cards: Record<string, [name: string, image: string, en: string]> }
const files = new Map<string, Promise<unknown>>()
/** Gardé en mémoire seulement : trop gros pour le stockage de l'appareil. */
function file<T>(path: string): Promise<T> {
  if (!files.has(path)) files.set(path, fetch(path).then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json() }).catch(e => { files.delete(path); throw e }))
  return files.get(path) as Promise<T>
}
/** Lorcana : les personnages, anglais → français (« Beast » → « La Bête »). */
let chars: Map<string, string> | null = null
const lorcana = () => file<LorFile>('/data/lorcana-fr.json').then(f => {
  if (!chars) { chars = new Map(); for (const [fr, , en] of Object.values(f.cards)) { const e = en.split(' - ')[0]; if (e && !chars.has(low(e))) chars.set(low(e), fr.split(' - ')[0]) } }
  return f
})
/** Star Wars (nom anglais → français), Final Fantasy (numéro → nom), Flesh and Blood (nom anglais → nom et photo) : scripts/autres-fr.py */
type MoreFile = { swu: { sets: Record<string, string>; cards: Record<string, string> }; fftcg: { cards: Record<string, string> }; fab: { cards: Record<string, [name: string, image: string]> } }
const more = () => file<MoreFile>('/data/autres-fr.json')
const charToFr = (s: string) => chars?.get(low(s)) ?? s

// ---------- Pokémon : le nom de chaque Pokémon ----------

let monsEn: Map<string, string> | null = null // anglais → français
let monsFr: Map<string, string> | null = null // français → anglais
let reEn: RegExp | null = null, reFr: RegExp | null = null
export function setMons(mons: Record<string, string>) {
  monsEn = new Map(Object.entries(mons).map(([e, f]) => [low(e), f]))
  monsFr = new Map(Object.entries(mons).map(([e, f]) => [low(f), e]))
  // Le plus long d'abord (« Mewtwo » avant « Mew »), entouré de ce qui n'est pas une lettre
  const re = (l: string[]) => new RegExp(`(?<![\\p{L}])(${l.sort((a, b) => b.length - a.length).map(esc).join('|')})(?![\\p{L}])`, 'giu')
  reEn = re(Object.keys(mons)); reFr = re(Object.values(mons))
}
export const loadMons = () => (monsEn ? Promise.resolve() : file<Record<string, string>>('/data/pokemon-noms-fr.json').then(setMons))

/** « Alolan Exeggutor » → « Noadkoko d’Alola », « Mega Charizard X ex » → « Méga-Dracaufeu X-ex ». */
export function monsToFr(s: string): string {
  if (!reEn) return s
  return s.replace(reEn, m => monsEn!.get(low(m)) ?? m)
    .replace(/\b(Alolan|Galarian|Hisuian|Paldean) ([\p{L}'’.-]+)/gu, (_, r: string, n: string) => `${n} ${({ Alolan: 'd’Alola', Galarian: 'de Galar', Hisuian: 'de Hisui', Paldean: 'de Paldea' } as Record<string, string>)[r]}`)
    .replace(/\bMega (?=\p{L})/gu, 'Méga-')
    .replace(/ ex\b/g, '-ex')
}
/** Le nom anglais d'une carte Pokémon française, pour les sites américains. */
export function monsToEn(s: string): string {
  if (!reFr) return s
  return s.replace(/Méga-/gi, 'Mega ').replace(reFr, m => monsFr!.get(low(m)) ?? m)
    .replace(/(\S+) (d['’]Alola|de Galar|de Hisui|de Paldea)/gi, (_, n: string, r: string) => `${/alola/i.test(r) ? 'Alolan' : /galar/i.test(r) ? 'Galarian' : /hisui/i.test(r) ? 'Hisuian' : 'Paldean'} ${n}`)
    .replace(/-(ex|gx)\b/gi, ' $1')
}

const ENERGY: Record<string, string> = { Grass: 'Plante', Fire: 'Feu', Water: 'Eau', Lightning: 'Électrique', Psychic: 'Psy', Fighting: 'Combat', Darkness: 'Obscurité', Metal: 'Métal', Fairy: 'Fée' }
/** Le nom TCGplayer d'une carte Pokémon : « Mega Greninja ex - 081 » → « Méga-Amphinobi-ex », « Basic Grass Energy - 009 (30th Celebration) » → « Énergie Plante de base (30ᵉ Anniversaire) ». */
/** Une seule écriture : « Mewtwo-GX », « Lugia-EX » (la source écrit tantôt un espace, tantôt un tiret). */
export const gx = (n: string) => energyName(n.replace(/ (GX|EX)(?=$| \()/, '-$1'))
/** La source laisse le type en anglais : « Énergie Psychic de base », « Énergie Amalgamée GrassFirePsychicDarkness ». */
const TYPE_WORDS = ['Grass', 'Fire', 'Water', 'Lightning', 'Psychic', 'Fighting', 'Darkness', 'Metal', 'Fairy', 'Colorless']
const TYPE_IN: [RegExp, string][] = [
  [/^(Énergie|Amulette Féerique) /, 'Plante Feu Eau Électrique Psy Combat Obscurité Métal Fée Incolore'],
  [/^Energía /, 'Planta Fuego Agua Rayo Psíquica Lucha Oscura Metálica Hada Incolora'],
  [/^Energia /, 'Erba Fuoco Acqua Lampo Psico Lotta Oscurità Metallo Folletto Incolore'],
  [/-Energie( |$)/, 'Pflanzen Feuer Wasser Elektro Psycho Kampf Finsternis Metall Feen Farblos'],
]
function energyName(n: string): string {
  const to = TYPE_IN.find(([re]) => re.test(n))?.[1].split(' ')
  return to ? n.replace(/(?:Grass|Fire|Water|Lightning|Psychic|Fighting|Darkness|Metal(?![a-zà-ÿ])|Fairy|Colorless)+(?![a-zà-ÿ])/g, m => (m.match(/[A-Z][a-z]+/g) ?? []).map(w => to[TYPE_WORDS.indexOf(w)] ?? w).join(' ')) : n
}
export const pokeTcgFr = (n: string) => gx(monsToFr(n.replace(/\s+-\s+[A-Z]*\d+[a-z]?(\/[A-Z]*\d+)?(?=\s|$)/g, ''))
  .replace(/\b(?:Basic )?(\w+) Energy\b/g, (m, e: string) => (ENERGY[e] ? `Énergie ${ENERGY[e]}${/^Basic/.test(m) ? ' de base' : ''}` : m))
  .replace(/\(30th Celebration\)/i, '(30ᵉ Anniversaire)').replace(/\(Pok[eé] ?Ball Pattern\)/i, '(Reverse Pokéball)').replace(/\(Master Ball Pattern\)/i, '(Reverse Masterball)'))
/** Extensions TCGplayer dont le site officiel a les photos françaises : le code TCGdex et le dernier numéro vérifié. */
const TCG_FR: Record<string, [string, number]> = { 'tcg-24461': ['mee', 16], 'tcg-24382': ['sve', 8], 'tcg-24451': ['mep', 114] }
const isTcgPoke = (c: Card) => c.game === 'pokemon' && /^\d+$/.test(c.id)

// ---------- Extensions ----------

const clean = (s: string) => low(s).replace(/^[a-z0-9&.+-]{1,9}:\s*/i, '').replace(/^(sm|xy) - /, '').replace(/ base set$/, '').replace(/^scarlet & violet 151$/, '151').replace(/^the /, '').trim()
/** Le nom sans le code de TCGplayer devant (« ME05: Pitch Black » → « Pitch Black »). */
export const bareSet = (s: string) => s.replace(/^(?:(?:[A-Z]{2,4}[0-9.]*|[A-Z]+-?\d+):|(?:SM|XY) -)\s*/, '')

/** One Piece : les noms officiels du site français, à partir de OP09 (aucun nom français trouvé pour celles d'avant). Clé : le code. */
const OP_FR: Record<string, string> = {
  OP09: 'Les Nouveaux Empereurs', OP10: 'Sang Royal', OP11: 'Des Poings vifs comme l’Éclair', OP12: 'L’Héritage du Maître', OP13: 'Successeurs', 'OP14-EB04': 'Les Sept de la Mer d’Azur', 'OP15-EB04': 'Aventure sur l’Île de Dieu',
  OP16: 'L’Heure de la Bataille décisive', OP17: 'Les Guerriers les plus puissants au monde', OP18: 'La Domination de Dieu', OP19: 'Allô le monde, vous m’entendez ?', EB06: 'Extra Booster East Blue',
  'ST-15': 'Deck de démarrage 15 : Edward Newgate (rouge)', 'ST-16': 'Deck de démarrage 16 : Uta (vert)', 'ST-17': 'Deck de démarrage 17 : Don Quijote Doflamingo (bleu)', 'ST-18': 'Deck de démarrage 18 : Monkey D. Luffy (violet)', 'ST-19': 'Deck de démarrage 19 : Smoker (noir)', 'ST-20': 'Deck de démarrage 20 : Charlotte Katakuri (jaune)',
  'ST-22': 'Deck de démarrage 22 : Ace et Newgate', 'ST-23': 'Deck de démarrage 23 : Shanks (rouge)', 'ST-24': 'Deck de démarrage 24 : Jewelry Bonney (vert)', 'ST-25': 'Deck de démarrage 25 : Baggy (bleu)', 'ST-26': 'Deck de démarrage 26 : Monkey D. Luffy (violet et noir)', 'ST-27': 'Deck de démarrage 27 : Marshall D. Teach (noir)', 'ST-28': 'Deck de démarrage 28 : Yamato (vert et jaune)',
  'ST-30': 'Deck de démarrage 30 : Luffy et Ace', 'ST-31': 'Deck de démarrage 31 : Monkey D. Luffy (rouge)', 'ST-32': 'Deck de démarrage 32 : Roronoa Zoro (vert)', 'ST-33': 'Deck de démarrage 33 : Kuzan (bleu)', 'ST-34': 'Deck de démarrage 34 : Charlotte Katakuri (violet)', 'ST-35': 'Deck de démarrage 35 : Sabo (rouge et noir)', 'ST-36': 'Deck de démarrage 36 : Eustass « Captain » Kidd (jaune)',
  EB02: 'Extra Booster Anime 25th Collection', EB03: 'Extra Booster One Piece Heroines Edition', EB05: 'Extra Booster One Piece Heroines Edition vol. 2', PRB01: 'Premium Booster The Best', PRB02: 'Premium Booster The Best vol. 2',
  'ST-21': 'Deck de démarrage EX 21 : Gear 5th', 'ST-29': 'Deck de démarrage 29 : Egg Head',
  'ST-37': 'Deck de démarrage 37 : Les Pirates et la Princesse du Désert', 'ST-38': 'Deck de démarrage 38 : Baroque Works',
}
const EVENT = / Release Event Cards( \([^)]*\))?$/i
/** « OP14-EB04: The Azure Sea's Seven » → « Les Sept de la Mer d’Azur » (rien si l'extension n'existe pas en français). */
export function opSetFr(name: string): string | undefined {
  const code = name.match(/^([A-Z0-9-]+):/)?.[1], fr = code && OP_FR[code]
  return fr ? fr + (EVENT.test(name) ? ' (cartes d’avant-première)' : '') : undefined
}

type SetsFile = { magic: Record<string, string>; yugioh: Record<string, string>; yugiohNo: string[] }
/** Les extensions sorties en français (scripts/extensions-fr.py). */
const setsFile = () => file<SetsFile>('/data/sets-fr.json')
/** Les noms officiels en plus (scripts/noms-produits/autres.py). */
const othersFile = () => file<{ decks: Record<string, string>; magic: Record<string, string>; yugioh: Record<string, string>; cartes: Record<string, string> }>('/data/autres-produits-fr.json')
/** Mal écrits dans la base Konami (« Explosion Del’Aile… ») : le nom d'autres-produits-fr.json est le bon. */
const BAD_FR = /White Dragon Abyss|Darkwing Blast|Ancient Millennium/
/** Les jeux où l'on sait quelles extensions existent en français. */
export const SPLIT_FR = new Set<GameId>(['magic', 'onepiece', 'yugioh', 'fab', 'lorcana'])
/** Chaque extension marquée « fr » (sortie en français) ou « us » (jamais). Les autres jeux : rien. */
export async function markFr(game: GameId, sets: SetInfo[]): Promise<SetInfo[]> {
  if (!SPLIT_FR.has(game)) return sets
  const f = game === 'magic' || game === 'yugioh' ? await setsFile() : null, no = new Set(game === 'yugioh' ? f!.yugiohNo : [])
  const is = (s: SetInfo) => game === 'magic' ? s.id in f!.magic || !!s.soon
    : game === 'yugioh' ? !no.has(s.name)
    // Flesh and Blood : seuls les « History Pack » ont été imprimés en français. Lorcana : D23 et EPCOT, événements américains
    : game === 'fab' ? /^Histor(y|ic) Pack/i.test(s.name)
    : game === 'lorcana' ? !/^(D23|EPCOT)\b/.test(s.name)
    : !!opSetFr(s.name) || s.code === 'OP-PR'
  return sets.map(s => ({ ...s, region: s.id === 'coffrets' || is(s) ? 'fr' as const : 'us' as const }))
}

/** Extensions annoncées, pas encore dans les listes : noms lus sur les sites officiels français (décembre 2026). */
const SOON_FR: Partial<Record<GameId, Record<string, string>>> = {
  pokemon: { 'Flowing Fists': 'Poings Fluides' },
  yugioh: { 'Immortal Phoenix': 'Le Phénix Éternel', 'Maze of Machines': 'Le Labyrinthe des Machines' },
  swu: { 'Legacy of Skywalker': 'L’Héritage des Skywalker', 'Galactic Championship 2026': 'Championnat Galactique 2026' },
  // Noms officiels de Riot (playriftbound.com/fr-fr) ; « Radiance », « Vendetta » et « Proving Grounds » ne changent pas
  riftbound: { Origins: 'Origines', 'Origins: Proving Grounds': 'Origines : Proving Grounds', Spiritforged: 'Armes spirituelles', Unleashed: 'Déchaînement', Legacy: 'Héritage', 'The Reckoning': 'Avènement', 'Gift of the Rift Bundle': 'Coffret Gift of the Rift', 'Riftbound Bundles': 'Lots Riftbound' },
  magic: { 'Nauctis: The Sunken Realm': 'Nauctis : le royaume des profondeurs' },
  // Les boosters existent en français, le site officiel n'est plus qu'en anglais : noms donnés par les boutiques, ou traduits
  fftcg: { 'Emissaries of Light': 'Les Émissaires de la Lumière', 'Resurgence of Power': 'Résurgence du Pouvoir', 'From Nightmares': 'Nés des Cauchemars', 'Dawn of Heroes': 'L’Aube des Héros', 'Beyond Destiny': 'Au-Delà du Destin', 'Hidden Hope': 'Espoir Caché', 'Hidden Trials': 'Épreuves Cachées', 'Hidden Legends': 'Légendes Cachées', 'Tears of the Planet': 'Les Larmes de la Planète', 'Gunslinger in the Abyss': 'Le Pistolero des Abysses', 'Journey of Discovery': 'Voyage de Découverte', 'Memories of Life': 'Mémoires de Vie', 'Blissful Eternity': 'Éternité Bienheureuse', 'Rebellion\'s Call': 'L’Appel de la Rébellion', 'Crystal Dominion': 'L’Empire du Cristal', 'Opus XIII: Crystal Radiance': 'Opus XIII : L’Éclat du Cristal', 'Opus XIV: Crystal Abyss': 'Opus XIV : Les Abysses du Cristal', 'Dreamlike Oceans': 'Océans Oniriques' },
}
/** Les extensions d'un jeu, anglais → français (vide si on ne connaît pas de nom français). */
export async function frSets(game: GameId): Promise<Map<string, string>> {
  const out = new Map(Object.entries(SOON_FR[game] ?? {}).map(([e, f]) => [clean(e), f]))
  if (game === 'yugioh') { const o = await othersFile(); for (const [e, f] of Object.entries(o.yugioh)) out.set(clean(e), f); for (const [e, f] of Object.entries(o.cartes)) out.set('carte|' + low(e), f) }
  // Les extensions japonaises n'ont pas de nom officiel français : le nom de l'extension française quand c'est la même, sinon une traduction. Le nom d'origine se cherche toujours
  if (game === 'pokemonjp') {
    const jp = await file<Record<'extensions' | 'noms', Record<string, string>>>('/data/pokemonjp-fr.json')
    for (const [e, f] of Object.entries(jp.extensions)) out.set(clean(e), f)
    // Les extensions qui sont un seul produit : leur nom à elles, sans toucher au nom du produit
    for (const [e, f] of Object.entries(jp.noms)) out.set('nom|' + clean(e), f)
  }
  if (game === 'pokemon') {
    type S = { id: string; name: string }
    const [en, fr] = await Promise.all(['en', 'fr'].map(l => cachedJson<S[]>(`https://api.tcgdex.net/v2/${l}/sets`, 72)))
    const by = new Map(fr.map(s => [s.id, s.name]))
    // Les codes avec une majuscule (A1, B2…) : Pokémon Pocket, pas de vraies cartes
    for (const s of en) if (by.has(s.id) && !/^[A-Z]/.test(s.id)) out.set(clean(s.name), by.get(s.id)!)
  } else if (game === 'lorcana') for (const [e, f] of Object.entries((await lorcana()).sets)) out.set(clean(e), f)
  else if (game === 'onepiece') for (const s of await tcgSets(68)) { const f = opSetFr(s.name); if (f) out.set(clean(s.name), f) }
  else if (game === 'swu') for (const [e, f] of Object.entries((await more()).swu.sets)) out.set(clean(e), f)
  else if (game === 'yugioh') for (const [e, f] of Object.entries((await setsFile()).yugioh).filter(([e]) => !BAD_FR.test(e))) out.set(clean(e), f)
  else if (game === 'magic') {
    const { magic } = await setsFile()
    const d = await cachedJson<{ data: { code: string; name: string }[] }>(`${SCRY}/sets`, 72)
    for (const x of d.data) if (magic[x.code]) out.set(clean(x.name), magic[x.code])
    // Le nom lu sur le site officiel passe devant
    const o = await othersFile()
    for (const [e, f] of Object.entries(o.magic)) out.set(clean(e), f)
    // Les noms des decks (scripts/noms-produits/decks.txt)
    for (const [e, f] of Object.entries(o.decks)) out.set('deck|' + low(e), f)
  }
  if (game === 'yugioh') for (const [e, f] of [...out]) if (/ \(all[- ]foil edition\)$/.test(e)) out.set(e.replace(/ \([^)]*\)$/, ''), f.replace(/\s*\([^)]*\)$/, '').replace(/^LE DECK DES CHRONIQUES/i, 'Le Deck des Chroniques'))
  return out
}
const SET_WORDS: [RegExp, string][] = [
  // Yu-Gi-Oh! : les boîtes en métal et les decks, rangés comme des extensions
  [/^2020 Tin of Lost Memories Mega Pack$/i, 'Méga-Pack des Souvenirs Perdus 2020'], [/^(\d{4}) Mega-Tins? Mega Pack$/i, 'Méga-Pack des Méga-Boîtes $1'], [/^(\d{4}) Mega-Tins?$/i, 'Méga-Boîtes $1'],
  [/^(\d{4}) Collectible Tins Wave ([\d.]+)$/i, 'Boîtes Collector $1, vague $2'], [/^Collectible Tins (\d{4}) Wave ([\d.]+)$/i, 'Boîtes Collector $1, vague $2'], [/^Collectible Tins Exclusive (\d{4})$/i, 'Boîtes Collector exclusives $1'], [/^Collectible Tins (\d{4})$/i, 'Boîtes Collector $1'],
  [/^Duelist Pack Collection Tin (\d{4})$/i, 'Boîtes Pack du Duelliste $1'], [/^(Zexal|Premium) Collection Tin$/i, 'Boîte Collection $1'], [/^Speed Duel Starter Decks: Match of the Millennium$/i, 'Speed Duel : Le Match du Millénium'], [/^Speed Duel Starter Decks: Twisted Nightmares$/i, 'Speed Duel : Les Cauchemars Tordus'], [/^Speed Duel Starter Decks: Ultimate Predators$/i, 'Speed Duel : Prédateurs Ultimes'],
  [/^Speed Duel Starter Decks: Destiny Masters$/i, 'Speed Duel : Maîtres du Destin'], [/^Speed Duel Starter Decks: Duelists of Tomorrow$/i, 'Speed Duel : Duellistes de Demain'], [/^Speed Duel Tournament Pack (\d+)$/i, 'Pack de Tournoi Speed Duel $1'], [/^Yugi's Legendary Decks$/i, 'Decks Légendaires de Yugi'], [/^Legendary Collection 5D's Mega Pack$/i, 'Collection Légendaire 5D’s, Méga-Pack'], [/^Legendary Collection 3: Yugi's World Mega Pack$/i, 'Collection Légendaire 3 : Le Monde de Yugi, Méga-Pack'],
  [/^Yu-Gi-Oh! The Dark Side of Dimensions Movie Pack: Gold Edition$/i, 'Le Côté Obscur des Dimensions, édition Gold'], [/^Yu-Gi-Oh! The Dark Side of Dimensions Movie Pack$/i, 'Le Côté Obscur des Dimensions'], [/^Yu-Gi-Oh! 3D Bonds Beyond Time Movie Pack$/i, '3D, le film : Réunis au-delà du temps'], [/^McDonald's Promotional Cards (\d+)$/i, 'Cartes promo McDonald’s $1'], [/^Movie Pack$/i, 'Pack du film'], [/^Exclusive Pack$/i, 'Pack exclusif du film'],
  [/^Tournament Pack: 1st Season$/i, 'Pack de Tournoi, saison 1'], [/^Super Starter: Space-Time Showdown$/i, 'Super Deck de Démarrage : La Confrontation de l’Espace-Temps'], [/^Super Starter: V for Victory$/i, 'Super Deck de Démarrage : V pour Victoire'], [/^Yu-Gi-Oh! Advent Calendar(?: \((\d{4})\))?$/i, 'Calendrier de l’Avent $1'], [/^Yugi & Kaiba Collector Box$/i, 'Coffret Collector Yugi et Kaiba'], [/^Noble Knights of the Round Table Box Set$/i, 'Coffret Les Nobles Chevaliers de la Table Ronde'],
  [/^Realm of the Sea Emperor Structure Deck$/i, 'Deck de structure : Le Royaume de l’Empereur des Mers'], [/^War of the Giants: Round 2$/i, 'La Guerre des Géants, manche 2'],
  [/^Extra Booster One Piece Heroines Edition$/i, 'Extra Booster One Piece Héroïnes'], [/^Extra Booster Anime 25th Collection$/i, 'Extra Booster 25 ans de l’anime'], [/^Curator's Collection: Heroines Edition$/i, 'Collection du conservateur : Héroïnes'], [/^Legacy Collection$/i, 'Collection Héritage'],
  [/^Starter Deck:? (\d+):? (.+)$/i, 'Deck de démarrage $1 : $2'], [/^Starter Deck:? /i, 'Deck de démarrage '], [/^Structure Deck:? /i, 'Deck de structure '],
  [/\s*[-:] Weekly Play Promos$/i, ' : promos de la semaine'], [/^Promo Set (\d+)$/i, 'Promos, série $1'], [/^Challenge Promo$/i, 'Promos des tournois'], [/^Sector and Regional Promos: Season /i, 'Promos régionales, saison '],
  [/^Event Exclusive Promos$/i, 'Promos des événements'], [/^Judge Promos$/i, 'Promos des arbitres'], [/^Organized Play Promos$/i, 'Promos des tournois'], [/^Prerelease Promos$/i, 'Promos d’avant-première'], [/^Deck Exclusive Cards$/i, 'Cartes exclusives des decks'],
  [/^Riftbound Judge Promotional Cards$/i, 'Promos des arbitres'], [/^Riftbound Organized Play Promotional Cards$/i, 'Promos des tournois'], [/ promotional cards?$/i, ' (cartes promo)'],
  [/^Historic Pack 1 Blitz Deck: /i, 'Deck Blitz History Pack 1 : '], [/^Promo Pack: /i, 'Boosters promo '], [/^Art Series: /i, 'Cartes illustration '], [/^Commander: /i, 'Commander '],
  [/ Release Event Cards$/i, ' (cartes d’avant-première)'], [/ Pre-?Release Cards$/i, ' (cartes d’avant-première)'], [/ \((1st|First) Edition\)$/i, ' (1re édition)'], [/ \(2nd Edition\)$/i, ' (2e édition)'],
  [/^(\d{4}) Gift Box$/i, 'Coffret cadeau $1'], [/^(\d{4}) Convention Exclusive$/i, 'Exclusivités des salons $1'], [/^Custom Starter Set:? /i, 'Deck de démarrage personnalisé : '], [/^Starter Set: /i, 'Deck de démarrage : '], [/^Starter Set /i, 'Deck de démarrage '],
  [/^Boss Deck: /i, 'Deck Boss : '], [/^World Champion Decks /i, 'Decks des champions du monde '], [/^(FF|Flesh and Blood): Promo Cards$/i, 'Cartes promo'], [/ Promo Cards$/i, ' (cartes promo)'], [/^Demo Deck: /i, 'Deck de démonstration : '],
  [/\bPromotion Cards$/i, 'Cartes promo'], [/\bPromos$/i, 'Promos'], [/ \(All Foil Edition\)$/i, ' (tout en brillant)'],
]
/** « Rise of Destiny: Special Edition » : le nom français de l'extension, puis l'édition. */
const EDITION: Record<string, string> = { special: 'édition spéciale', deluxe: 'édition Deluxe', super: 'super édition' }
export const setToFr = (name: string, sets: Map<string, string>): string => {
  const own = sets.get('nom|' + clean(name)), ed = own || sets.has(clean(name)) ? null : name.match(/^(.+?)(?:: (Special|Deluxe|Super) Edition| \(25th Anniversary Edition\))$/)
  if (own) return own
  if (ed) return `${setToFr(ed[1], sets)} (${ed[2] ? EDITION[ed[2].toLowerCase()] : 'édition 25e anniversaire'})`
  return (sets.has(clean(name)) ? (/^Commander: /.test(name) ? 'Commander ' : '') + sets.get(clean(name))! : undefined) ?? SET_WORDS.reduce((s, [re, to]) => s.replace(re, to), bareSet(name))
}

/** Les variantes écrites en anglais derrière le nom d'une carte (« (Alternate Art) »). */
const VARIANTS: [RegExp, string][] = [
  [/Pok[eé] Ball Pattern/i, 'Reverse Pokéball'], [/Master Ball Pattern/i, 'Reverse Masterball'],
  [/alternate art/gi, 'illustration alternative'], [/full art/gi, 'pleine illustration'], [/extended art/gi, 'illustration étendue'], [/borderless/gi, 'sans bordure'], [/reverse holo(foil)?/gi, 'reverse'],
  [/\bgold\b/gi, 'dorée'], [/\bsilver\b/gi, 'argentée'], [/\bfoil\b/gi, 'brillante'], [/\bparallel\b/gi, 'parallèle'], [/\bpromo\b/gi, 'promo'], [/box topper/gi, 'dessus de boîte'], [/signature/gi, 'signée'], [/overnumbered/gi, 'surnumérotée'],
  [/^\(Red\)$/i, '(rouge)'], [/^\(Yellow\)$/i, '(jaune)'], [/^\(Blue\)$/i, '(bleu)'], [/hyperspace/gi, 'hyperespace'], [/showcase/gi, 'vitrine'],
]
export const variantFr = (n: string) => n.replace(/[([][^)\]]*[)\]]/g, p => VARIANTS.reduce((s, [re, to]) => s.replace(re, to), p))

/** Yu-Gi-Oh! : le code imprimé change avec la langue (« MP25-EN444 » → « MP25-FR444 »). */
export const numberIn = (c: Card, lang?: string) => {
  const code = ({ fr: 'FR', de: 'DE', it: 'IT', es: 'SP', pt: 'PT' } as Record<string, string>)[lang ?? '']
  return c.game === 'yugioh' && code ? c.number.replace(/-EN(?=\d)/, `-${code}`) : c.number
}

// ---------- Produits scellés ----------

/** Type de produit : anglais, français, et le mot court à chercher dans une boutique. Le plus précis d'abord. */
const TYPES: [RegExp, string, string][] = [
  [/pok[eé]mon center elite trainer box/i, 'Coffret Dresseur d’élite Pokémon Center', 'coffret dresseur d\'elite pokemon center'],
  [/elite trainer box/i, 'Coffret Dresseur d’élite', 'coffret dresseur d\'elite'],
  [/ultra[- ]premium collection/i, 'Coffret Collection ultra-premium', 'ultra premium'],
  [/super[- ]premium collection/i, 'Coffret Collection super-premium', 'super premium'],
  [/half booster box/i, 'Demi-display de boosters', 'demi display'],
  [/(collector booster) (box|display)/i, 'Display de boosters collector', 'display collector'],
  [/(play booster) (box|display)/i, 'Display de boosters de jeu', 'display'],
  [/(set booster) (box|display)/i, 'Display de boosters d’extension', 'display extension'],
  [/(draft booster) (box|display)/i, 'Display de boosters de draft', 'display draft'],
  [/booster (box|display)/i, 'Display de boosters', 'display'],
  [/booster bundle/i, 'Bundle de boosters', 'bundle'],
  [/sleeved booster( pack)?/i, 'Booster sous étui carton', 'booster'],
  [/premium checklane blisters?/i, 'Blister premium', 'blister'],
  [/checklane blisters?/i, 'Blister', 'blister'],
  [/single pack blisters?|1[- ]pack blisters?/i, 'Blister 1 booster', 'blister'],
  [/extra booster:(?=.*\bbox\b)/i, 'Display Extra Booster', 'display extra booster'],
  [/extra booster:/i, 'Booster Extra Booster', 'booster extra booster'],
  [/(\d+)[- ]pack blisters?/i, 'Blister $1 boosters', 'tripack'],
  [/blisters?( pack)?/i, 'Blister', 'blister'],
  [/collector booster( pack)?/i, 'Booster collector', 'booster collector'],
  [/(sleeved )?play booster$/i, 'Booster de jeu', 'booster'],
  [/(omega|play|set|draft)? ?booster pack/i, 'Booster', 'booster'],
  [/build (&|and) battle (stadium|box)/i, 'Kit d’avant-première', 'kit avant premiere'],
  [/prerelease (pack|box|kit)/i, 'Kit d’avant-première', 'avant premiere'],
  [/illumineer's trove( pack)?/i, 'Trésor des Illumineurs', 'tresor des illumineurs'],
  [/commander deck/i, 'Deck Commander', 'commander'],
  [/(2[- ]player|two[- ]player) starter (set|deck)/i, 'Coffret de démarrage 2 joueurs', 'demarrage 2 joueurs'],
  [/collection starter set/i, 'Coffret de démarrage Collection', 'demarrage'],
  [/set sail deck set|\bdeck set\b/i, 'Coffret de decks', 'coffret deck'],
  [/starter (deck|set|kit)s?/i, 'Deck de démarrage', 'deck'],
  [/structure deck/i, 'Deck de structure', 'deck de structure'],
  [/(theme|battle|league battle|challenger|planeswalker|preconstructed) deck/i, 'Deck', 'deck'],
  [/double pack set/i, 'Double pack', 'double pack'],
  [/poster collection/i, 'Coffret Poster', 'coffret poster'],
  [/tech sticker collection/i, 'Coffret Autocollant', 'coffret'],
  [/(special|premium|figure|pin|binder|box) collection|premium figure collection/i, 'Coffret Collection', 'coffret'],
  [/knock out collection/i, 'Pack Knock Out', 'knock out'],
  [/mini tin/i, 'Mini Tin', 'mini tin'],
  [/stacking tin/i, 'Boîte métal empilable', 'tin'],
  [/\btin\b/i, 'Pokébox', 'pokebox'],
  [/gift (box|set|bundle)/i, 'Coffret cadeau', 'coffret cadeau'],
  [/scene box/i, 'Coffret Scène', 'scene box'],
  [/draft night/i, 'Coffret Draft Night', 'draft night'],
  [/promo pack/i, 'Booster promo', 'booster promo'],
  [/tuck box/i, 'Petite boîte', 'boite'],
  [/\bbundle\b/i, 'Bundle', 'bundle'],
  [/\bcollection( box)?\b/i, 'Coffret', 'coffret'],
  [/\b(gift )?box\b/i, 'Coffret', 'coffret'],
  [/\bdecks?\b/i, 'Deck', 'deck'],
  [/\bdisplay\b/i, 'Display de boosters', 'display'],
  [/\bpack\b/i, 'Booster', 'booster'],
]

/** Pas un article français : édition dans une autre langue, ou vendu seulement dans une chaîne de magasins américaine. */
export const usOnly = (name: string) => /\((japanese|korean|chinese|german|italian|spanish|portuguese)[^)]*\)/i.test(name) || /\b(costco|walmart|target|gamestop|sam's club|best buy|barnes (and|&) noble|five below|dollar general|walgreens)\b/i.test(name)

/** Le nom français d'un produit scellé, et les mots à taper dans une boutique française. */
export function sealedToFr(name: string, setName: string, sets: Map<string, string>, game: GameId): { name: string; q: string } {
  let rest = name.replace(/^disney lorcana:\s*/i, '').replace(/[“”]/g, '"')
  if (game === 'pokemon') rest = pokeBefore(rest)
  const bare = bareSet(setName).replace(/^(Commander|Structure Deck|Extra Booster): /, '').replace(/\s*\([^)]*\)$/, '')
  const fr = sets.get(clean(setName))
  let hit = false
  if (bare.length > 2) rest = rest.replace(new RegExp(esc(bare), 'i'), () => { hit = true; return '\u0001' })
  // Le type est cherché hors du nom de l'extension (« Deck », « Box » peuvent en faire partie)
  const other = game === 'pokemon' ? '' : otherFr(name, setName, sets, game, monsToFr, charToFr)
  const t = (game === 'pokemon' ? [...POKE_TYPES, ...TYPES] : TYPES).find(([re]) => re.test(rest))
  if (!t) return { name: other || pokeTidy(pokeAfter(monsToFr(rest)).replace('\u0001', fr ?? bare)), q: rest.replace('\u0001', fr ?? bare) }
  const lead = t[1].replace('$1', rest.match(t[0])?.[1] ?? '')
  const tin = lead === 'Pokébox' && game !== 'pokemon' ? 'Boîte métal' : lead
  rest = rest.replace(t[0], ' ')
  const notes: string[] = []
  const take = (re: RegExp, note: string) => { const m = rest.match(re); if (m) { rest = rest.replace(re, ' '); if (note) notes.push(note.replace('$1', m[1] ?? '')) } }
  take(/\bart bundle\b/i, 'une de chaque illustration')
  take(/\[set of (\d+)\]|\(set of (\d+)\)/i, 'lot de $1')
  take(/\b(master )?case\b(?! file)/i, 'carton entier')
  take(/\bdisplay\b/i, 'présentoir entier')
  take(/[[(]\s*1st edition\s*[\])]/i, '1re édition')
  take(/[[(]\s*unlimited( edition)?\s*[\])]/i, 'édition illimitée')
  take(/\((pok[eé]mon center )?exclusive\)/i, '')
  take(/\(international version\)/i, 'version internationale')
  take(/[[(](retail|target|walmart|gamestop|costco|sam's club|best buy|amazon)[^\])]*exclusive[\])]/i, '')
  take(/\(premium edition\)/i, 'édition premium')
  take(/\(collector's edition\)/i, 'édition collector')
  take(/\(all foil edition\)/i, 'tout en brillant')
  take(/\bsleeved\b/i, 'sous étui')
  // Ce que le type a déjà dit (« Structure Deck … Deck », « Extra Booster: … Box »)
  if (/^Deck/.test(lead)) rest = rest.replace(/\bdecks?\b/gi, ' ')
  if (/Extra Booster/.test(lead)) { rest = rest.replace(/\b(box|booster pack|booster box|sleeved booster pack|pack)\b/gi, ' ') }
  rest = rest.replace(/ Line\]/g, ']').replace(/[[(]([^\])]+)[\])]/g, '($1)')
  if (game === 'pokemon') rest = pokeAfter(monsToFr(rest))
  if (game === 'lorcana') rest = rest.replace(/ - (.+?)( Edition)?$/i, (_, n: string) => ` - ${charToFr(n)}`)
  if (game === 'onepiece') rest = rest.replace(/\b(RED|GREEN|BLUE|PURPLE|BLACK|YELLOW)\b/g, c => ({ RED: 'rouge', GREEN: 'vert', BLUE: 'bleu', PURPLE: 'violet', BLACK: 'noir', YELLOW: 'jaune' } as Record<string, string>)[c])
  rest = rest.replace(/- (\d+)(st|nd|rd|th) Anniversary Tournament/i, '(tournoi du $1e anniversaire)').replace(/- Foil$/i, '(brillant)').replace(/^\s*(\d+): /, '$1 : ')
  // « 30th Celebration ex Tin » : le « ex » va avec le type, pas avec l'extension
  let type = tin
  rest = rest.replace(/\u0001[\s-]+ex\b/, () => { type += ' ex'; return '\u0001' })
  rest = rest.replace(/\(retail version\)/i, ' ').replace(/\(Day & Night\)/i, '(Jour et Nuit)').replace(/\(Day\)/i, '(Jour)').replace(/\(Night\)/i, '(Nuit)').replace(/\b[Ss]et\b(?=\s*(\(|$))/, ' ')
  rest = rest.replace(/\bEdition\b/g, 'édition').replace(/\s+/g, ' ').replace(/\s*[-–:]\s*(?=$|\()/g, ' ').replace(/^[\s\-–:]+|[\s\-–:]+$/g, '').replace(/\u0001\s*[-–:]\s*/, '\u0001, ').trim()
  const set = fr ?? bare
  const full = [type, rest].filter(Boolean).join(' ').replace('\u0001', set)
  // En boutique : le type, l'extension et ce qui distingue le produit, sans les parenthèses
  const words = `${t[2]} ${rest.replace(/[(),]/g, ' ').replace('\u0001', set)}`.replace(/\s+/g, ' ').trim()
  const named = full + (notes.length ? ` (${notes.join(', ')})` : '')
  return { name: other || pokeTidy(named), q: hit || rest ? words : `${t[2]} ${set}` }
}

/** Un objet scellé rangé avec son nom américain : « Surging Sparks Elite Trainer Box » → « Coffret Dresseur d’élite Étincelles Déferlantes ». Rien si le nom est déjà bon. */
export function storedSealedFr(name: string, setName: string | undefined, sets: Map<string, string>, game: GameId): { name: string; setName: string } | null {
  if (!setName) return null
  const en = sets.has(clean(setName)) ? setName : [...sets].find(([, f]) => f === setName)?.[0] ?? setName
  const set = setToFr(setName, sets)
  const english = /\b(booster (box|pack|bundle)|trainer box|premium collection|build (&|and) battle|(starter|structure) deck|gift set|illumineer's trove)\b/i.test(name) || (clean(en) !== low(set) && low(name).includes(clean(en)))
  const out = english ? sealedToFr(name, en, sets, game).name : name
  return out !== name || set !== setName ? { name: out, setName: set } : null
}

// ---------- Raretés ----------

const RARITY: Record<string, string> = {
  common: 'Commune', uncommon: 'Peu commune', rare: 'Rare', mythic: 'Rare mythique', special: 'Spéciale', bonus: 'Bonus', super_rare: 'Super rare', 'super rare': 'Super rare',
  legendary: 'Légendaire', enchanted: 'Enchantée', epic: 'Épique', iconic: 'Iconique', promo: 'Promo', 'secret rare': 'Secrète rare', 'ultra rare': 'Ultra rare', 'short print': 'Tirage court',
  'quarter century secret rare': 'Secrète rare du quart de siècle', 'starlight rare': 'Rare Starlight', 'collector\'s rare': 'Rare collector', 'ultimate rare': 'Rare ultime', 'ghost rare': 'Rare fantôme',
  'prismatic secret rare': 'Secrète rare prismatique', 'platinum secret rare': 'Secrète rare platine', 'gold rare': 'Rare or', leader: 'Leader', showcase: 'Vitrine',
  // Pokémon : TCGdex laisse des noms anglais dans ses fiches françaises
  'pikachu rare': 'Rare Pikachu', 'rgb rare': 'Rare RVB', 'futuristic rare': 'Rare futuriste', 'mega attack rare': 'Rare Méga-Attaque', 'méga hyper rare': 'Méga hyper rare', 'shiny rare': 'Rare chromatique',
  'shiny rare v': 'Rare chromatique V', 'shiny rare vmax': 'Rare chromatique VMAX', 'holo rare': 'Rare holo', 'rare holo': 'Rare holo', 'holo rare v': 'Rare V', 'holo rare vmax': 'Rare VMAX', 'holo rare vstar': 'Rare VSTAR',
  'radieux rare': 'Rare radieuse', 'high-tech rare': 'Rare HIGH-TECH', 'illustration spéciale rare': 'Illustration spéciale rare', 'peu commune': 'Peu commune', 'sans rareté': 'Sans rareté', 'rare noir blanc': 'Rare Noir et Blanc', overnumbered: 'Surnumérotée',
}
export const rarityLabel = (r: string) => (isFr() ? RARITY[low(r)] ?? r : r)

// ---------- Cartes ----------

const SCRY = 'https://api.scryfall.com'
type SC = { id: string; name: string; printed_name?: string; collector_number: string; set: string; set_name: string; image_status?: string; image_uris?: { normal: string }; card_faces?: { name: string; printed_name?: string; image_uris?: { normal: string } }[] }
/** Sans vraie photo française, Scryfall donne l'image anglaise barrée d'un « Localized Image Not Available » : jamais montrée, la photo anglaise propre la remplace. */
export const scPic = (c: Pick<SC, 'image_status' | 'image_uris' | 'card_faces'>) => /^(placeholder|missing)$/.test(c.image_status ?? '') ? '' : c.image_uris?.normal ?? c.card_faces?.[0]?.image_uris?.normal ?? ''
const scName = (c: SC) => c.printed_name ?? (c.card_faces?.some(f => f.printed_name) ? c.card_faces.map(f => f.printed_name ?? f.name).join(' // ') : c.name)
const at = (set: string, n: string) => `${set.toLowerCase()}|${n}`

/** Magic en français : les impressions françaises, avec l'identité (et donc le prix) de la carte anglaise. */
export async function magicFrSearch(q: string): Promise<Card[]> {
  const d = await cachedJson<{ data: SC[] }>(`${SCRY}/cards/search?q=${encodeURIComponent(`${q} lang:fr`)}&unique=prints&order=released&dir=desc`, 6)
  const fr = d.data.slice(0, 40)
  const r = await politeFetch(`${SCRY}/cards/collection`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ identifiers: fr.map(c => ({ set: c.set, collector_number: c.collector_number })) }) })
  if (!r.ok) throw new Error('HTTP ' + r.status)
  const en = new Map(((await r.json()) as { data: SC[] }).data.map(c => [at(c.set, c.collector_number), c]))
  return fr.flatMap(f => {
    const e = en.get(at(f.set, f.collector_number))
    return e ? [{ key: `magic:${e.id}`, game: 'magic', id: e.id, setId: e.set, setName: e.set_name, number: e.collector_number, name: scName(f), en: e.name, image: scPic(f) || scPic(e) }] : []
  })
}

/** Les noms anglais à demander à Lorcast pour une recherche tapée en français (« Reine des Neiges » → « Elsa »). */
export async function lorcanaEnNames(q: string): Promise<string[]> {
  const norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  const words = norm(q).split(/\s+/).filter(Boolean)
  const names = new Set<string>()
  for (const [fr, , en] of Object.values((await lorcana()).cards)) if (en && words.every(w => norm(fr).includes(w))) names.add(en.split(' - ')[0])
  return [...names].slice(0, 4)
}

const tcgBase = (n: string) => n.replace(/(\s*[([][^)\]]*[)\]])+\s*$/, '').trim()
const tcgTail = (n: string) => n.slice(tcgBase(n).length)

const inMore = (g: GameId) => g === 'swu' || g === 'fftcg' || g === 'fab'
/** Les jeux dont on connaît des versions françaises à poser sur les cartes trouvées en anglais. */
export const hasFr = (g: GameId) => g === 'magic' || g === 'lorcana' || g === 'onepiece' || g === 'yugioh' || g === 'riftbound' || inMore(g)
/** Une carte rangée avec un nom américain : ces jeux-là, et les promos Pokémon venues de TCGplayer. */
export const canFr = (c: Card) => hasFr(c.game) || isTcgPoke(c)
/** One Piece : le nom français officiel d'après le code imprimé (« OP18-001 »). La variante entre parenthèses est gardée. */
export function onePieceFr(c: Card, names: Record<string, string>, pics: Record<string, string> = {}): Card {
  // La photo de la carte française (site officiel), quand cette version précise a été reconnue
  if (pics[c.id]) c = { ...c, image: `/fr/op/${pics[c.id]}.webp` }
  const set = c.setName && opSetFr(c.setName)
  if (set) c = { ...c, setName: set }
  if (/^DON!! Card\b/.test(c.name)) return { ...c, en: c.en ?? c.name, name: variantFr(c.name.replace(/^DON!! Card/, 'Carte DON!!')).replace('Double Pack Set', 'Double pack') }
  const code = `${c.id} ${c.setId}-${c.number} ${c.number}`.match(/\b(?:[A-Z]{2,3}\d{2}|P)-\d{3}/g)?.find(k => names[k])
  if (!code) return c
  const tail = tcgTail(c.name).replace(/\s*\(\d+\)/g, '')
  const name = names[code] + variantFr(tail)
  return name === c.name ? c : { ...c, en: c.en ?? c.name, name }
}

/** Nom et image en français pour des cartes Magic, Lorcana ou Yu-Gi-Oh! trouvées en anglais. Une carte sans version française reste telle quelle. */
/** « Zed, Master of Shadows (Signature) » → « Zed, Master of Shadows (signée) ». */
const variantOnly = (c: Card): Card => { const name = variantFr(c.name); return name === c.name ? c : { ...c, en: c.en ?? c.name, name } }
export async function cardsToFr(cards: Card[]): Promise<Card[]> {
  const game = cards[0]?.game
  if (game === 'pokemon') {
    if (!cards.some(isTcgPoke)) return cards
    await loadMons()
    const giants = cards.some(isJumbo) ? new Map((await jumboCards(cards.filter(isJumbo), getPokeLang())).map(c => [c.key, c])) : null
    return cards.map(c => {
      if (!isTcgPoke(c)) return c
      if (giants?.has(c.key)) return giants.get(c.key)!
      const fr = TCG_FR[/^\d+$/.test(c.setId) ? 'tcg-' + c.setId : c.setId], n = parseInt(c.number, 10)
      const image = fr && n && n <= fr[1] ? mainPic(`${fr[0]}-${String(n).padStart(3, '0')}`, 'fr') : undefined
      return { ...c, en: c.en ?? c.name, name: pokeTcgFr(c.en ?? c.name), ...(image ? { image } : {}) }
    })
  }
  if (game === 'onepiece') {
    const [names, pics] = await Promise.all([file<Record<string, string>>('/data/onepiece-fr.json'), file<Record<string, string>>('/data/onepiece-photos.json').catch(() => ({}))])
    return cards.map(c => onePieceFr(c, names, pics))
  }
  if (game === 'swu' || game === 'fftcg' || game === 'fab') {
    const f = await more(), sets = game === 'swu' ? await frSets('swu') : null
    return cards.map(c => {
      const en = c.en ?? c.name, base = tcgBase(en), key = low(game === 'fab' ? en : base)
      const pic = game === 'fab' && /^1H/.test(c.number) ? f.fab.cards[key] ?? f.fab.cards[low(base)] : undefined
      const name = game === 'fftcg' ? f.fftcg.cards[c.number.match(/^(?:\d+|B|C|Re|PR)-\d+/)?.[0] ?? ''] : game === 'swu' ? f.swu.cards[key] : pic?.[0]
      const setName = sets && c.setName ? setToFr(c.setName, sets) : c.setName
      if (!name) return variantOnly(setName === c.setName ? c : { ...c, setName })
      return { ...c, en, setName, name: name.replace(' - ', ' – ') + variantFr(tcgTail(en)), ...(pic ? { image: `/fr/fab/${pic[1]}.webp` } : {}) }
    })
  }
  if (game === 'lorcana') {
    const f = await lorcana()
    const byEn = new Map(Object.values(f.cards).map(c => [low(c[2]), c]))
    return cards.map(c => {
      const direct = f.cards[`${c.setId}-${c.number}`]
      const en = low(tcgBase(c.name).replace(' – ', ' - '))
      const hit = direct ?? byEn.get(en)
      const set = c.setName ? f.sets[c.setName] ?? [...Object.entries(f.sets)].find(([k]) => clean(k) === clean(c.setName!))?.[1] : undefined
      if (!hit) return set ? { ...c, setName: set } : c
      return { ...c, en: c.en ?? c.name, name: hit[0].replace(' - ', ' – '), ...(set ? { setName: set } : {}), ...(direct?.[1] ? { image: `https://api.lorcana.ravensburger.com/images/fr/${direct[1]}` } : {}) }
    })
  }
  if (game === 'magic') {
    // Cartes TCGplayer (identifiant en chiffres) : le code de l'extension est dans la liste des extensions
    const codes = cards.some(c => /^\d+$/.test(c.id)) ? new Map((await tcgSets(1)).map(s => [s.id, s.code ?? ''])) : null
    const where = cards.map(c => { const set = /^\d+$/.test(c.id) ? codes?.get(c.setId) ?? '' : c.setId; const n = c.number.split('/')[0].replace(/^0+(?=\d)/, ''); return set && n ? { set, n } : null })
    const list = where.filter(w => !!w).slice(0, 12)
    if (!list.length) return cards
    const d = await cachedJson<{ data: SC[] }>(`${SCRY}/cards/search?q=${encodeURIComponent(`lang:fr (${list.map(w => `(e:${w.set} cn:"${w.n}")`).join(' or ')})`)}&unique=prints`, 24).catch(() => ({ data: [] as SC[] }))
    const by = new Map(d.data.map(c => [at(c.set, c.collector_number), c]))
    return cards.map((c, i) => { const w = where[i], f = w && by.get(at(w.set, w.n)); return f ? { ...c, en: c.en ?? c.name, name: scName(f) + (/^\d+$/.test(c.id) ? tcgTail(c.name) : ''), image: scPic(f) || c.image } : c })
  }
  if (game === 'yugioh') {
    // Les cartes récentes que YGOPRODeck n'a pas encore en français (scripts/autres-fr.py)
    const mine = await file<Record<string, string>>('/data/yugioh-fr.json').catch(() => ({} as Record<string, string>))
    cards = cards.map(c => { const n = mine[low(tcgBase(c.name))]; return n ? { ...c, en: c.en ?? c.name, name: n + variantFr(tcgTail(c.name)) } : c })
    const left = cards.filter(c => !c.en && /^\d+$/.test(c.id) && c.image.includes('tcgplayer'))
    if (!left.length) return cards
    type Y = { data: { id: number; name: string }[] }
    const API = 'https://db.ygoprodeck.com/api/v7/cardinfo.php'
    const en = await cachedJson<Y>(`${API}?name=${encodeURIComponent([...new Set(left.map(c => tcgBase(c.name)))].join('|'))}`, 24).catch(() => ({ data: [] } as Y))
    if (!en.data.length) return cards
    const fr = await cachedJson<Y>(`${API}?id=${en.data.map(x => x.id).join(',')}&language=fr`, 24).catch(() => ({ data: [] } as Y))
    const frBy = new Map(fr.data.map(x => [x.id, x.name])), by = new Map(en.data.map(x => [low(x.name), frBy.get(x.id)]))
    return cards.map(c => { const n = c.en ? undefined : by.get(low(tcgBase(c.name))); return n ? { ...c, en: c.name, name: n + variantFr(tcgTail(c.name)) } : c })
  }
  // Riftbound : les noms des cartes imprimées en français, par le nom anglais (toutes les versions d'une carte ont le même)
  if (game === 'riftbound') {
    const [names, sets] = await Promise.all([file<Record<string, string>>('/data/riftbound-fr.json'), frSets('riftbound')])
    return cards.map(c => {
      const en = c.en ?? c.name, setName = c.setName ? setToFr(c.setName, sets) : c.setName, base = tcgBase(en)
      // Un jeton a deux faces : « Bird // Gold » → « Oiseau // PO »
      const hit = names[low(base)] ?? (base.includes(' // ') ? base.split(' // ').map(x => names[low(tcgBase(x))] ?? x).join(' // ') : undefined)
      if (!hit) return variantOnly(setName === c.setName ? c : { ...c, setName })
      const name = hit + variantFr(tcgTail(en))
      return { ...c, setName, name, ...(name === en ? {} : { en }) }
    })
  }
  return cards
}

/** Des cartes de plusieurs jeux à la fois (celles d'un ami, d'un groupe) avec leur nom français. Les appels se font par douze, et une source en panne laisse le nom d'origine. */
export async function mixToFr(cards: Card[]): Promise<Map<string, Card>> {
  const out = new Map<string, Card>()
  if (!isFr()) return out
  const by = new Map<GameId, Card[]>()
  for (const c of cards) if (!c.en && canFr(c)) by.set(c.game, [...(by.get(c.game) ?? []), c])
  await Promise.all([...by].map(async ([g, l]) => {
    // Magic et Yu-Gi-Oh! demandent à un site : au plus 60 cartes, les plus chères arrivent en premier
    const size = g === 'magic' || g === 'yugioh' ? 12 : 400, max = size === 12 ? 60 : l.length
    for (let i = 0; i < max && i < l.length; i += size) for (const c of await cardsToFr(l.slice(i, i + size)).catch(() => [])) out.set(c.key, c)
  }))
  return out
}

/** Toutes les cartes d'une extension en français (nom et photo) quand elles existent. Les identifiants et les prix ne changent pas. */
export async function setCardsToFr(game: GameId, setId: string, cards: Card[]): Promise<Card[]> {
  if (!cards.length) return cards
  if (game !== 'magic') return hasFr(game) ? cardsToFr(cards) : cards
  type P = { data: SC[]; has_more: boolean; next_page?: string }
  const by = new Map<string, SC>()
  let url: string | undefined = `${SCRY}/cards/search?q=${encodeURIComponent(`e:${setId} lang:fr`)}&unique=prints&order=set`
  while (url) {
    const p: P = await cachedJson<P>(url, 72)
    for (const c of p.data) by.set(c.collector_number, c)
    url = p.has_more ? p.next_page : undefined
  }
  // Une version spéciale sans impression française garde sa photo, mais prend le nom français de la même carte
  const names = new Map([...by.values()].map(f => [f.name, scName(f)]))
  return cards.map(c => {
    const f = by.get(c.number)
    if (f) return { ...c, en: c.en ?? c.name, name: scName(f), image: scPic(f) || c.image }
    const n = names.get(c.name)
    return n ? { ...c, en: c.en ?? c.name, name: n, extra: { ...c.extra, notFr: '1' } } : { ...c, extra: { ...c.extra, notFr: '1' } }
  })
}
/** Les cartes d'une extension Magic sorties en français. Trop peu connues (moins de la moitié) : la liste française est incomplète, on montre tout. */
export function onlyFr(cards: Card[], has: (c: Card) => boolean): Card[] {
  const fr = cards.filter(c => !c.extra?.notFr).length
  return fr * 2 < cards.length ? cards : cards.filter(c => !c.extra?.notFr || has(c))
}
