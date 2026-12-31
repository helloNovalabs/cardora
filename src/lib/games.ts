import { getPokeLang } from './pokeLang'
import { hasLeft, LEFT, seriesSealed } from './coffrets'
import { passcodeOf, tpFor, ygoId, ygoKey, ygoMissing, ygoPrintPrice, ygoStamp } from './ygo'
import { versionsOf, type TcgdexVariants } from './versions'
import { apartPrices } from './apart'
import { zhInfos } from './mirror'
import { allStamped, byVersion, masterVersions, tpVersion, type MasterInfo } from './master'
import { foilOf } from './reverse'
import { cachedJson, pool } from './cache'
import type { Card, GameId, Price, SetInfo } from './types'
import { cheapestTwin, lastSales, plain, tcgImage, tcgPrices, tcgSet, tcgSetByName, tcgSets, type TcgSealed } from './tcg'
import { sportSet, sportSets, SPORT_SETS } from './sport'
import { sportPrice } from './sportPrice'
import { fillPics } from './twins'
import { fillSecours, secoursPrice } from './secours'
import { sortByShelf } from './shelves'
import { getAppLang, t } from './i18n'
import { cardsToFr, gx, lorcanaEnNames, magicFrSearch } from './frNames'
import { pokeBadge, pokeLogo } from './pokeLogos'
import { FR_OWN, FR_SET, frPhoto } from './frPhotos'
import { BW11_NAMES, bw11Fr, enScan, frPage, inFrCatalogue } from './frOnly'
import { withExtLogo } from './extLogos'
import { USD_TO_EUR } from './store'
import { dayOf, euPrice, euRows, magicFix, pokeFigs, pokeFix } from './euPrices'
import { jumboCards, jumboEnPic, JUMBO_SET } from './jumbos'
import { SOLD, SOLD_AT, SOLD_LATE, US_EN_ONLY, noSale, pokePrice, saneMarket, usMain } from './priceAvg'
import { SUBS, TCG_PHOTOS, gapPic, isSubSeries, mainPic, matchTcg, officialPic, parentSet, rarityOf, subOf } from './subSeries'
import { sortJp, sortZh } from './pokeRegions'

export interface GameMeta {
  id: GameId
  name: string
  hint: string
  ready: boolean
  currency?: 'EUR' | 'USD'
  color: string
  art?: string
  artPos?: string
  /** Rangement sur la page des jeux */
  shelf: 'big' | 'sport' | 'more'
  /** Numéro du jeu chez TCGplayer (prix et listes via TCGCSV) */
  tcg?: number
  /** Nom du jeu dans les adresses Cardmarket */
  cm?: string
}

const tp = (id: number) => tcgImage(id, '400w')
const T = (id: GameId, name: string, tcg: number, color: string, art: number, shelf: GameMeta['shelf'], cm?: string, hint = 'Prix TCGplayer en dollars'): GameMeta =>
  ({ id, name, hint, ready: true, currency: 'USD', color, art: tp(art), shelf, tcg, cm })

export const GAMES: GameMeta[] = [
  { id: 'pokemon', name: 'Pokémon', hint: 'En français, prix Cardmarket', ready: true, currency: 'EUR', color: '#FDE047', shelf: 'big', tcg: 3, cm: 'Pokemon',
    art: 'https://assets.tcgdex.net/fr/sv/sv03.5/199/high.webp' },
  { id: 'onepiece', name: 'One Piece', hint: 'Prix TCGplayer en dollars', ready: true, currency: 'USD', color: '#FB7185', shelf: 'big', tcg: 68, cm: 'OnePiece',
    art: tcgImage(732599, '400w') },
  { id: 'yugioh', name: 'Yu-Gi-Oh!', hint: 'En français, prix Cardmarket', ready: true, currency: 'EUR', color: '#60A5FA', shelf: 'big', tcg: 2, cm: 'YuGiOh',
    art: 'https://images.ygoprodeck.com/images/cards_cropped/89631139.jpg' },
  { id: 'magic', name: 'Magic', hint: 'Prix Cardmarket', ready: true, currency: 'EUR', color: '#F97316', shelf: 'big', tcg: 1, cm: 'Magic',
    art: 'https://cards.scryfall.io/art_crop/front/b/d/bd8fa327-dd41-4737-8f19-2cf5eb1f7cdd.jpg' },
  { id: 'lorcana', name: 'Lorcana', hint: 'Prix TCGplayer en dollars', ready: true, currency: 'USD', color: '#A78BFA', shelf: 'big', tcg: 71, cm: 'Lorcana',
    art: 'https://cards.lorcast.io/card/digital/normal/crd_a6a007b0f7ae4fa19480721bacd2b0b6.avif?1747508548' },
  T('riftbound', 'Riftbound', 89, '#2DD4BF', 732652, 'big', 'Riftbound'),
  T('pokemonjp', 'Pokémon JP', 85, '#FACC15', 716977, 'big', 'Pokemon'),
  { id: 'pokemonzh', name: 'Pokémon Chine', hint: 'Cartes en chinois', ready: true, color: '#FACC15', shelf: 'big' },
  T('dbfw', 'Dragon Ball Fusion World', 80, '#FB923C', 711459, 'big', 'DragonBallSuper'),
  T('swu', 'Star Wars Unlimited', 79, '#38BDF8', 625157, 'big', 'StarWarsUnlimited'),
  T('digimon', 'Digimon', 63, '#0EA5E9', 493718, 'big', 'Digimon'),
  T('gundam', 'Gundam', 86, '#94A3B8', 727919, 'big', 'Gundam'),
  T('fab', 'Flesh and Blood', 62, '#DC2626', 711020, 'big', 'FleshAndBlood'),
  T('unionarena', 'Union Arena', 81, '#E879F9', 727790, 'big', 'UnionArena'),
  T('naruto', 'Naruto Card Game', 93, '#F97316', 723456, 'big'),
  { id: 'foot', name: 'Foot', hint: 'Albums Panini, cartes Topps', ready: true, color: '#4ADE80', shelf: 'sport' },
  { id: 'f1', name: 'Formule 1', hint: 'Topps Chrome F1', ready: true, color: '#F87171', shelf: 'sport' },
  { id: 'basket', name: 'Basket', hint: 'NBA et EuroLeague', ready: true, color: '#FB923C', shelf: 'sport' },
  { id: 'rugby', name: 'Rugby', hint: 'Top 14', ready: true, color: '#84CC16', shelf: 'sport' },
  { id: 'velo', name: 'Cyclisme', hint: 'Tour de France', ready: true, color: '#FACC15', shelf: 'sport' },
  { id: 'tennis', name: 'Tennis', hint: 'Topps Chrome Tennis', ready: true, color: '#A3E635', shelf: 'sport' },
  { id: 'nfl', name: 'Football américain', hint: 'NFL', ready: true, color: '#818CF8', shelf: 'sport' },
  { id: 'hockey', name: 'Hockey', hint: 'NHL', ready: true, color: '#38BDF8', shelf: 'sport' },
  { id: 'moto', name: 'Moto', hint: 'MotoGP et NASCAR', ready: true, color: '#FB7185', shelf: 'sport' },
  { id: 'combat', name: 'Catch et combat', hint: 'WWE et UFC', ready: true, color: '#EF4444', shelf: 'sport' },
  { id: 'jo', name: 'Jeux olympiques', hint: 'Paris 2024, Milan-Cortina 2026', ready: true, color: '#60A5FA', shelf: 'sport' },
  { id: 'darts', name: 'Fléchettes', hint: 'Championnat du monde PDC', ready: true, color: '#34D399', shelf: 'sport' },
  { id: 'golf', name: 'Golf', hint: 'Upper Deck, LIV Golf', ready: true, color: '#4ADE80', shelf: 'sport' },
  { id: 'baseball', name: 'Baseball', hint: 'Cartes américaines MLB', ready: true, color: '#3B82F6', shelf: 'sport' },
  { id: 'voile', name: 'Voile', hint: 'Vendée Globe', ready: true, color: '#22D3EE', shelf: 'sport' },
  T('weiss', 'Weiss Schwarz', 20, '#F472B6', 728353, 'more', 'WeissSchwarz'),
  T('vanguard', 'Cardfight!! Vanguard', 16, '#34D399', 734428, 'more', 'CardfightVanguard'),
  T('dbs', 'Dragon Ball Super Masters', 27, '#F59E0B', 157817, 'more', 'DragonBallSuper'),
  T('fftcg', 'Final Fantasy', 24, '#818CF8', 233472, 'more', 'FinalFantasy'),
  T('sorcery', 'Sorcery', 77, '#D6D3D1', 666958, 'more'),
  T('grandarchive', 'Grand Archive', 74, '#A3E635', 713431, 'more'),
  T('shadowverse', 'Shadowverse Evolve', 73, '#C084FC', 733977, 'more'),
  T('hololive', 'hololive', 87, '#7DD3FC', 733046, 'more'),
  T('godzilla', 'Godzilla', 88, '#4ADE80', 704161, 'more'),
  T('palworld', 'Palworld', 91, '#5EEAD4', 725607, 'more'),
  T('cyberpunk', 'Cyberpunk', 92, '#FDE047', 715195, 'more'),
  T('cookierun', 'CookieRun Braverse', 90, '#FDBA74', 731185, 'more'),
  T('battlespirits', 'Battle Spirits Saga', 72, '#F87171', 593192, 'more'),
  T('wixoss', 'WIXOSS', 67, '#E2E8F0', 635663, 'more'),
  T('forceofwill', 'Force of Will', 17, '#FCD34D', 717953, 'more'),
  T('metazoo', 'MetaZoo', 66, '#86EFAC', 492065, 'more'),
  T('elestrals', 'Elestrals', 83, '#67E8F9', 583838, 'more'),
  T('universus', 'UniVersus', 25, '#FB923C', 711201, 'more'),
  T('swdestiny', 'Star Wars Destiny', 26, '#60A5FA', 194728, 'more'),
  T('dbz', 'Dragon Ball Z (Panini)', 23, '#FBBF24', 124379, 'more'),
  T('buddyfight', 'Future Card Buddyfight', 19, '#F87171', 222887, 'more'),
  T('transformers', 'Transformers', 57, '#A5B4FC', 210687, 'more'),
  T('alphaclash', 'Alpha Clash', 78, '#2DD4BF', 719500, 'more'),
  T('akora', 'Akora', 75, '#F9A8D4', 530626, 'more'),
  T('wow', 'World of Warcraft', 13, '#F59E0B', 27040, 'more'),
  T('warhammer', 'Warhammer Champions', 54, '#CA8A04', 181287, 'more'),
  T('bakugan', 'Bakugan', 58, '#A855F7', 219800, 'more'),
  T('munchkin', 'Munchkin', 53, '#FB923C', 165114, 'more'),
  T('metax', 'MetaX (DC Comics)', 30, '#22C55E', 154398, 'more'),
  T('chronoclash', 'Chrono Clash (Naruto, Godzilla)', 60, '#F97316', 193310, 'more'),
  T('gateruler', 'Gate Ruler', 65, '#EAB308', 252973, 'more'),
  T('argentsaga', 'Argent Saga', 61, '#E2E8F0', 201922, 'more'),
  T('kryptik', 'Kryptik', 76, '#64748B', 506629, 'more'),
  T('ikorr', 'Rush of Ikorr', 94, '#F87171', 731059, 'more'),
  T('dragoborne', 'Dragoborne', 28, '#FCD34D', 151560, 'more'),
  T('caster', 'The Caster Chronicles', 37, '#F472B6', 167083, 'more'),
  T('exodus', 'Exodus', 47, '#67E8F9', 171607, 'more'),
  T('zombie', 'Zombie World Order', 36, '#4ADE80', 139220, 'more'),
]

/** Les jeux dont les cartes existent en français (vérifié le 24/12/2026). Le sport n'a pas de langue. */
const IN_FR = new Set<GameId>(['pokemon', 'onepiece', 'yugioh', 'magic', 'lorcana', 'riftbound', 'swu', 'fftcg', 'fab'])
export const gameInFr = (g: GameMeta) => IN_FR.has(g.id) || g.shelf === 'sport'

/** Les jeux à montrer : Pokémon japonais et chinois ne sont pas des jeux à part, ce sont des catalogues de Pokémon. */
export const PICK_GAMES = GAMES.filter(g => g.id !== 'pokemonjp' && g.id !== 'pokemonzh')
/** Les jeux proposés dans la langue de l'appli. En français : seulement ceux qui existent en français. Une carte d'un autre jeu déjà rangée reste dans la collection. */
export const pickGames = () => (getAppLang() === 'fr' ? PICK_GAMES.filter(gameInFr) : PICK_GAMES)

