import type { GameMeta } from '../lib/games'
import { GAME_LOGO, GameLogo } from './Logos'

/** Logos noirs : passés en blanc, la tuile est toujours sombre. */
const WHITE = ['onepiece', 'magic', 'swu', 'dbfw']
/** Logo sur fond blanc (MetaZoo) ou identique à celui d'un autre jeu (Dragon Ball Super Masters) : on écrit le nom. */
const NAME = ['metazoo', 'dbs']
/** Illustrations déjà recadrées sans le cadre de la carte. */
const CROPPED = ['magic', 'yugioh']

/**
 * Le visuel d'un jeu, le même partout (accueil, classeurs, présentation) : l'illustration assombrie derrière,
 * le logo au centre, toujours dans la même boîte. À poser dans un lien ou un bouton de classe « gt ».
 */
export function GameFace({ g }: { g: GameMeta }) {
  const logo = !!GAME_LOGO[g.id] && !NAME.includes(g.id)
  return (
    <>
      <span className={'gt-art' + (g.art ? (CROPPED.includes(g.id) ? '' : ' card') : ' ' + g.id)} style={g.art ? { backgroundImage: `url("${g.art}")` } : undefined} aria-hidden />
      {logo ? <GameLogo game={g.id} name={g.name} className={'gt-logo' + (WHITE.includes(g.id) ? ' white' : '')} /> : <b className="gt-name">{g.name}</b>}
    </>
  )
}
