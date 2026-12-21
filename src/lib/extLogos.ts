import { isFr } from './frNames'
import type { GameId, SetInfo } from './types'

/* Les vrais logos des extensions One Piece et Lorcana, pris sur les sites officiels (Lorcana 4 et 9 : wiki Lorcana) et gardés chez nous
   (public/logos/ext). Une extension sans logo ici garde son code écrit en grand : jamais une carte, jamais un booster,
   jamais le même logo sur deux tuiles (les cartes d'événement « RE », « PRE », « ANN » n'ont pas celui du booster). */

/** One Piece : codes TCGplayer qui ont leur logo officiel. */
const ONE_PIECE = new Set([
  'OP05', 'OP09', 'OP13', 'OP14-EB04', 'OP15-EB04', 'OP16', 'OP18', 'EB03', 'EB05', 'EB06', 'PRB02',
  'ST-23', 'ST-24', 'ST-25', 'ST-26', 'ST-27', 'ST-28', 'ST-29', 'ST-30', 'ST-31', 'ST-32', 'ST-33', 'ST-34', 'ST-35', 'ST-36', 'ST-37', 'ST-38',
])

/** Lorcana : code du chapitre (ou de l'Illumineer's Quest) et s'il existe une version française du logo. */
const LORCANA: Record<string, boolean> = { '1': false, '2': false, '3': false, '4': false, '5': true, '6': true, '7': false, '8': true, '9': false, '10': true, '11': true, '12': true, '13': true, '14': false, Q2: true }

/** Pokémon japonais : numéro de la série TCGplayer → code du logo japonais (pris sur Pokécardex, gardé chez nous).
 *  Relié par le numéro et pas par le code : TCGplayer donne parfois le même code à deux extensions (« BW8 »).
 *  Pas de logo pour les séries de promos que Pokécardex a juste écrites « Promos » : elles gardent leur plaque. */