export const gameMeta = (g: GameId) => GAMES.find(x => x.id === g)
export const gameName = (g: string) => GAMES.find(x => x.id === g)?.name ?? g
export const gameColor = (g: string) => GAMES.find(x => x.id === g)?.color ?? '#FFFFFF'

export const tcgdexAt = (l: string) => `https://api.tcgdex.net/v2/${l}`
/** Le catalogue chinois : chinois traditionnel (Taïwan, Hong Kong), le seul avec les photos des cartes */
const ZH = 'zh-tw'
const tcgdex = () => tcgdexAt(getPokeLang() === 'ja' ? 'fr' : getPokeLang())
/** Une fiche Pokémon dans la langue choisie ; si elle n'existe pas dans cette langue, en français puis en anglais. */
export async function pokeJson<T>(path: string, hours: number): Promise<T> {
  return (await pokeJsonLang<T>(path, hours)).data
}
/** Pareil, avec la langue où la fiche a été trouvée. */
export async function pokeJsonLang<T>(path: string, hours: number): Promise<{ data: T; lang: string }> {
  const first = getPokeLang() === 'ja' ? 'fr' : getPokeLang()
  let last: unknown
  // Puis l'anglais, avant le français : une collection italienne n'a pas à montrer des cartes françaises
  for (const l of [...new Set([first, 'en', 'fr'])]) {
    try { return { data: await cachedJson<T>(tcgdexAt(l) + path, hours), lang: l } } catch (e) { last = e }
  }
  throw last
}
const SCRY = 'https://api.scryfall.com'
const OP = 'https://optcgapi.com/api'
const YGO = 'https://db.ygoprodeck.com/api/v7'
const LOR = 'https://api.lorcast.com/v0'

// ----- Yu-Gi-Oh -----
type YCard = { id: number; name: string; card_sets?: { set_name: string; set_code: string; set_rarity: string; set_price?: string }[];
  card_prices: { cardmarket_price: string; tcgplayer_price: string }[]; card_images: { image_url: string; image_url_small: string }[] }

async function ygoSet(setName: string): Promise<YCard[]> {
  const url = (lang: string) => `${YGO}/cardinfo.php?cardset=${encodeURIComponent(setName)}${lang}`
  try { return (await cachedJson<{ data: YCard[] }>(url('&language=fr'), 24)).data }
  catch { return (await cachedJson<{ data: YCard[] }>(url(''), 24)).data }
}
/** Chaque impression de la carte (une par extension et par rareté) ; seulement celles de `setName` s'il est donné. */
const ygoPrints = (c: YCard, setName?: string): { card: Card; price: Price }[] => {
  const seen = new Set<string>()
  return (c.card_sets ?? []).filter(s => (!setName || s.set_name === setName) && !seen.has(s.set_name + '|' + s.set_rarity) && seen.add(s.set_name + '|' + s.set_rarity)).map(s => {
    const id = ygoId(c.id, s.set_rarity)
    return {
      card: { key: ygoKey(id, s.set_name), game: 'yugioh', id, setId: s.set_name, setName: s.set_name,
        number: s.set_code, name: c.name, rarity: s.set_rarity, image: c.card_images[0]?.image_url_small ?? '' },
      price: ygoPrintPrice(c, s.set_name, s.set_rarity),
    }
  })
}

/** Le prix d'une carte Magic : européen, sinon américain (beaucoup de brillantes et de gravées n'ont que lui). Même ordre dans api/alerts.ts. */
export const magicPrice = (p: Record<string, string | null>): Price => {
  const eur = num(p.eur) ?? num(p.eur_foil), same = num(p.eur) ? num(p.usd) : num(p.usd_foil) ?? num(p.usd_etched)
  // Vingt fois le prix américain de la même version : la source s'est trompée de fiche (Le Douzième Docteur : 216 € pour une carte à 2 $)
  // L'inverse aussi : vingt fois moins cher qu'aux États-Unis (Smaug n° 249 : 300 € pour une carte dorée vendue 24 500 $, première annonce à 23 999 $)
  if (eur != null && !(same && ((eur >= 20 && eur > same * 20) || (same >= 20 && same > eur * 20)))) return { value: eur, currency: 'EUR', source: 'Cardmarket (via Scryfall)', ...foilBy(num(p.eur_foil)), ...(same && Math.max(eur, same) >= 5 && Math.max(eur / same, same / eur) > 4 ? { unsure: true } : {}) }
  return { value: num(p.usd) ?? num(p.usd_foil) ?? num(p.usd_etched), currency: 'USD', source: 'TCGplayer (via Scryfall)', ...(num(p.usd) ? foilBy(num(p.usd_foil)) : {}) }
}
/** Le prix de la version brillante, à part */
const foilBy = (v: number | null) => (v == null ? {} : { by: { foil: v } })

// ----- Lorcana -----
type LCard = { id: string; name: string; version?: string; collector_number: string; rarity: string;
  set: { code: string; name: string }; image_uris?: { digital?: { normal: string; large: string } }; prices: { usd: string | null; usd_foil: string | null }; tcgplayer_id?: number }
const lorCard = (c: LCard): { card: Card; price: Price } => ({
  card: { key: `lorcana:${c.id}`, game: 'lorcana', id: c.id, setId: c.set.code, setName: c.set.name, number: c.collector_number,
    name: c.version ? `${c.name} – ${c.version}` : c.name, rarity: c.rarity, image: c.image_uris?.digital?.normal ?? '' },
  price: { value: num(c.prices.usd) ?? num(c.prices.usd_foil), currency: 'USD', source: 'TCGplayer (via Lorcast)', ...foilBy(num(c.prices.usd_foil)) },
})

const num = (v: unknown): number | null => {
  const n = typeof v === 'string' ? parseFloat(v) : typeof v === 'number' ? v : NaN
  return Number.isFinite(n) && n > 0 ? n : null
}

// ---------- Extensions ----------

export const isTcgOnly = (g: GameId) => !['pokemon', 'magic', 'yugioh', 'lorcana'].includes(g) && !!gameMeta(g)?.tcg
/** Anciennes extensions One Piece (optcgapi, codes « OP-01 ») : les cartes déjà enregistrées avec elles restent ouvrables. */
const oldOnePiece = (game: GameId, setId: string) => game === 'onepiece' && !/^\d+$/.test(setId)

/** Séries Pokémon (Écarlate et Violet, Épée et Bouclier…) pour ranger les extensions. */
async function pokemonSeries(): Promise<Map<string, { name: string; id: string }>> {
  type L = { id: string; name: string }[]
  const series = await cachedJson<L>(`${tcgdex()}/series`, 168)
  const map = new Map<string, { name: string; id: string }>()
  await pool(series.filter(x => x.id !== 'tcgp'), 6, async sr => {
    const d = await cachedJson<{ name: string; sets: { id: string }[] }>(`${tcgdex()}/series/${sr.id}`, 168)
    for (const st of d.sets) map.set(st.id, { name: d.name, id: sr.id })
  })
  return map
}

/** Extensions Pokémon qui n'existent qu'en anglais chez TCGdex (Pokécardex les liste) : rangées juste après l'extension « after ». */
const POKE_EN: { id: string; name: string; serie: string; after: string; path?: string }[] = [
  { id: 'base4', name: 'Base Set 2', serie: 'base', after: 'base3' },
  { id: 'gym1', name: 'Gym Heroes', serie: 'base', after: 'base5', path: 'gym' },
  { id: 'gym2', name: 'Gym Challenge', serie: 'base', after: 'gym1', path: 'gym' },
  { id: 'si1', name: 'Southern Islands', serie: 'neo', after: 'neo2' },
  { id: 'lc', name: 'Legendary Collection', serie: 'neo', after: 'neo4', path: 'lc' },
  { id: 'ecard3', name: 'Skyridge', serie: 'ecard', after: 'ecard2' },
  { id: 'ex7', name: 'EX Team Rocket Returns', serie: 'ex', after: 'ex6' },
  { id: 'pop5', name: 'POP Série 5', serie: 'pop', after: 'pop4' },
  { id: 'pop6', name: 'POP Série 6', serie: 'pop', after: 'pop5' },
  { id: 'pop8', name: 'POP Série 8', serie: 'pop', after: 'pop7' },
  { id: 'pl4', name: 'Platine Arceus', serie: 'pl', after: 'pl3' },
  { id: 'ru1', name: 'Pokémon Rumble', serie: 'pl', after: 'pl4' },
  { id: 'bw11', name: 'Legendary Treasures', serie: 'bw', after: 'bw10' },
  { id: 'ex5.5', name: 'Poké Card Creator Pack', serie: 'ex', after: 'ex5' },
  { id: 'fut2020', name: 'Pokémon Futsal', serie: 'swsh', after: 'swsh3' },
]
/** Produits Pokémon qu'on ne trouve que chez TCGplayer (kits, promos, événements) : cartes en anglais, prix en dollars.
 *  Le rayon est une série TCGdex (tk, mc) ou un rayon à part. */
const POKE_TCG: [group: number, name: string, shelf: string][] = [
  [23520, 'Académie de Combat 2024', 'tk'], [3051, 'Académie de Combat 2022', 'tk'], [2686, 'Académie de Combat', 'tk'],
  [23330, 'Mon Premier Combat', 'tk'],
  [24938, 'Collection McDonald’s 2026', 'mc'],
  [24451, 'Promos Méga-Évolution', 'me'], [1729, 'Générations : Radiant Collection', 'xy'], [24529, 'Promos de classement (tournois)', 'promo'],
  [2776, 'Pack Premiers Partenaires', 'promo'],
  [23561, 'Trick or Trade 2024', 'promo'], [23266, 'Trick or Trade 2023', 'promo'], [3179, 'Trick or Trade 2022', 'promo'],
  [23323, 'Pokémon TCG Classic', 'promo'], [2409, 'Détective Pikachu', 'promo'], [1938, 'Promos alternatives', 'promo'],
  [1840, 'Exclusivités des decks', 'promo'], [2289, 'Exclusivités des blisters', 'promo'], [2155, 'Calendrier de l’Avent 2008', 'promo'],
  [2205, 'Pikachu World Collection', 'promo'], [2175, 'Promos Burger King', 'promo'], [2214, 'Promos Kids WB', 'promo'], [2332, 'Promos Professor Program', 'promo'],
  [2208, 'SM Kit du dresseur (Sablaireau et Feunard d’Alola)', 'tk'],
  [1853, 'EX Battle Stadium', 'tk'],
  [1663, 'Set de base (sans ombre)', 'base'], [24493, 'Cartes e-Reader (échantillons)', 'ecard'], [24955, 'ME07 : Flowing Fists', 'me'],
  [1455, 'Best of Promos', 'promo'], [24864, 'Exclusivités Asie du Sud-Est', 'promo'],
  [2374, 'Cartes et produits divers', 'promo'],
  [22880, 'Pack Récompense', 'ligue'], [1539, 'Cartes de Ligue et de Championnat', 'ligue'],
  [2282, 'Decks des Championnats du monde', 'mondiaux'],
]
/** Sous-séries rangées avec leur extension principale (id TCGdex d'origine → extension principale) :
 *  collections classiques, galeries de dresseurs, coffres étincelants, énergies. */
export const POKE_PARENT: Record<string, string> = {
  '30th-c': '30th', mee: 'me01', sve: 'sv01', cel25c: 'cel25', cel25cc: 'cel25',
  'swsh12.5gg': 'swsh12.5', swsh12tg: 'swsh12', swsh11tg: 'swsh11', swsh10tg: 'swsh10', swsh9tg: 'swsh9',
  'swsh4.5sv': 'swsh4.5', sma: 'sm115', rc: 'g1', 'tcg-1729': 'g1',
}

/** Range les sous-séries sous leur extension principale, et donne une marque aux extensions sans logo. */
export function nestPokeSets(list: (SetInfo & { from?: string })[], splitLang = false): SetInfo[] {
  const byId = new Map(list.map(x => [x.id, x]))
  for (const x of list) {
    const pid = POKE_PARENT[x.from ?? x.id] ?? POKE_PARENT[x.id]
    const p = pid ? byId.get(pid) : undefined
    if (!p || p === x) continue
    // Des cartes anglaises ne se rangent pas sous une extension française : elles restent dans « Cartes en anglais ».
    // Sauf une sous-série qui existe dans la langue choisie mais dont seules les photos anglaises existent
    // (Collection Classique des 30 ans, Galeries de dresseurs…) : elle va avec son extension, marquée « EN »
    if (splitLang && (x.lang ?? '') !== (p.lang ?? '') && !x.from) continue
    x.parent = p.id
    ;(p.subs ??= []).push({ id: x.id, name: x.name, total: x.total })
  }
  // Jamais le même logo sur plusieurs extensions : sans logo à elle, une sous-série prend celui de son extension avec son nom dessous
  for (const x of list) {
    if (x.logo) continue
    const p = x.parent ? byId.get(x.parent) : undefined
    x.name = x.name.charAt(0).toUpperCase() + x.name.slice(1)
    x.badge = p?.logo ? { img: p.logo, text: x.name.replace(p.name, '').trim() } : pokeBadge(x.name)
  }
  return list.map(({ from: _f, ...x }) => x)
}

