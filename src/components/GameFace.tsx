import type { GameMeta } from '../lib/games'
import { t as tr } from '../lib/i18n'
import { sportRegion } from '../lib/sport'
import { GameLogo } from './Logos'

/* Les illustrations (champ « art » d'un jeu) sont copiées, allégées, dans public/arts/<id>.webp : un nouveau jeu doit y avoir la sienne. */
/** Illustrations déjà recadrées sans le cadre de la carte. */
const CROPPED = ['magic', 'yugioh']

/** Sports qui ont un visuel américain, montré quand l'appli est en anglais. */
const US_ART = ['foot', 'basket', 'nfl', 'hockey', 'combat']

/**
 * Le visuel d'un jeu, le même partout (accueil, classeurs, présentation) : l'illustration assombrie derrière,
 * le logo au centre, toujours dans la même boîte. À poser dans un lien ou un bouton de classe « gt ».
 */
export function GameFace({ g }: { g: GameMeta }) {
  if (g.shelf === 'sport') return (
    <>
      <span className="gt-art sport" style={{ backgroundImage: `url("/arts/${g.id}${sportRegion() === 'us' && US_ART.includes(g.id) ? '-us' : ''}.webp")` }} aria-hidden />
      <span className="gt-sp"><GameLogo game={g.id} name={g.name} /><b>{tr(g.name)}</b></span>
    </>
  )
  return (
    <>
      <span className={'gt-art' + (g.art ? (CROPPED.includes(g.id) ? '' : ' card') : ' ' + g.id)} style={g.art ? { backgroundImage: `url("/arts/${g.id}.webp")` } : undefined} aria-hidden />
      <GameLogo game={g.id} name={g.name} />
    </>
  )
}