const POKE_JP: Record<string, string> = {
  24195: 'hibpc', 24206: 'vm1', 24207: 'vm2', 24208: 'vm3', 24956: 'm7', 24721: 'm6a', 24791: 'm6', 24711: 'm5',
  24653: 'm4', 24600: 'm3', 24499: 'm2a', 24459: 'm2', 24423: 'mp', 24399: 'm1l', 24400: 'm1s', 24349: 'sv11b',
  24350: 'sv11w', 24310: 'sv10', 24260: 'sv9a', 24173: 'sv9', 23909: 'sv8a', 23777: 'sv8', 23604: 'sv7a', 23615: 'sv7',
  23603: 'sv6a', 23614: 'sv6', 23602: 'sv5a', 23612: 'sv5k', 23613: 'sv5m', 23601: 'sv4a', 23610: 'sv4k', 23611: 'sv4m',
  23600: 'sv3a', 23609: 'sv3', 23599: 'sv2a', 23608: 'sv2d', 23607: 'sv2p', 23598: 'sv1a', 23605: 'sv1s', 23606: 'sv1v',
  23645: 's12a', 23632: 's12', 23642: 's11a', 23631: 's11', 23641: 's10b', 23640: 's10a', 23629: 's10d', 23630: 's10p',
  23639: 's9a', 23628: 's9', 23644: 's8b', 23638: 's8a', 23847: 's8ap', 23627: 's8', 23625: 's7d', 23626: 's7r',
  23637: 's6a', 23623: 's6h', 23624: 's6k', 23636: 's5a', 23621: 's5i', 23622: 's5r', 23643: 's4a', 23620: 's4',
  23635: 's3a', 23619: 's3', 23634: 's2a', 23618: 's2', 23633: 's1a', 23617: 's1h', 23616: 's1w', 23709: 'sm12a',
  23691: 'sm12', 23706: 'sm11b', 23705: 'sm11a', 23690: 'sm11', 23704: 'sm10b', 23869: 'smp2', 23703: 'sm10a', 23689: 'sm10',
  23702: 'sm9b', 23701: 'sm9a', 23688: 'sm9', 23708: 'sm8b', 23700: 'sm8a', 23687: 'sm8', 23699: 'sm7b', 23698: 'sm7a',
  23686: 'sm7', 23697: 'sm6b', 23696: 'sm6a', 23685: 'sm6', 23695: 'sm5p', 23684: 'sm5m', 23683: 'sm5s', 23707: 'sm4p',
  23682: 'sm4a', 23681: 'sm4s', 23694: 'sm3p', 23679: 'sm3h', 23680: 'sm3n', 23887: 'xy', 23693: 'sm2p', 23677: 'sm2k',
  23678: 'sm2l', 23880: 'sm1p', 23676: 'sm1m', 23675: 'sm1s', 23674: 'sm0', 23982: 'cp6', 23981: 'cp5', 23916: 'xy11p',
  23917: 'xy11b', 23972: 'cp4', 23913: 'xy10', 23963: '20th', 23970: 'cp3', 23927: 'xy9', 23925: 'xy8b', 23926: 'xy8r',
  23966: 'cp2', 23924: 'xy7', 23923: 'xy6', 23964: 'cp1', 23921: 'xy5y', 23922: 'xy5g', 23920: 'xy4', 23919: 'xy3',
  23918: 'xy2', 23914: 'xy1b', 23915: 'xy1r', 23912: 'ebb', 23906: 'bw9', 23911: 'sc', 23904: 'bw8p', 23905: 'bw8b',
  23903: 'bw7', 23902: 'bw6o', 23901: 'bw6b', 23900: 'bw5o', 23899: 'bw5g', 23910: 'ds', 23898: 'bw4', 23897: 'bw3b',
  23896: 'bw3p', 23895: 'bw2', 23893: 'bw1b', 23894: 'bw1w', 23933: 'cs1', 24024: 'l3', 24022: 'll', 24021: 'l2',
  24025: 'l1hg', 24026: 'l1ss', 24144: 'mcrp', 24151: 'mps', 24001: 'pt4', 24000: 'pt3', 23999: 'pt2', 23998: 'pt1',
  24145: 'mcs11', 24027: 'dp6', 23979: 'dp5c', 23978: 'dp5t', 23976: 'dp4d', 23977: 'dp4m', 24146: 'mcs10', 23975: 'dp3',
  24053: 'wcp', 23974: 'dp2', 23973: 'dp1', 24147: 'mcvs9', 24090: 'pcg9', 24099: 'pcg8', 24084: 'pcg7', 24085: 'pcg6',
  24148: 'mcvs8', 24101: 'pcg5', 24103: 'pcg4', 24835: 'pkb', 24154: 'pkf', 24135: 'pcg3', 24503: 'mcvs7', 24114: 'pcg2',
  24117: 'pcg1', 24119: 'adv5', 24124: 'adv4', 24149: 'mcvs6', 24128: 'adv3', 24139: 'adv2', 24129: 'adv1', 24155: 'play',
  23734: 'es5', 23733: 'es4', 24150: 'mcvs5', 23732: 'es3', 23731: 'es2', 24156: 'mcmp', 24157: 'prt', 23730: 'es1',
  24141: 'pw', 24180: 'vs', 23729: 'neo4', 23720: 'neo3', 23728: 'neo2', 23727: 'neo1', 24019: 'sois', 23725: 'or5',
  23726: 'or6', 23724: 'or4', 23723: 'or3', 23722: 'or2', 23721: 'or1',
}

/** Les autres jeux, reliés par l'identifiant de l'extension (public/logos/ext/<préfixe>-<id>.webp) : wikis Buddyfight, Vanguard
 *  et Star Wars, site officiel Flesh and Blood, Pokécardex pour les kits, promos et coffrets Pokémon.
 *  Les logos presque blancs ont reçu un fin contour sombre pour rester lisibles en mode clair. */