/** Extensions TCGdex sans aucune photo de carte : on prend les mêmes chez TCGplayer (photos et prix).
 *  Les kits du dresseur vont par deux chez TCGplayer : une seule tuile pour les deux decks. */
const POKE_SWAP: Record<string, [group: number, name?: string]> = {
  '30th-c': [24837], 'swsh12.5gg': [17689], swsh12tg: [17674], swsh11tg: [3172], swsh10tg: [3068], swsh9tg: [3020],
  sve: [24382], mee: [24461],
  cel25cc: [2931], 'swsh4.5sv': [2781], sma: [2594], rc: [1465], basep: [1418, 'Promos Wizards'], jumbo: [1528],
  'tk-sm-r': [2069, 'SM Kit du dresseur (Lougaroc et Raichu d’Alola)'], 'tk-sm-l': [2069],
  'tk-xy-latio': [1536, 'XY Kit du dresseur (Latias et Latios)'], 'tk-xy-latia': [1536],
  'tk-xy-b': [1533, 'XY Kit du dresseur (Scalproie et Grodoudou)'], 'tk-xy-w': [1533],
  'tk-xy-su': [1796, 'XY Kit du dresseur (Pikachu Catcheur et Suicune)'], 'tk-xy-p': [1796],
  'tk-xy-n': [1532, 'XY Kit du dresseur (Nymphali et Bruyverne)'], 'tk-xy-sy': [1532],
  'tk-bw-z': [1538, 'N&B Kit du dresseur (Minotaupe et Zoroark)'], 'tk-bw-e': [1538],
  'tk-hs-g': [1540, 'HS Kit du dresseur (Léviator et Raichu)'], 'tk-hs-r': [1540],
  'tk-dp-l': [1541, 'D&P Kit du dresseur (Manaphy et Lucario)'], 'tk-dp-m': [1541],
  'tk-ex-m': [1542, 'EX Kit du dresseur (Posipi et Négapi)'], 'tk-ex-p': [1542],
  'tk-ex-latia': [1543, 'EX Kit du dresseur (Latias et Latios)'], 'tk-ex-latio': [1543],
  '2024sv': [24163], '2023sv': [23306], '2022swsh': [3150], '2021swsh': [2782], '2019sm-fr': [2555], '2018sm-fr': [2364],
  '2017sm': [2148], '2016xy': [3087], '2015xy': [1694], '2014xy': [1692], '2012bw': [1427], '2011bw': [1401],
}
/** La page du catalogue qui remplace une extension TCGdex (« 2023sv » → « tcg-23306 »), ou null. */
export const swapPage = (id: string): string | null => (POKE_SWAP[id] && !ownFr(id) ? 'tcg-' + POKE_SWAP[id][0] : null)
/** L'inverse : les extensions TCGdex que montre une page « tcg-<numéro> ». */
export const swapFrom = (page: string) => Object.keys(POKE_SWAP).filter(k => swapPage(k) === page)
/** Le groupe TCGplayer d'une de ces extensions (kits du dresseur, McDonald's…). */
export const swapGroup = (id: string): number | undefined => (Object.hasOwn(POKE_SWAP, id) ? POKE_SWAP[id][0] : undefined)
/** En français, cette collection garde sa vraie page française (noms, numéros et photos), au lieu de la page américaine. */
const ownFr = (id: string) => getPokeLang() === 'fr' && Object.hasOwn(FR_OWN, id)
/** Une carte reconnue sur la page américaine d'une de ces collections (« tcg-2555 ») : la même, dans la page française. */
export async function frTwin(c: Card): Promise<Card> {
  if (getPokeLang() !== 'fr' || !c.setId.startsWith('tcg-')) return c
  const ids = Object.keys(POKE_SWAP).filter(k => ownFr(k) && 'tcg-' + POKE_SWAP[k][0] === c.setId)
  if (!ids.length) return c
  const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g, ''), num = (s: string) => s.split('/')[0].replace(/^0+(?=\d)/, '')
  const same = (await Promise.all(ids.map(id => loadSet('pokemon', id).catch(() => null)))).flatMap(d => d?.cards ?? []).filter(x => norm(x.name) === norm(c.name))
  return same.find(x => num(x.number) === num(c.number)) ?? (same.length === 1 ? same[0] : c)
}
/** Le vrai nombre de cartes de ces pages TCGplayer (les deux decks d'un kit, les cartes sorties en France), compté le 23/12/2026.
 *  0 : pas de total sur la tuile, il change trop souvent (jumbo). */
export const SWAP_TOTAL: Record<number, number> = {
  2555: 12, 2364: 12, 1796: 60, 1536: 60, 2069: 60, 1533: 60, 1532: 60, 1538: 60, 1540: 60, 1541: 23, 1543: 20, 1542: 24, 1418: 70, 1528: 0,
}
/** Extensions à cacher : TCGdex n'a aucune de leurs cartes (wp, sp), ou retirée à la demande (« carte alternative A Jaune », 6 cartes).
 *  Une carte déjà rangée reste dans la collection. */
export const POKE_DROP = new Set<string>(['wp', 'sp', 'xya'])
/** Cartes que TCGdex compte sans avoir leur fiche : le total du catalogue est celui de la page. */
const POKE_GAPS: Record<string, number> = { svp: 5, swshp: 6, np: 19, dpp: 14 }
/** Rayon des extensions Pokémon dont les cartes sont en anglais (jamais sorties dans la langue choisie, ou seulement trouvées chez TCGplayer). */
const EN_ONLY = () => t('Cartes en anglais')
const SHELF_NAME: Record<string, string> = { promo: 'Promos et événements', ligue: 'Ligue Pokémon', mondiaux: 'Championnats du monde' }
/** Une extension Pokémon venue de TCGplayer : son id commence par « tcg- ». Ses cartes ont un id en chiffres. */
export const isPokeTcgSet = (id: string) => id.startsWith('tcg-')

/** Lorcana et Yu-Gi-Oh! : une extension prise chez TCGplayer (id « tcg-<groupe> »). Clés « jeu:tcg-<produit> » :
 *  jamais confondues avec les fiches de la source habituelle (ni avec les anciennes clés Yu-Gi-Oh! « yugioh:<nombre> »). */
async function extraTcgSet(game: 'lorcana' | 'yugioh', setId: string): Promise<SetData> {
  const r = await tcgSet(game, game === 'lorcana' ? 71 : 2, setId.slice(4))
  const prices: Record<string, Price> = {}
  const cards = r.cards.map(c => {
    const key = `${game}:tcg-${c.id}`
    if (r.prices[c.key]) prices[key] = r.prices[c.key]
    return { ...c, key, setId, setName: r.set.name }
  })
  return { ...r, set: { ...r.set, id: setId }, cards, prices }
}

/** Lorcana et Yu-Gi-Oh! : les extensions TCGplayer absentes de la source habituelle (même code à moins de 60 jours près = déjà là). */
export function missingFromTcg(have: SetInfo[], tcg: SetInfo[]): SetInfo[] {
  const norm = (n: string) => n.toLowerCase().replace(/[^a-z0-9]/g, '')
  const names = new Set(have.map(h => norm(h.name)))
  const day = (d?: string) => (d ? Date.parse(d) / 86400_000 : NaN)
  const known = (t: SetInfo) => have.some(h => (h.code ?? h.id).toLowerCase() === (t.code ?? '').toLowerCase() && !(Math.abs(day(h.date) - day(t.date)) > 60))
  return tcg.filter(t => t.code && !known(t) && !names.has(norm(t.name))).map(t => ({ id: 'tcg-' + t.id, name: t.name, total: 0, date: t.date, code: t.code, soon: t.soon }))
}
/** Ce groupe TCGplayer Pokémon a-t-il sa page dans Cardora ? (« tcg-<numéro> ») */
export const pokeTcgGroups = () => new Set(POKE_TCG.map(x => String(x[0])))
export const isPokeTcgCard = (id: string) => /^\d+$/.test(id)

/** Vieilles extensions sans aucune carte ni aucun produit chez TCGplayer (vu le 23/12/2026) : rien à montrer. */
const NOTHING = new Set(['yugioh:tcg-1844', 'yugioh:tcg-574', 'yugioh:tcg-586', 'yugioh:tcg-585', 'yugioh:tcg-229', 'yugioh:tcg-579', 'yugioh:tcg-199', 'akora:23422'])

const BOXES = 'Coffrets et éditions spéciales'
/** Les extensions d'un jeu, avec leur vrai logo quand on l'a (One Piece et Lorcana : pris sur les sites officiels). */
export async function listSets(game: GameId): Promise<SetInfo[]> {
  const list = (await listSetsRaw(game)).filter(s => !NOTHING.has(`${game}:${s.id}`)).map(s => withExtLogo(game, s))
  // Les coffrets qui n'appartiennent à aucune extension (decks Challenger, coffrets cadeaux…) : une page à eux, en dernier
  if (await hasLeft(game)) {
    const at = list.map(x => x.group).lastIndexOf(BOXES)
    list.splice(at < 0 ? list.length : at + 1, 0, { id: LEFT, name: t('Autres coffrets'), total: 0, group: at < 0 ? 'Autres' : BOXES })
  }
  return list
}

