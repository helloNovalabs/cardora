import type { GameMeta } from '../lib/games'
import { GameLogo } from './Logos'

/* Les illustrations (champ « art » d'un jeu) sont copiées, allégées, dans public/arts/<id>.webp : un nouveau jeu doit y avoir la sienne. */
/** Illustrations déjà recadrées sans le cadre de la carte. */
const CROPPED = ['magic', 'yugioh']

/**
 * Le visuel d'un jeu, le même partout (accueil, classeurs, présentation) : l'illustration assombrie derrière,
 * le logo au centre, toujours dans la même boîte. À poser dans un lien ou un bouton de classe « gt ».
 */
export function GameFace({ g }: { g: GameMeta }) {
  return (
    <>
      <span className={'gt-art' + (g.art ? (CROPPED.includes(g.id) ? '' : ' card') : ' ' + g.id)} style={g.art ? { backgroundImage: `url("/arts/${g.id}.webp")` } : undefined} aria-hidden />
      <GameLogo game={g.id} name={g.name} />
    </>
  )
}