export const BY_ID: Record<string, [string, string[]]> = {
  pokemon: ['pk', [
    'base1', 'bwp', 'dpp', 'ex5.5', 'hgssp', 'np', 'smp', 'svp', 'tcg-1455', 'tcg-1532', 'tcg-1533', 'tcg-1536',
    'tcg-1538', 'tcg-1540', 'tcg-1541', 'tcg-1542', 'tcg-1543', 'tcg-1796', 'tcg-1938', 'tcg-2069', 'tcg-2205', 'tcg-2208', 'tcg-22880', 'tcg-23266',
    'tcg-23323', 'tcg-23330', 'tcg-23520', 'tcg-23561', 'tcg-2409', 'tcg-24382', 'tcg-24451', 'tcg-24461', 'tcg-2686', 'tcg-3051', 'tcg-3179', 'wp',
    'xyp',
  ]],
  buddyfight: ['bf', [
    '1714', '1715', '1716', '1717', '1718', '1719', '1722', '1723', '1724', '1725', '1727', '1739',
    '1741', '1751', '1752', '1753', '1754', '1755', '1756', '1767', '1768', '1773', '1774', '1775',
    '1776', '1777', '1778', '1779', '1798', '1809', '1810', '1839', '1847', '1856', '1862', '1893',
    '1935', '1949', '1950', '1951', '2042', '2053', '2058', '2059', '2095', '2096', '2182', '2204',
    '2213', '2249', '2268', '2269', '2270', '2281', '2340', '2347', '2349', '2355', '2369', '2416',
    '2419', '2482', '2483', '2541', '2579', '2580', '2619', '2636', '2692',
  ]],
  vanguard: ['vg', [
    '1124', '1125', '1132', '1133', '1355', '1504', '1508', '1516', '1517', '1518', '1535', '1549',
    '1573', '1656', '1742', '1748', '1762', '1766', '1786', '1797', '1806', '1831', '1836', '1850',
    '1852', '1858', '1859', '2761',
  ]],
  swu: ['swu', [
    '23405', '23488', '23597', '23956', '24279', '24386', '24387', '24572', '24660', '24812', '24888', '24983',
  ]],
  fab: ['fab', [
    '24762', '24914',
  ]],
}

const BY_ID_SET = new Map(Object.entries(BY_ID).map(([g, [p, ids]]) => [g, { p, ids: new Set(ids) }]))

/** Le logo d'une extension relié par son identifiant (« 1714 », « tcg-2069 », « svp »). */
export function idLogo(game: GameId, id: string): string | undefined {
  const e = BY_ID_SET.get(game)
  return e?.ids.has(id) ? `/logos/ext/${e.p}-${id}.webp` : undefined
}

/** Le logo officiel d'une extension, dans la langue de l'appli quand il existe ; sinon rien. */
export function extLogo(game: GameId, code?: string, fr = isFr()): string | undefined {
  if (!code) return undefined
  if (game === 'onepiece' && ONE_PIECE.has(code)) return `/logos/ext/op-${code.toLowerCase()}.webp`
  if (game === 'lorcana' && code in LORCANA) return `/logos/ext/lor-${code.toLowerCase()}${fr && LORCANA[code] ? '-fr' : ''}.webp`
  return undefined
}

/** Le logo japonais d'une série TCGplayer Pokémon japonais (« tcg-24499 » ou « 24499 »). */
export function jpLogo(id: string): string | undefined {
  const c = POKE_JP[id.replace(/^tcg-/, '')]
  return c ? `/logos/ext/jp-${c}.webp` : undefined
}

/** Donne son logo à une extension qui n'en a pas encore. */
export function withExtLogo<T extends SetInfo>(game: GameId, s: T): T {
  if (s.logo) return s
  const logo = game === 'pokemonjp' ? jpLogo(s.id) : idLogo(game, s.id) ?? extLogo(game, s.code ?? s.id)
  return logo ? { ...s, logo } : s
}