async function listSetsRaw(game: GameId): Promise<SetInfo[]> {
  if (SPORT_SETS[game]) return sportSets(game)
  if (game === 'onepiece') {
    // Photos et prix TCGplayer (les photos françaises sont posées par frNames.ts), rangés par type de produit
    const kind = (c = '') => (/\b(RE|PRE|ANN)\b/.test(c) ? 'Cartes d’événement' : /^OP/i.test(c) ? 'Boosters (OP)' : /^EB/i.test(c) ? 'Boosters extra (EB)' : /^PRB/i.test(c) ? 'Boosters premium (PRB)' : /^(ST|SD|LT)/i.test(c) ? 'Decks de démarrage (ST)' : 'Autres')
    const order = ['Boosters (OP)', 'Boosters extra (EB)', 'Boosters premium (PRB)', 'Decks de démarrage (ST)', 'Cartes d’événement', 'Autres', 'À venir']
    return (await tcgSets(68)).map(x => ({ ...x, group: x.soon ? 'À venir' : kind(x.code) })).sort((a, b) => order.indexOf(a.group) - order.indexOf(b.group))
  }
  if (isTcgOnly(game)) {
    const list = await tcgSets(gameMeta(game)!.tcg!)
    // Pokémon japonais : par bloc (Méga-Évolution, Écarlate et Violet…), promos et decks à part
    return game === 'pokemonjp' ? sortJp(list) : sortByShelf(game, list)
  }
  if (game === 'pokemonzh') {
    // Cartes en chinois traditionnel (TCGdex) ; rangées par série puis par date de la même extension au Japon (même code)
    type S = { id: string; name: string; logo?: string; symbol?: string; cardCount: { total: number; official: number } }
    type R = { sets: { id: string }[] }
    const serieOf = (id: string) => cachedJson<R>(`${tcgdexAt(ZH)}/series/${id}`, 168).catch((): R => ({ sets: [] }))
    const [d, sv, sw, jp] = await Promise.all([
      cachedJson<S[]>(`${tcgdexAt(ZH)}/sets`, 72), serieOf('SV'), serieOf('S'), tcgSets(85).catch(() => [] as SetInfo[]),
    ])
    const serie = new Map<string, string>([...sv.sets.map(x => [x.id, 'SV'] as const), ...sw.sets.map(x => [x.id, 'S'] as const)])
    const jpBy = new Map<string, { name: string; date?: string }>(jp.filter(x => x.code).map(x => [x.code!.toLowerCase(), { name: x.name.replace(/^[^:]+:\s*/, ''), date: x.date }]))
    // CS… : le chinois simplifié, que la source annonce sans avoir une seule carte
    return sortZh(d.filter(s => s.cardCount?.total > 0 && !s.id.startsWith('CS')).map(s => ({ id: s.id, name: s.name, code: s.id, total: s.cardCount.official || s.cardCount.total, last: s.cardCount.total,
      logo: s.logo ? s.logo + '.webp' : undefined, symbol: s.symbol ? s.symbol + '.webp' : undefined, lang: 'zh', serie: serie.get(s.id) ?? '' })), jpBy)
  }
  if (game === 'pokemon') {
    type S = { id: string; name: string; logo?: string; symbol?: string; cardCount: { total: number; official: number } }
    const [d, series, en] = await Promise.all([
      cachedJson<S[]>(`${tcgdex()}/sets`, 72),
      pokemonSeries().catch(() => new Map<string, { name: string; id: string }>()),
      // Logos anglais : pour les extensions qui n'en ont pas dans la langue choisie
      getPokeLang() === 'en' ? Promise.resolve([] as S[]) : cachedJson<S[]>(`${tcgdexAt('en')}/sets`, 72).catch(() => [] as S[]),
    ])
    const enName = new Map(en.map(x => [x.id, x.name]))
    const serieName = (sid: string) => [...series.values()].find(x => x.id === sid)?.name
    // Pokémon Pocket (jeu sur téléphone) n'a pas de vraies cartes : on l'enlève
    const list: SetInfo[] = d
      .filter(s => s.cardCount?.official > 0 && (series.size === 0 || series.has(s.id)))
      .map(s => ({ id: s.id, name: s.name, alt: enName.get(s.id), total: s.cardCount.official - (POKE_GAPS[s.id] ?? 0), last: s.cardCount.total - (POKE_GAPS[s.id] ?? 0), logo: pokeLogo(s.id, s.name, getPokeLang(), s.logo ? s.logo + '.webp' : undefined), symbol: s.symbol ? s.symbol + '.webp' : undefined, group: series.get(s.id)?.name ?? 'Autres', serie: series.get(s.id)?.name,
        art: series.has(s.id) ? `https://assets.tcgdex.net/${getPokeLang() === 'ja' ? 'fr' : getPokeLang()}/${series.get(s.id)!.id}/${s.id}` : undefined }))
    // Les extensions qui n'existent qu'en anglais, à leur place dans l'ordre de sortie
    const enInfo = new Map(en.map(x => [x.id, x]))
    for (const x of POKE_EN) {
      if (list.some(s => s.id === x.id)) continue
      const e = enInfo.get(x.id)
      if (!e) continue
      const at = list.findIndex(s => s.id === x.after)
      const item: SetInfo = { id: x.id, name: x.name, total: e.cardCount.official, last: e.cardCount.total, logo: e.logo ? e.logo + '.webp' : undefined,
        symbol: e.symbol ? e.symbol + '.webp' : undefined, group: getPokeLang() === 'en' ? serieName(x.serie) ?? 'Autres' : EN_ONLY(), serie: serieName(x.serie), art: `https://assets.tcgdex.net/en/${x.path ?? x.serie}/${x.id}`, lang: 'en' }
      // Legendary Treasures existe bien en français : TCGdex n'en a que les photos
      if (x.id === 'bw11' && getPokeLang() === 'fr') Object.assign(item, { lang: undefined, group: serieName('bw') ?? item.group, art: `https://assets.tcgdex.net/fr/bw/bw11` })
      list.splice(at < 0 ? list.length : at + 1, 0, item)
    }
    list.reverse()
    // Les séries spéciales (Galerie, Coffre chromatique…) sont dans la page de leur extension, comme sur Pokécardex :
    // plus de tuile à part, et leurs cartes comptent dans le total de l'extension
    for (let i = list.length - 1; i >= 0; i--) {
      const x = list[i]
      if (!isSubSeries(x.id)) continue
      const p = list.find(y => SUBS[y.id]?.includes(x.id))
      if (!p) continue
      p.last = (p.last ?? p.total) + x.total
      list.splice(i, 1)
    }
    // Sans photo chez TCGdex : la même extension chez TCGplayer, ou rien
    const used = new Set<number>()
    for (let i = list.length - 1; i >= 0; i--) {
      const x = list[i]
      const sw = POKE_SWAP[x.id]
      if (POKE_DROP.has(x.id)) { list.splice(i, 1); continue }
      if (ownFr(x.id)) { x.name = FR_OWN[x.id]; x.logo = undefined; continue }
      if (getPokeLang() === 'fr' && FR_SET[x.id]) x.name = FR_SET[x.id]
      if (!sw) continue
      if (used.has(sw[0])) { list.splice(i, 1); continue }
      used.add(sw[0])
      const named = Object.values(POKE_SWAP).find(v => v[0] === sw[0] && v[1])?.[1]
      list[i] = { id: 'tcg-' + sw[0], name: named ?? x.name, total: SWAP_TOTAL[sw[0]] ?? x.total, group: x.group, serie: x.serie, lang: 'en', from: x.id, logo: pokeLogo(x.id, x.name, 'en') } as SetInfo
    }
    // Puis les kits, promos et événements de TCGplayer
    const groups = await tcgSets(3).catch(() => [] as SetInfo[])
    for (const [g, name, shelf] of POKE_TCG) {
      const info = groups.find(x => x.id === String(g))
      // Pas encore sortie : aucune carte à montrer, elle est dans Sorties
      if (!info || info.soon) continue
      list.push({ id: 'tcg-' + g, name, logo: pokeLogo('', name, getPokeLang()), total: 0, code: info.code, date: info.date, soon: info.soon, lang: 'en', group: SHELF_NAME[shelf] ? t(SHELF_NAME[shelf]) : (serieName(shelf) ?? t('Promos et événements')), serie: serieName(shelf) })
    }
    // Comme sur Pokécardex : les grandes séries d'abord, puis promos, ligue, kits, championnats, McDonald's et le reste
    // Langue choisie autre que l'anglais : tout ce qui a des cartes anglaises va dans son propre rayon, en bas
    const split = getPokeLang() !== 'en'
    if (split) for (const x of list) if (x.lang === 'en') { if (getPokeLang() === 'fr' && frPage(x.id)) x.lang = undefined; else x.group = EN_ONLY() }
    // Les cartes géantes ont leur rayon, avant les promos : perdues parmi les cartes en anglais, personne ne les trouvait
    const giant = list.find(x => x.id === JUMBO_SET)
    if (giant) giant.group = t('Cartes géantes (XXL)')
    const side = [t('Cartes géantes (XXL)'), t(SHELF_NAME.promo), t(SHELF_NAME.ligue), serieName('pop'), serieName('tk'), t(SHELF_NAME.mondiaux), serieName('mc'), serieName('misc'), EN_ONLY()]
    const rank = (g?: string) => { const i = side.indexOf(g); return i < 0 ? 0 : i + 1 }
    return nestPokeSets(list.map((x, i) => ({ x, i })).sort((a, b) => rank(a.x.group) - rank(b.x.group) || a.i - b.i).map(o => o.x), split)
  }
  if (game === 'magic') {
    type S = { code: string; name: string; card_count: number; icon_svg_uri: string; released_at: string; set_type: string; digital: boolean }
    const d = await cachedJson<{ data: S[] }>(`${SCRY}/sets`, 72)
    // Tout ce qui existe en vrai (promos, jetons, objets de collection compris) ; seul le jeu en ligne est laissé de côté
    const today = new Date().toISOString().slice(0, 10)
    return sortByShelf('magic', d.data
      .filter(s => !s.digital && s.set_type !== 'alchemy' && s.card_count > 0)
      .map(s => ({ id: s.code, name: s.name, total: s.card_count, logo: s.icon_svg_uri, date: s.released_at, type: s.set_type, soon: s.released_at > today })))
  }
  if (game === 'yugioh') {
    type S = { set_name: string; set_code: string; num_of_cards: number; tcg_date?: string; set_image?: string }
    const [d, tcg] = await Promise.all([cachedJson<S[]>(`${YGO}/cardsets.php`, 72), tcgSets(2).catch(() => [] as SetInfo[])])
    const seen = new Set<string>()
    const list: SetInfo[] = d
      .filter(s => s.num_of_cards > 0 && !seen.has(s.set_name) && seen.add(s.set_name))
      .map(s => ({ id: plain(s.set_name), name: plain(s.set_name), total: s.num_of_cards, date: s.tcg_date, code: s.set_code, logo: s.set_image, soon: !!s.tcg_date && s.tcg_date > new Date().toISOString().slice(0, 10) }))
    // Les extensions récentes que la source Yu-Gi-Oh! n'a pas encore (Speed Duel, promos…) : prises chez TCGplayer
    list.push(...missingFromTcg(list, tcg.filter(t => t.code !== 'SEALED')))
    return sortByShelf('yugioh', list)
  }
  if (game === 'lorcana') {
    type S = { code: string; name: string; released_at: string }
    const [d, tcg] = await Promise.all([cachedJson<{ results: S[] }>(`${LOR}/sets`, 72), tcgSets(71).catch(() => [] as SetInfo[])])
    const list: SetInfo[] = d.results.map(s => ({ id: s.code, name: s.name, total: 0, date: s.released_at, code: s.code }))
    // Les extensions que la source Lorcana n'a pas encore (Illumineer's Quest, promos, prochain chapitre) : prises chez TCGplayer
    list.push(...missingFromTcg(list, tcg))
    return sortByShelf('lorcana', list)
  }
  return []
}

export interface SetData {
  set: SetInfo
  cards: Card[]
  prices: Record<string, Price> // clé = card.key ; vide pour Pokémon (chargé à part)
  /** Produits scellés de l'extension (jeux TCGplayer), avec photo et prix */
  sealed?: TcgSealed[]
  /** Cartes de l'extension sorties seulement dans une autre langue (montrées à part) */
  otherLang?: { lang: string; cards: Card[] }
  /** Cartes montrées avec leur photo anglaise, faute de photo dans la langue choisie */
  enPics?: number
  /** Cartes montrées avec l'image d'une autre édition (ou du même joueur, pour le sport), faute de la leur */
  twinPics?: number
  /** Cartes chinoises : leurs versions (Poké Ball, Masterball…) */
  infos?: Record<string, MasterInfo>
}

export async function loadSet(game: GameId, setId: string): Promise<SetData> {
  const d = await loadSetRaw(game, setId)
  // Pokémon : ses prix arrivent carte par carte (pokemonDetail)
  if (!SPORT_SETS[game] && (game !== 'pokemon' || isPokeTcgSet(setId))) {
    await fillSecours(d.cards, d.prices)
    if (isTcgOnly(game)) cheapestTwin(d.cards, d.prices)
  }
  const twinPics = SPORT_SETS[game] ? d.cards.filter(c => c.extra?.tw).length : await fillPics(game, d.cards)
  // Photos trouvées chez TCGplayer : anglaises, la page le dit
  const enPics = game === 'pokemon' ? Math.max(d.enPics ?? 0, d.cards.filter(c => c.image.includes('tcgplayer') || (!c.image && !!POKE_SWAP[setId])).length) : d.enPics
  // Extension pas encore sortie : ses cartes sans image se montrent « bientôt révélées »
  const out = d.set.date
  if (out && out > new Date().toISOString().slice(0, 10)) for (const c of d.cards) if (!c.image) c.extra = { ...c.extra, soon: out }
  return { ...d, enPics, set: withExtLogo(game, d.set), ...(twinPics ? { twinPics } : {}) }
}

