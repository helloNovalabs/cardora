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

/** Le logo officiel d'une extension, dans la langue de l'appli quand il existe ; sinon rien. */
export function extLogo(game: GameId, code?: string, fr = isFr()): string | undefined {
  if (!code) return undefined
  if (game === 'onepiece' && ONE_PIECE.has(code)) return `/logos/ext/op-${code.toLowerCase()}.webp`
  if (game === 'lorcana' && code in LORCANA) return `/logos/ext/lor-${code.toLowerCase()}${fr && LORCANA[code] ? '-fr' : ''}.webp`
  return undefined
}

/** Donne son logo à une extension qui n'en a pas encore. */
export function withExtLogo<T extends SetInfo>(game: GameId, s: T): T {
  if (s.logo) return s
  const logo = extLogo(game, s.code ?? s.id)
  return logo ? { ...s, logo } : s
}