async function loadSetRaw(game: GameId, setId: string): Promise<SetData> {
  if (setId === LEFT) return { set: { id: LEFT, name: t('Autres coffrets'), total: 0 }, cards: [], prices: {}, sealed: await seriesSealed(game, [LEFT]) }
  if (SPORT_SETS[game]) {
    const d = await sportSet(game, setId), prices: Record<string, Price> = {}
    for (const c of d.cards) { const p = sportPrice(c); if (p) prices[c.key] = p }
    return { ...d, prices }
  }
  if (isTcgOnly(game) && !oldOnePiece(game, setId)) return tcgSet(game, gameMeta(game)!.tcg!, setId)
  if (game === 'pokemon' && isPokeTcgSet(setId)) {
    const g = setId.slice(4)
    const r = await tcgSet(game, 3, g)
    const name = POKE_TCG.find(x => String(x[0]) === g)?.[1] ?? (await listSets('pokemon').catch(() => [] as SetInfo[])).find(x => x.id === setId)?.name ?? r.set.name
    let cards: Card[] = r.cards.map(c => ({ ...c, setId, setName: name }))
    // En français : le nom du Pokémon ou de l'énergie, et la photo du site officiel quand elle existe
    // Les géantes : le nom et la photo de la même carte en taille normale, dans chaque langue
    if (setId === JUMBO_SET) {
      cards = await jumboCards(cards, getPokeLang()).catch(() => cards)
      // Celles qui ont leur photo dans la langue choisie d'abord ; les plus anciennes, restées en anglais, à la fin
      if (getPokeLang() !== 'en') cards = [...cards.filter(c => !jumboEnPic(c)), ...cards.filter(jumboEnPic)]
      return { ...r, set: { ...r.set, id: setId, name }, cards, enPics: getPokeLang() === 'en' ? 0 : cards.filter(jumboEnPic).length }
    }
    if (getPokeLang() === 'fr') cards = await cardsToFr(cards).catch(() => cards)
    return { ...r, set: { ...r.set, id: setId, name }, cards, enPics: cards.filter(c => c.image.includes('tcgplayer')).length }
  }
  if ((game === 'lorcana' || game === 'yugioh') && isPokeTcgSet(setId)) return extraTcgSet(game, setId)
  if (game === 'pokemonzh') {
    type C = { id: string; localId: string; name: string; image?: string }
    type S = { id: string; name: string; logo?: string; symbol?: string; releaseDate?: string; cardCount: { official: number; total: number }; cards: C[] }
    const s = await cachedJson<S>(`${tcgdexAt(ZH)}/sets/${encodeURIComponent(setId)}`, 72)
    const cards: Card[] = s.cards.map(c => ({ key: `pokemonzh:${c.id}`, game, id: c.id, setId: s.id, setName: s.name, number: c.localId, name: c.name,
      image: c.image ? `${c.image}/low.webp` : '', langs: ['zh'] }))
    // Photos manquantes (7 cartes chinoises sur 10) et prix : la même carte japonaise (même code d'extension, même numéro, même dessin)
    const prices: Record<string, Price> = {}
    let infos: Record<string, MasterInfo> = {}
    {
      const g = (await tcgSets(85).catch(() => [] as SetInfo[])).find(x => x.code?.toLowerCase() === s.id.toLowerCase())
      const jp = g ? await tcgSet('pokemonjp', 85, g.id).catch(() => null) : null
      const pic = new Map<number, string>(), val = new Map<number, Price>()
      // Une seule photo par numéro : la carte de base plutôt qu'une variante (« (Master Ball Pattern) »)
      for (const c of [...(jp?.cards ?? [])].sort((a, b) => Number(a.name.includes('(')) - Number(b.name.includes('(')))) {
        const n = parseInt(c.number, 10)
        if (c.image && n && !pic.has(n)) pic.set(n, c.image)
        const p = jp!.prices[c.key]
        if (n && !c.name.includes('(') && p?.value != null && p.est !== 'ask' && !val.has(n)) val.set(n, p)
      }
      for (const c of cards) {
        const n = parseInt(c.number, 10), p = val.get(n)
        if (!c.image) c.image = pic.get(n) ?? ''
        if (p) prices[c.key] = { value: p.value, currency: p.currency, updated: p.updated, source: 'Même carte en japonais', est: 'jp' }
      }
      if (jp) infos = zhInfos(s.id, cards, jp.cards, { ...jp.prices, ...prices })
      // Le prix de chaque version suit la carte dans la collection
      for (const k in infos) { const { normal, ...v } = infos[k].prices; if (normal && Object.keys(v).length) prices[k] = { ...prices[k], by: Object.fromEntries(Object.entries(v).filter(([, p]) => p.currency === normal.currency).map(([x, p]) => [x, p.value!])) } }
    }
    return { set: { id: s.id, name: s.name, code: s.id, total: s.cardCount.official || cards.length, last: s.cardCount.total, logo: s.logo ? s.logo + '.webp' : undefined, date: s.releaseDate, lang: 'zh' }, cards, prices, infos }
  }
  if (game === 'pokemon') {
    type C = { id: string; localId: string; name: string; image?: string }
    type S = { id: string; name: string; logo?: string; symbol?: string; releaseDate?: string; cardCount: { official: number }; cards: C[] }
    let got = await pokeJsonLang<S>(`/sets/${encodeURIComponent(setId)}`, 72)
    if (ownFr(setId)) got = { ...got, data: { ...got.data, name: FR_OWN[setId], logo: undefined } }
    if (getPokeLang() === 'fr' && FR_SET[setId]) got = { ...got, data: { ...got.data, name: FR_SET[setId] } }
    if (setId === 'bw11' && getPokeLang() === 'fr' && got.lang === 'en') {
      const { loadMons, pokeTcgFr } = await import('./frNames')
      await loadMons().catch(() => {})
      got = { lang: 'fr', data: { ...got.data, cards: got.data.cards.map(c => ({ ...c, name: BW11_NAMES[c.localId] ?? pokeTcgFr(c.name), image: bw11Fr(c.image, c.localId) }))
        .sort((a, b) => Number(/^RC/.test(a.localId)) - Number(/^RC/.test(b.localId)) || a.localId.localeCompare(b.localId, 'en', { numeric: true })) } }
    }
    // Une copie : la fiche gardée en mémoire ne doit pas recevoir les ajouts ci-dessous
    const s: S = { ...got.data, cards: [...got.data.cards] }
    let enOnly = new Set<string>()
    const enPic = new Set<string>(), offPic = new Map<string, string>()
    if (got.lang !== 'en') {
      const en = await cachedJson<S>(`${tcgdexAt('en')}/sets/${encodeURIComponent(setId)}`, 72).catch(() => null)
      // Cartes sans photo en français (toute l'extension ou quelques-unes) : on prend celles de la version anglaise
      const pic = new Map((en?.cards ?? []).filter(c => c.image).map(c => [c.localId, c.image!]))
      // (on les compte : la page le dit, au lieu de mélanger les langues sans prévenir ; pas de logo anglais sous un nom français)
      // D'abord la vraie photo dans la langue choisie, sur le site officiel
      s.cards = s.cards.map(c => (c.image || mainPic(c.id, got.lang) ? c : pic.get(c.localId) ? (enPic.add(c.id), { ...c, image: pic.get(c.localId) }) : c))
      // Cartes sorties seulement en anglais (Pikachu Van Gogh, promos Wizards…) : ajoutées à leur place, marquées « anglais »
      const have = new Set(s.cards.map(c => c.localId))
      // Mais la source a des trous (Platine est vide en italien) : ces cartes-là existent bien dans la langue, elles restent dans le classeur,
      // avec leur photo officielle, sinon la photo anglaise
      const promo = /p$/.test(s.id), hole = (id: string) => got.lang === getPokeLang() && (!have.size || !!gapPic(id, got.lang) || (got.lang !== 'fr' && !promo))
      const extra = (en?.cards ?? []).filter(c => !have.has(c.localId)).map(c => {
        if (!hole(c.id)) return c
        const own = gapPic(c.id, got.lang)
        if (own) offPic.set(c.id, own); else enPic.add(c.id)
        return c
      })
      if (extra.length) {
        enOnly = new Set(extra.filter(c => !hole(c.id)).map(c => c.id))
        s.cards = [...s.cards, ...extra].sort((a, b) => a.localId.localeCompare(b.localId, 'en', { numeric: true }))
      }
    }
    const cards: Card[] = s.cards.map(c => ({
      key: `pokemon:${c.id}`, game, id: c.id, setId: s.id, setName: s.name, number: c.localId.replace('%3F', '?'), name: gx(c.name),
      image: (got.lang === 'fr' && frPhoto(c.id)) || (offPic.get(c.id) ?? (c.image ? `${c.image}/low.webp` : (!enOnly.has(c.id) && mainPic(c.id, got.lang)) || '')), ...(enOnly.has(c.id) ? { langs: ['en'] } : {}),
    }))
    // Toujours sans photo (surtout des promos) : la photo TCGplayer de la carte, d'après sa fiche anglaise
    const bare = cards.filter(c => !c.image).slice(0, 120)
    if (bare.length) await pool(bare, 6, async c => {
      type V = { productId?: number }
      const d = await cachedJson<{ pricing?: { tcgplayer?: Record<string, V | string> } }>(`${tcgdexAt('en')}/cards/${encodeURIComponent(c.id)}`, 168).catch(() => null)
      const pid = Object.values(d?.pricing?.tcgplayer ?? {}).find((v): v is V => typeof v === 'object' && !!v?.productId)?.productId
      if (pid) { c.image = tcgImage(pid); if (got.lang !== 'en') enPic.add(c.id) }
    })
    // Les séries spéciales de l'extension à la suite (GG01…, TG01…, SV001…), comme sur Pokécardex :
    // noms dans la langue choisie, photo officielle dans cette langue, sinon photo anglaise (marquée EN)
    const lang = getPokeLang()
    for (const sub of SUBS[s.id] ?? []) {
      let sg = await pokeJsonLang<S>(`/sets/${encodeURIComponent(sub)}`, 72).catch(() => null)
      // Vide dans cette langue chez la source : la liste anglaise, avec les photos officielles de la langue
      if (sg && !sg.data.cards?.length) sg = await cachedJson<S>(`${tcgdexAt('en')}/sets/${encodeURIComponent(sub)}`, 72).then(data => ({ data, lang: 'en' })).catch(() => null)
      if (!sg?.data.cards?.length) continue
      const en = sg.lang === 'en' ? sg.data : await cachedJson<S>(`${tcgdexAt('en')}/sets/${encodeURIComponent(sub)}`, 72).catch(() => null)
      const enOf = new Map((en?.cards ?? []).map(c => [c.localId, c]))
      const grp = POKE_SWAP[sub]?.[0] ?? TCG_PHOTOS[sub]
      let tcg: { number: string; name: string; image: string }[] | null = null
      for (const [i, c] of sg.data.cards.entries()) {
        let image = (c.image && sg.lang === lang ? `${c.image}/low.webp` : '') || officialPic(c.id, lang) || ''
        const inLang = !!image
        if (!image) image = officialPic(c.id, 'en') ?? (enOf.get(c.localId)?.image ? `${enOf.get(c.localId)!.image}/low.webp` : '')
        if (!image && grp) {
          tcg ??= (await tcgSet('pokemon', 3, String(grp)).catch(() => null))?.cards.map(x => ({ number: x.number, name: x.name, image: x.image })) ?? []
          image = matchTcg({ localId: c.localId, en: enOf.get(c.localId)?.name }, i, tcg) ?? ''
        }
        if (!inLang && lang !== 'en') enPic.add(c.id)
        cards.push({ key: `pokemon:${c.id}`, game, id: c.id, setId: s.id, setName: s.name, number: c.localId, name: gx(c.name), image })
      }
    }
    if (lang === 'fr') for (const c of cards) if (enScan(c.id)) enPic.add(c.id)
    // Les cartes sorties seulement en anglais : à part, sous le classeur (pas comptées dans l'extension française)
    const own = cards.filter(c => !c.langs), other = cards.filter(c => c.langs)
    return { set: { id: s.id, name: s.name, total: s.cardCount.official || own.length, logo: pokeLogo(s.id, s.name, got.lang, s.logo ? s.logo + '.webp' : undefined), symbol: s.symbol ? s.symbol + '.webp' : undefined, date: s.releaseDate, ...(got.lang === 'en' && getPokeLang() !== 'en' ? { lang: 'en' } : {}) }, cards: own, prices: {},
      ...(other.length ? { otherLang: { lang: 'en', cards: other } } : {}), enPics: own.filter(c => enPic.has(c.id)).length }
  }
  if (game === 'magic') {
    type C = { id: string; name: string; printed_name?: string; collector_number: string; rarity: string; set: string; set_name: string;
      image_uris?: { normal: string }; card_faces?: { image_uris?: { normal: string } }[]; prices: Record<string, string | null> }
    type P = { data: C[]; has_more: boolean; next_page?: string }
    const all: C[] = []
    let url: string | undefined = `${SCRY}/cards/search?q=${encodeURIComponent(`e:${setId}`)}&unique=prints&order=set`
    while (url) {
      const p: P = await cachedJson<P>(url, 24)
      all.push(...p.data)
      url = p.has_more ? p.next_page : undefined
    }
    const prices: Record<string, Price> = {}
    const cards: Card[] = all.map(c => {
      const key = `magic:${c.id}`
      prices[key] = magicPrice(c.prices)
      return {
        key, game, id: c.id, setId: c.set, setName: c.set_name, number: c.collector_number, name: c.name, rarity: c.rarity,
        image: c.image_uris?.normal ?? c.card_faces?.[0]?.image_uris?.normal ?? '',
      }
    })
    await magicFix(cards, prices)
    const sets = await listSets('magic')
    const info = sets.find(x => x.id === setId) ?? { id: setId, name: all[0]?.set_name ?? setId, total: cards.length }
    return { set: { ...info, total: cards.length }, cards, prices }
  }
  if (game === 'yugioh') {
    const [d, ts] = await Promise.all([ygoSet(setId).catch(() => []), tcgSetByName('yugioh', 2, setId).catch(() => null)])
    // Même numéro et même rareté : les versions tamponnées « Judge », « Regional Qualifier » passent après la normale
    const tp = [...(ts?.cards ?? [])].sort((a, b) => ygoStamp(a.name) - ygoStamp(b.name)).flatMap(c => { const price = ts!.prices[c.key]; return c.number && price ? [{ num: c.number, r: c.rarity, price }] : [] })
    const prices: Record<string, Price> = {}
    const seen = new Set<string>()
    const cards: Card[] = []
    for (const c of d) for (const r of ygoPrints(c, setId)) {
      if (seen.has(r.card.key)) continue
      seen.add(r.card.key)
      // Le prix de cette édition : TCGplayer (numéro + rareté), sinon YGOPRODeck ; jamais le prix d'une autre édition
      const own = tpFor(tp, r.card.number, r.card.rarity) ?? (r.price.source.includes('cette édition') ? r.price : null)
      if (own) prices[r.card.key] = own
      cards.push(r.card)
    }
    // Extension récente encore incomplète chez YGOPRODeck : les cartes qui manquent, prises chez TCGplayer (photo et prix)
    for (const c of ts?.alias ? [] : ygoMissing(cards.map(x => x.number), ts?.cards ?? [])) {
      const key = `yugioh:tcg-${c.id}`
      if (ts!.prices[c.key]) prices[key] = ts!.prices[c.key]
      cards.push({ ...c, key, id: `tcg-${c.id}`, setId, setName: setId, name: c.name.replace(/\s*\([^)]*\)\s*$/, '') || c.name })
    }
    if (!cards.length) throw new Error('Extension vide')
    cards.sort((a, b) => a.number.localeCompare(b.number, 'en', { numeric: true }))
    for (const c of cards) c.number = c.number.replace(/^[A-Z0-9]+-[A-Z]*/, '') || c.number
    return { set: { id: setId, name: setId, total: cards.length }, cards, prices }
  }
  if (game === 'lorcana') {
    const d = await cachedJson<LCard[]>(`${LOR}/sets/${encodeURIComponent(setId)}/cards`, 24)
    const prices: Record<string, Price> = {}
    // Le prix européen (Cardmarket) ; une Enchantée ou une Iconique n'existe qu'en brillante
    const eu = await euRows(71)
    const cards = d.map(c => { const r = lorCard(c); prices[r.card.key] = euPrice(eu?.[c.tcgplayer_id ?? ''], r.price, !num(c.prices.usd) && !!num(c.prices.usd_foil), dayOf(eu)) ?? r.price; return r.card })
    cards.sort((a, b) => a.number.localeCompare(b.number, 'en', { numeric: true }))
    return { set: { id: setId, name: d[0]?.set.name ?? setId, total: cards.length }, cards, prices }
  }
  type C = { card_image_id: string; card_set_id: string; card_name: string; set_name: string; rarity: string; card_image: string; market_price: number | null; inventory_price: number | null }
  const d = await cachedJson<C[]>(`${OP}/sets/${encodeURIComponent(setId)}/`, 24)
  const seen = new Set<string>()
  const prices: Record<string, Price> = {}
  const cards: Card[] = []
  for (const c of d) {
    if (seen.has(c.card_image_id)) continue
    seen.add(c.card_image_id)
    const key = `onepiece:${c.card_image_id}`
    prices[key] = { value: num(c.market_price), low: num(c.inventory_price), currency: 'USD', source: 'TCGplayer' }
    cards.push({
      key, game, id: c.card_image_id, setId, setName: c.set_name, name: c.card_name.replace(/\s*\(\d+\)$/, ''),
      number: c.card_image_id.replace(/^[A-Z]+\d+-/, ''), rarity: c.rarity, image: c.card_image,
    })
  }
  cards.sort((a, b) => a.id.localeCompare(b.id, 'en', { numeric: true }))
  return { set: { id: setId, name: d[0]?.set_name ?? setId, total: cards.length }, cards, prices }
}

// ---------- Prix Pokémon (carte par carte, mis en cache) ----------

type CM = { idProduct?: number; avg?: number; 'avg-holo'?: number; trend?: number; avg1?: number; 'avg1-holo'?: number; avg7?: number; avg30?: number; low?: number; updated?: string;
  'trend-holo'?: number; 'avg30-holo'?: number; 'avg7-holo'?: number; 'low-holo'?: number }

/** Une variante d'impression et son prix chez chaque vendeur (Cardmarket en euros, TCGplayer en dollars). */
export interface Variant { label: string; cm?: number | null; tp?: number | null }
/** Les chiffres bruts du marché pour la version principale : Cardmarket (€) et TCGplayer ($). */
export interface MarketFigs { cmLow?: number | null; cmAvg?: number | null; cmTrend?: number | null; cmAvg30?: number | null; tpLow?: number | null; tpMid?: number | null; tpMarket?: number | null; tpHigh?: number | null; tpDirect?: number | null; tpLabel?: string }
export interface PokeDetail { rarity?: string; price: Price; variants: Variant[]; tp?: number; market?: MarketFigs; illustrator?: string; hp?: number; types?: string[]; stage?: string; mark?: string; category?: string
  /** Le bon prix européen n'a pas pu être lu : ne pas remplacer celui qu'on connaît */
  stale?: boolean
  /** Versions d'impression connues de TCGdex (normal, reverse, reverse-pokeball…) */
  versions?: string[]
  /** Les versions à avoir pour le master set, avec le prix de chacune */
  master?: MasterInfo }

type TP = { productId?: number; marketPrice?: number; midPrice?: number; lowPrice?: number; highPrice?: number; directLowPrice?: number }
/** Noms des variantes TCGplayer, en français */
const TP_NAMES: [string, string][] = [['normal', 'Normale'], ['holofoil', 'Holo'], ['reverseHolofoil', 'Reverse'], ['1stEditionHolofoil', '1re édition holo'],
  ['1stEditionNormal', '1re édition'], ['unlimitedHolofoil', 'Holo (illimitée)'], ['unlimited', 'Illimitée']]

/** TCGplayer écrit ses clés « reverse-holofoil » (avant : « reverseHolofoil ») : on garde l'ancienne forme partout. */
const tpKey = (k: string) => (k === '1st-edition' ? '1stEditionNormal' : k.replace(/-([a-z])/g, (_, c: string) => c.toUpperCase()))

/** Les cartes que TCGdex relie à la fiche Cardmarket d'une autre carte (scripts/pokemon.py) : leur prix vient de pokeFix, sinon des États-Unis. `v` : l'ancienne liste, encore gardée sur les appareils, n'est plus lue. */
const wrongPoke = () => cachedJson<string[]>('/data/poke-wrong.json?v=4', 6).then(l => new Set(l)).catch(() => new Set<string>())

/** Les cartes que TCGdex laisse sans prix américain : leur extension et leur produit chez TCGplayer (scripts/pokemon-us.py). */
/** Pokémon : l'écart entre la française et l'anglaise, carte par carte (scripts/langues.py). */
const pokeLangs = () => cachedJson<{ c: Record<string, [number, number]> }>('/data/langues/pokemon.json', 24).then(d => d.c).catch((): Record<string, [number, number]> => ({}))
const pokeUs = () => cachedJson<Record<string, [number, number]>>('/data/poke-us.json?v=2', 24).catch((): Record<string, [number, number]> => ({}))
async function usFig(id: string): Promise<{ productId: number; v: number; low: number | null; rev?: [number, number | null] } | null> {
  const at = (await pokeUs())[id]
  const f = at && (await tcgPrices(3, String(at[0])).catch(() => null))?.[at[1]]
  return f?.v ? { productId: at[1], v: f.v, low: f.low ?? null, rev: f.rev } : null
}

export async function pokemonDetail(id: string): Promise<PokeDetail> {
  type D = { rarity?: string; illustrator?: string; hp?: number; types?: string[]; stage?: string; regulationMark?: string; category?: string; pricing?: { cardmarket?: CM; tcgplayer?: Record<string, TP | string> } } & TcgdexVariants
  let d = await pokeJson<D>(`/cards/${encodeURIComponent(id)}`, 12)
  const raw = d
  const info = { illustrator: d.illustrator, hp: d.hp, types: d.types, stage: d.stage, mark: d.regulationMark, category: d.category }
  // Pas de prix dans cette langue : on essaie la fiche anglaise (mêmes cartes, mêmes prix)
  if (!d.pricing?.cardmarket && !d.pricing?.tcgplayer) d = await cachedJson<D>(`${tcgdexAt('en')}/cards/${encodeURIComponent(id)}`, 12).catch(() => d)
  // « Hôtel Au paradis » : bien reliées ; seul l'écart avec le prix américain les avait fait croire mal reliées
  const listed = !US_EN_ONLY.has(id) && await wrongPoke().then(l => l.has(id))
  const fixes = listed ? await pokeFix() : null, fix = fixes?.[id]
  const cm: CM | undefined = fix ? { idProduct: d.pricing?.cardmarket?.idProduct, ...pokeFigs(fix) } : d.pricing?.cardmarket
  // Reliée à la main (Collection Radieuse…) : TCGdex donne là le prix d'une autre carte du même nom
  const us = await usFig(id)
  const tps = Object.entries(us ? {} : d.pricing?.tcgplayer ?? {}).filter((e): e is [string, TP] => typeof e[1] === 'object' && e[1] != null)
    .map(([k, v]): [string, TP] => [tpKey(k), v])
  const tpOf = (x?: TP) => saneMarket(num(x?.marketPrice), num(x?.lowPrice))
  const pick = (a?: number, b?: number) => num(a) ?? num(b)

  // Les variantes : Cardmarket ne distingue que « normale » et « brillante », TCGplayer donne chaque impression
  const variants: Variant[] = []
  const tpBy = new Map(tps.map(([k, v]) => [k, tpOf(v)]))
  for (const [k, label] of TP_NAMES) if (tpBy.has(k)) variants.push({ label, tp: tpBy.get(k) })
  for (const [k, v] of tps) if (!TP_NAMES.some(n => n[0] === k)) variants.push({ label: k, tp: tpOf(v) })
  const cmN = num(cm?.trend) ?? num(cm?.avg), cmH = num(cm?.['trend-holo'])
  const shiny = variants.find(v => v.label === 'Reverse') ?? variants.find(v => v.label === 'Holo')
  const plain = variants.find(v => v.label === 'Normale') ?? variants.find(v => v.label === 'Holo')
  if (cmN != null) { if (plain) plain.cm = cmN; else variants.unshift({ label: 'Normale', cm: cmN }) }
  if (cmH != null) { if (shiny && shiny !== plain) shiny.cm = cmH; else variants.push({ label: 'Brillante (holo ou reverse)', cm: cmH }) }

  const wrong = listed && !fix
  const firstTp = tps.map(([, v]) => v).find(v => tpOf(v) != null), firstAny = tps[0]?.[1]
  // Une rare qui n'existe qu'en Holo : la « Normale » de TCGplayer est celle d'un deck à part, moins chère (Nidoking RFVF : 29 $ au lieu de 80 $)
  const main = usMain(d.variants)
  const tpMain = tps.find(([k]) => k === main[0]) ?? tps.find(([k]) => k === main[1]) ?? tps.find(([k]) => /^unlimited/.test(k)) ?? (firstTp ? tps.find(([, v]) => v === firstTp) : undefined)
  // Le prix d'une carte en bon état : le chiffre du milieu chez Cardmarket, relevé pour les cartes anciennes souvent vendues usées
  const tpv = us?.v ?? (tpMain && !/^1st/.test(tpMain[0]) ? tpOf(tpMain[1]) : null), tpEur = tpv == null ? null : tpv * USD_TO_EUR
  const usLow = num((us ?? { low: tpMain?.[1].lowPrice }).low ?? undefined), lowEur = usLow == null ? null : usLow * USD_TO_EUR
  const figsH = { avg: num(cm?.['avg-holo']), avg30: num(cm?.['avg30-holo']), trend: num(cm?.['trend-holo']), avg7: num(cm?.['avg7-holo']), low: num(cm?.['low-holo']), avg1: num(cm?.['avg1-holo']) }
  const mixed = pokePrice(id, { avg: num(cm?.avg), avg30: num(cm?.avg30), trend: num(cm?.trend), avg7: num(cm?.avg7), low: num(cm?.low), avg1: num(cm?.avg1) }, tpEur, wrong, lowEur)
    ?? (wrong ? null : pokePrice(id, figsH, tpEur, false, lowEur))
  const good = mixed && !mixed.us ? mixed : null
  const up = (v: number | null) => (v == null || !good ? v : Math.round(v * good.k * 100) / 100)
  const price: Price = SOLD[id] ? { value: SOLD[id], currency: 'EUR', source: 'Ventes eBay', updated: SOLD_LATE[id] ?? SOLD_AT } : good ? {
    value: good.v,
    avg1: good.k > 1 ? null : pick(cm?.avg1, cm?.['avg1-holo']),
    avg7: up(pick(cm?.avg7, cm?.['avg7-holo'])),
    avg30: up(pick(cm?.avg30, cm?.['avg30-holo'])),
    low: pick(cm?.low, cm?.['low-holo']),
    currency: 'EUR', source: good.k > 1 ? 'Cardmarket et TCGplayer' : 'Cardmarket', updated: fix ? dayOf(fixes) : cm?.updated, ...(good.k > 1 ? { k: good.k } : {}), ...(good.unsure ? { unsure: true } : {}), ...(good.shaky ? { shaky: true } : {}), ...(good.thin ? { thin: true } : {}),
  } : {
    // Pas de prix Cardmarket : le prix TCGplayer, pour que chaque carte ait un prix
    value: tpv ?? tpOf(firstTp) ?? null, low: us ? num(us.low ?? undefined) : num((tpv != null ? tpMain?.[1] : firstTp)?.lowPrice), currency: 'USD', source: 'TCGplayer (via TCGdex)',
  }
  if (price.value == null) {
    // Aucune vente récente : la dernière connue, sinon l'annonce la moins chère (dite comme telle)
    const no = tpMain?.[1].productId ?? firstAny?.productId, last = no ? (await lastSales(3))[no] : undefined
    const p = noSale(num((tpMain?.[1] ?? firstAny)?.lowPrice), last) ?? await secoursPrice(`pokemon:${id}`)
    if (p?.value != null) Object.assign(price, p)
  }
  const market: MarketFigs = {
    cmLow: num(cm?.low), cmAvg: num(cm?.avg), cmTrend: num(cm?.trend), cmAvg30: num(cm?.avg30),
    tpLow: num(tpMain?.[1].lowPrice), tpMid: num(tpMain?.[1].midPrice), tpMarket: num(tpMain?.[1].marketPrice),
    tpHigh: num(tpMain?.[1].highPrice), tpDirect: num(tpMain?.[1].directLowPrice),
    tpLabel: tpMain ? (TP_NAMES.find(n => n[0] === tpMain[0])?.[1] ?? tpMain[0]) : undefined,
  }
  // Master set : les versions des boosters et leur prix (la première au prix de la carte, les Reverse chez Cardmarket sinon TCGplayer)
  const master: MasterInfo = { versions: masterVersions(raw, tps.map(([k]) => k), /^ex\d/.test(id)), prices: {}, rarity: rarityOf(id, raw.rarity ?? d.rarity ?? undefined), foil: foilOf(raw) }
  const usd = (v?: number | null): Price | null => (v == null ? null : { value: v, currency: 'USD', source: 'TCGplayer (via TCGdex)' })
  // Reverse : le milieu des chiffres Cardmarket, sauf produit mal relié ou chiffre très loin de TCGplayer
  const revOf = tps.find(([k]) => tpVersion(k) === 'reverse')?.[1], revTp = tpOf(revOf) ?? us?.rev?.[0] ?? null, revLow = num((us?.rev ? us.rev[1] : revOf?.lowPrice) ?? undefined)
  const rev = good ? pokePrice(`rev-${id}`, figsH, revTp == null ? null : revTp * USD_TO_EUR, false, revLow == null ? null : revLow * USD_TO_EUR) : null
  // Versions vendues à part (Reverse Pokéball, Masterball…) : chacune a son propre produit et son propre prix
  const apart = apartPrices(raw, cm?.idProduct, USD_TO_EUR)
  for (const v of master.versions) {
    // Rubis et Saphir à Team Rocket : la seule Reverse est la Reverse Énergie, c'est elle que les marchés appellent « reverse »
    const w = v === 'reverse-energie' && !master.versions.includes('reverse') ? 'reverse' : v
    const tp = usd(tpOf(tps.find(([k, x]) => tpVersion(k) === w && tpOf(x) != null)?.[1]))
    const p = v === master.versions[0] && price.value != null ? price
      : apart[v] ?? (w === 'reverse' && rev && !rev.us ? { value: rev.v, currency: 'EUR' as const, source: 'Cardmarket (via TCGdex)' } : tp)
    if (p) master.prices[v] = p
  }
  // Le prix de chaque version, gardé avec la carte : une Reverse Masterball ne vaut pas une Normale
  const inCur = (p: Price) => p.value! * (p.currency === price.currency ? 1 : p.currency === 'USD' ? USD_TO_EUR : 1 / USD_TO_EUR)
  const by = Object.fromEntries(Object.entries({ ...apart, ...master.prices }).filter(([v, p]) => v !== master.versions[0] && p.value != null).map(([v, p]) => [v, Math.round(inCur(p) * 100) / 100]))
  if (Object.keys(by).length) price.by = by
  const lg = (await pokeLangs())[id]
  if (Array.isArray(lg)) price.lg = lg
  // « Ma carte » propose tout : les versions des boosters et les tirages à part
  // (extension entière tamponnée, comme le 30e Anniversaire : le tampon n'est pas un tirage à part, la carte n'a que ses versions de booster)
  const versions = allStamped(raw) ? master.versions : [...new Set([...master.versions, ...versionsOf(raw)])].sort(byVersion)
  return { ...(listed && !fixes ? { stale: true } : {}), versions, master, rarity: rarityOf(id, d.rarity ?? undefined), price, variants, market, tp: us?.productId ?? tps.map(([, v]) => v.productId).find(x => x != null), ...info }
}

/** Remplit les prix manquants d'une liste de cartes, et dans `master` leurs versions. Appelle onProgress au fil de l'eau. */
export async function fillPrices(cards: Card[], prices: Record<string, Price>, onProgress: (p: Record<string, Price>) => void, master: Record<string, MasterInfo> = {}) {
  const todo = cards.filter(c => c.game === 'pokemon' && !isPokeTcgCard(c.id) && !prices[c.key])
  let last = Date.now()
  await pool(todo, 8, async c => {
    const d = await pokemonDetail(c.id)
    prices[c.key] = d.price
    if (d.master) master[c.key] = d.master
    if (Date.now() - last > 700) { last = Date.now(); onProgress({ ...prices }) }
  })
  onProgress({ ...prices })
}

// ---------- Recherche ----------

/** `number` (Pokémon, Yu-Gi-Oh!) : seulement les cartes qui portent ce numéro. */
/** Les cartes géantes Pokémon : le mot qui les demande, et leur extension. */
export const JUMBO = /(^|\s)(jumbos?|xxl|g[ée]antes?|oversized?)(?=\s|$)/i
export { JUMBO_SET }
/** La version géante (XXL) de cette carte, si elle existe : même numéro et même nom. */
export async function jumboOf(c: Card): Promise<Card | null> {
  if (c.game !== 'pokemon' || c.setId === JUMBO_SET || !c.number) return null
  const bare = (s = '') => s.toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g, '')
  const { sameNumber } = await import('./identify')
  const mine = [c.name, c.en].map(bare).filter(Boolean)
  const d = await loadSet('pokemon', JUMBO_SET).catch(() => null)
  return d?.cards.find(x => sameNumber(x.number, c.number) && [x.name, x.en].map(n => bare(n?.replace(/\s*[([].*$/, '').replace(/\s-\s.*$/, ''))).some(n => n && mine.some(m => m.startsWith(n) || n.startsWith(m)))) ?? null
}

/** `size` : combien de cartes Pokémon demander à la source, qui donne les plus anciennes d'abord (voir nameSearch.ts pour ce que tape la personne). */
export async function searchCards(game: GameId, q: string, number?: string, fr = false, size = 40): Promise<Card[]> {
  q = q.trim()
  if (q.length < 2 && !(game === 'pokemon' && number)) return []
  // En français (Magic, Lorcana) : les cartes françaises d'abord ; rien trouvé, on cherche en anglais comme avant
  if (fr && game === 'magic') {
    const l = await magicFrSearch(q).catch(() => [] as Card[])
    if (l.length) return l
  }
  if (fr && game === 'lorcana') {
    const names = await lorcanaEnNames(q).catch(() => [] as string[])
    const got = (await Promise.all((names.length ? names : [q]).map(n => searchCards(game, n)))).flat()
    const all = await cardsToFr(got.filter((c, i) => got.findIndex(x => x.key === c.key) === i)).catch(() => got)
    const bare = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    const want = bare(q).split(/\s+/)
    const hit = all.filter(c => want.every(w => bare(`${c.name} ${c.en ?? ''}`).includes(w)))
    return (hit.length ? hit : all).slice(0, 60)
  }
  if (game === 'pokemon' && !number && JUMBO.test(q)) {
    // « Dracaufeu jumbo » : les cartes géantes, qui ont leur propre extension
    const bare = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    const want = bare(q.replace(JUMBO, ' ')).split(/\s+/).filter(Boolean)
    const d = await loadSet('pokemon', JUMBO_SET).catch(() => null)
    return (d?.cards ?? []).filter(c => want.every(w => bare(`${c.name} ${c.en ?? ''}`).includes(w))).sort((a, b) => Number(!!b.image) - Number(!!a.image)).slice(0, 60)
  }
  if (game === 'pokemon') {
    type C = { id: string; localId: string; name: string; image?: string }
    // On cherche dans la langue choisie, puis en français et en anglais (« Charizard » trouve Dracaufeu)
    let d: C[] = [], found = ''
    for (const l of [...new Set([getPokeLang() === 'ja' ? 'fr' : getPokeLang(), 'fr', 'en'])]) {
      d = await cachedJson<C[]>(`${tcgdexAt(l)}/cards?${[q && `name=${encodeURIComponent(q)}`, number && `localId=${encodeURIComponent(number)}`, `pagination:itemsPerPage=${size}`].filter(Boolean).join('&')}`, 6).catch(() => [])
      found = l
      if (d.length) break
    }
    // Le nom de l'extension (la recherche ne donne que son code, ex. « dp3 »)
    const sets = await listSets('pokemon').catch(() => [] as SetInfo[]), names = new Map(sets.map(x => [x.id, x.name]))
    // En français, un nom trouvé seulement en anglais ne ramène pas les extensions jamais sorties chez nous (le scan, lui, donne le numéro)
    if (found === 'en' && getPokeLang() === 'fr' && !number && sets.length) {
      const fr = new Set(sets.filter(inFrCatalogue).map(x => x.id))
      d = d.filter(c => fr.has(parentSet(c.id.slice(0, c.id.lastIndexOf('-')))))
    }
    return d
      // Les codes avec une majuscule (A1, P-A…) : Pokémon Pocket, le jeu sur téléphone, pas de vraies cartes
      .filter(c => !/^[A-Z]/.test(c.id) && (number || !POKE_DROP.has(c.id.slice(0, c.id.lastIndexOf('-')))))
      .map(c => {
        const setId = parentSet(c.id.slice(0, c.id.lastIndexOf('-')))
        const setName = names.get(setId)
        return {
          key: `pokemon:${c.id}`, game, id: c.id, setId, ...(setName ? { setName } : {}), number: c.localId.replace('%3F', '?'), name: gx(c.name),
          image: c.image ? `${c.image}/low.webp` : mainPic(c.id, getPokeLang()) ?? officialPic(c.id, getPokeLang()) ?? '',
        }
      })
      .sort((a, b) => Number(!!b.image) - Number(!!a.image))
  }
  if (game === 'magic') {
    type C = { id: string; name: string; collector_number: string; set: string; set_name: string; image_uris?: { normal: string }; card_faces?: { image_uris?: { normal: string } }[] }
    try {
      const d = await cachedJson<{ data: C[] }>(`${SCRY}/cards/search?q=${encodeURIComponent(q)}&unique=prints&order=released&dir=desc`, 6)
      return d.data.slice(0, 40).map(c => ({
        key: `magic:${c.id}`, game, id: c.id, setId: c.set, setName: c.set_name, number: c.collector_number, name: c.name,
        image: c.image_uris?.normal ?? c.card_faces?.[0]?.image_uris?.normal ?? '',
      }))
    } catch { return [] }
  }
  if (game === 'yugioh') {
    try {
      const url = (l: string) => `${YGO}/cardinfo.php?fname=${encodeURIComponent(q)}${l}&num=40&offset=0`
      const d = await cachedJson<{ data: YCard[] }>(url('&language=fr'), 6).catch(() => cachedJson<{ data: YCard[] }>(url(''), 6))
      // Scan : l'impression qui porte ce numéro, même si la carte est sortie dans des dizaines d'extensions
      if (number) {
        const { sameNumber } = await import('./identify')
        const hit = d.data.flatMap(c => ygoPrints(c).map(r => r.card)).filter(c => sameNumber(number, c.number))
        if (hit.length) return hit
      }
      // Chaque impression à part (on choisit son édition), les cartes les plus proches du nom d'abord
      return d.data.flatMap(c => ygoPrints(c).slice(0, 40).map(r => r.card)).slice(0, 80)
    } catch { return [] }
  }
  if (game === 'lorcana') {
    try {
      const d = await cachedJson<{ results: LCard[] }>(`${LOR}/cards/search?q=${encodeURIComponent(q)}&unique=prints`, 6)
      return d.results.slice(0, 40).map(c => lorCard(c).card)
    } catch { return [] }
  }
  return []
}

/** Prix d'une carte trouvée par la recherche (pour l'ajouter avec son prix). */
export async function priceFor(c: Card): Promise<Price | null> {
  try {
    if (c.game === 'pokemon' && !isPokeTcgCard(c.id)) return (await pokemonDetail(c.id)).price
    const r = await loadCard(c.game, c.setId, c.id)
    return r.price
  } catch { return null }
}

// ---------- Une carte seule ----------

/** Final Fantasy : la photo française du site officiel, au numéro de la carte. Si elle n'existe pas, CardFace remet la photo d'origine. */
const ffPic = (c: Card) => (getAppLang() === 'fr' && /^\d+-\d{3}[A-Z]$/.test(c.number ?? '') && c.image.includes('tcgplayer') ? `https://fftcg.cdn.sewest.net/images/cards/full/${c.number}_fr.jpg` : c.image)

/** Une carte déjà rangée avec une photo anglaise : sa photo dans la langue choisie, quand le site officiel l'a. */
export const picInLang = (c: Card): string => c.game === 'fftcg' ? ffPic(c) :
  c.game === 'pokemon' && !c.langs?.length && (!c.image || /assets\.tcgdex\.net\/en\/|tcgplayer/.test(c.image)) && !c.extra?.soon ? mainPic(c.id, getPokeLang()) ?? officialPic(c.id, getPokeLang()) ?? c.image : c.image

const picMem = new Map<string, Promise<string>>()
/** La photo d'une carte Pokémon que la recherche donne sans image : TCGdex dans la langue choisie, puis en anglais : site officiel, TCGdex, TCGplayer, sinon celle de la page de l'extension. '' si rien. */
export function enPhoto(id: string): Promise<string> {
  const k = 'id:' + id
  let p = picMem.get(k)
  if (!p) picMem.set(k, p = (async () => {
    const mine = getPokeLang() === 'en' ? null : await cachedJson<{ image?: string }>(`${tcgdex()}/cards/${encodeURIComponent(id)}`, 168).catch(() => null)
    if (mine?.image) return `${mine.image}/high.webp`
    const off = officialPic(id, 'en')
    if (off) return off
    type D = { image?: string; pricing?: { tcgplayer?: Record<string, { productId?: number } | string> }; variants_detailed?: { thirdParty?: { tcgplayer?: number } }[] }
    const d = await cachedJson<D>(`${tcgdexAt('en')}/cards/${encodeURIComponent(id)}`, 168).catch(() => null)
    if (d?.image) return `${d.image}/high.webp`
    const pid = Object.values(d?.pricing?.tcgplayer ?? {}).find((v): v is { productId?: number } => typeof v === 'object' && !!v?.productId)?.productId ?? d?.variants_detailed?.find(v => v.thirdParty?.tcgplayer)?.thirdParty?.tcgplayer
    if (pid) return tcgImage(pid)
    const sub = subOf(id)
    return sub ? (await loadSet('pokemon', parentSet(sub)).catch(() => null))?.cards.find(c => c.id === id)?.image ?? '' : ''
  })())
  return p
}
/** L'adresse si l'image s'ouvre, sinon rien. */
const loads = (src: string) => new Promise<string>(ok => { const i = new Image(); i.onload = () => ok(src); i.onerror = () => ok(''); i.src = src })
/** Une photo Pokémon dont l'adresse ne marche pas (TCGdex l'annonce mais ne l'a pas) : la même carte en anglais, sinon celle de TCGplayer. '' si rien. */
export function picFallback(c: Card): Promise<string> {
  // Carte venue de TCGplayer montrée avec la photo française : sa photo d'origine
  if (c.game === 'pokemon' && isPokeTcgCard(c.id)) return Promise.resolve(c.image.includes('tcgplayer') ? '' : tcgImage(c.id))
  if (c.game === 'pokemon' && !c.image) return enPhoto(c.id)
  // Photo officielle absente dans cette langue : la même en anglais
  if (c.game === 'pokemon' && c.image.includes('assets.pokemon.com') && !c.image.includes('/cms2/')) {
    const sub = officialPic(c.id, 'en')
    if (sub) return Promise.resolve(sub)
    return cachedJson<{ image?: string }>(`${tcgdexAt('en')}/cards/${encodeURIComponent(c.id)}`, 168).then(d => (d.image ? `${d.image}/high.webp` : '')).catch(() => '')
  }
  // TCGplayer : la taille moyenne est parfois cassée alors que la grande ou la petite existe
  if (/tcgplayer.*_400w\.jpg$/.test(c.image)) return loads(c.image.replace('_400w', '_in_1000x1000')).then(async big => big || loads(c.image.replace('_400w', '_200w')))
  if (c.game !== 'pokemon' || !c.image.includes('assets.tcgdex.net')) return Promise.resolve('')
  // La petite photo manque parfois alors que la grande existe : même carte, même langue
  if (c.image.endsWith('/low.webp')) return Promise.resolve(c.image.replace('/low.webp', '/high.webp'))
  let p = picMem.get(c.image)
  if (!p) {
    p = (async () => {
      type V = { productId?: number }
      type D = { pricing?: { tcgplayer?: Record<string, V | string> }; variants_detailed?: { thirdParty?: { tcgplayer?: number } }[] }
      const en = c.image.replace(/(assets\.tcgdex\.net)\/[a-z-]+\//, '$1/en/')
      if (en !== c.image && await new Promise<boolean>(ok => { const i = new Image(); i.onload = () => ok(true); i.onerror = () => ok(false); i.src = en })) return en
      const d = await cachedJson<D>(`${tcgdexAt('en')}/cards/${encodeURIComponent(c.id)}`, 168).catch(() => pokeJson<D>(`/cards/${encodeURIComponent(c.id)}`, 168)).catch(() => null)
      const pid = Object.values(d?.pricing?.tcgplayer ?? {}).find((v): v is V => typeof v === 'object' && !!v?.productId)?.productId ?? d?.variants_detailed?.find(v => v.thirdParty?.tcgplayer)?.thirdParty?.tcgplayer
      return pid ? tcgImage(pid, c.image.includes('/high.') ? 'in_1000x1000' : '400w') : ''
    })()
    picMem.set(c.image, p)
  }
  return p
}

export async function loadCard(game: GameId, setId: string, id: string): Promise<{ card: Card; price: Price | null }> {
  if (game === 'pokemon' && !isPokeTcgCard(id)) {
    const got = await pokeJsonLang<{ id: string; localId: string; name: string; image?: string; rarity?: string; set: { id: string; name: string } }>(`/cards/${encodeURIComponent(id)}`, 12)
    const d = got.data
    let tcgPic = ''
    // Carte d'une série spéciale (Galerie, Coffre chromatique…) : la photo officielle dans la langue choisie
    const off = !d.image ? officialPic(id, getPokeLang()) ?? (got.lang === 'en' ? undefined : mainPic(id, getPokeLang())) : undefined
    if (off) tcgPic = off
    else if (!d.image) {
      type V = { productId?: number }
      const en = await cachedJson<{ image?: string; pricing?: { tcgplayer?: Record<string, V | string> } }>(`${tcgdexAt('en')}/cards/${encodeURIComponent(id)}`, 12).catch(() => null)
      d.image = en?.image
      // Pas de photo chez TCGdex, même en anglais : celle de TCGplayer (comme dans la liste de l'extension)
      const pid = Object.values(en?.pricing?.tcgplayer ?? {}).find((v): v is V => typeof v === 'object' && !!v?.productId)?.productId
      if (!d.image && pid) tcgPic = tcgImage(pid, 'in_1000x1000')
      // Toujours rien : la photo montrée dans la page de l'extension
      if (!d.image && !tcgPic) tcgPic = await enPhoto(id)
    }
    const det = await pokemonDetail(id)
    // Trouvée seulement en anglais alors qu'on cherchait en français : la carte n'existe qu'en anglais
    let onlyEn = got.lang === 'en' && getPokeLang() !== 'en'
    // … sauf si la source a un trou : la carte est alors dans son classeur, avec la bonne photo
    if (onlyEn) {
      const inSet = (await loadSet('pokemon', parentSet(d.set.id)).catch(() => null))
      const mine = inSet?.set.lang === 'en' ? undefined : inSet?.cards.find(c => c.id === id)
      if (mine) { onlyEn = false; d.name = mine.name; if (/assets\.pokemon\.com|\/fr\//.test(mine.image)) { d.image = undefined; tcgPic = mine.image.replace('/low.webp', '/high.webp') } }
    }
    // Une carte de la Collection Classique est rangée avec Célébrations, comme depuis la page de l'extension
    const home = parentSet(d.set.id), homeName = home === d.set.id ? d.set.name : (await listSets('pokemon').catch(() => [] as SetInfo[])).find(x => x.id === home)?.name ?? d.set.name
    return {
      card: { key: `pokemon:${d.id}`, game, id: d.id, setId: home, setName: homeName, number: d.localId, name: gx(d.name), rarity: rarityOf(d.id, d.rarity), image: d.image ? `${d.image}/high.webp` : tcgPic, ...(onlyEn ? { langs: ['en'] } : {}) },
      price: det.price,
    }
  }
  const s = await loadSet(game, setId)
  // Yu-Gi-Oh! : un ancien lien (code de la carte seul) ouvre sa première impression dans l'extension
  const card = s.cards.find(c => c.id === id) ?? (game === 'yugioh' ? s.cards.find(c => passcodeOf(c.id) === id) : undefined)
  if (!card) throw new Error('Carte introuvable')
  return { card, price: s.prices[card.key] ?? null }
}

export const imgLarge = (c: Card) => ((c.game === 'pokemon' || c.game === 'pokemonzh') && c.image.includes('tcgdex') ? c.image.replace('/low.webp', '/high.webp') : c.image.replace('_400w.jpg', '_in_1000x1000.jpg'))

/** Recherche possible directement par nom ? (sinon on passe par les extensions) */
export const canSearch = (g: GameId) => ['pokemon', 'magic', 'yugioh', 'lorcana'].includes(g)

/** Le scan a reconnu une illustration : toutes les éditions qui portent cette même image, la moins chère d'abord
 *  (la plus courante, en général), celles sans prix connu à la fin. C'est le numéro de la carte, ou la personne, qui choisit ensuite. */
export async function samePicture(game: 'magic' | 'yugioh', setId: string, ref: string): Promise<Card[]> {
  const cheap = (l: { card: Card; v: number | null }[]) => l.sort((a, b) => (a.v ?? 1e9) - (b.v ?? 1e9)).slice(0, 60).map(x => x.card)
  if (game === 'yugioh') {
    const url = (l: string) => `${YGO}/cardinfo.php?id=${ref}${l}`
    const d = await cachedJson<{ data: YCard[] }>(url('&language=fr'), 24).catch(() => cachedJson<{ data: YCard[] }>(url(''), 24))
    return cheap(d.data.flatMap(c => ygoPrints(c).map(r => ({ card: r.card, v: r.price.source.includes('cette édition') ? r.price.value : null }))))
  }
  type F = { illustration_id?: string; image_uris?: { normal: string } }
  type C = F & { id: string; name: string; collector_number: string; rarity: string; set: string; set_name: string; prints_search_uri: string; digital?: boolean; card_faces?: F[]; prices: Record<string, string | null> }
  const art = (c: C) => c.illustration_id ?? c.card_faces?.[0]?.illustration_id
  const one = await cachedJson<C>(`${SCRY}/cards/${encodeURIComponent(setId)}/${encodeURIComponent(ref)}`, 24)
  const all = await cachedJson<{ data: C[] }>(one.prints_search_uri, 24).catch(() => ({ data: [one] }))
  const same = all.data.filter(c => !c.digital && art(c) === art(one))
  return cheap((same.length ? same : [one]).map(c => ({
    v: num(c.prices.eur) ?? num(c.prices.eur_foil),
    card: { key: `magic:${c.id}`, game, id: c.id, setId: c.set, setName: c.set_name, number: c.collector_number, name: c.name, rarity: c.rarity, image: c.image_uris?.normal ?? c.card_faces?.[0]?.image_uris?.normal ?? '' },
  })))
}
