import type { GameMeta } from '../lib/games'
import { t as tr } from '../lib/i18n'
import { sportRegion } from '../lib/sport'
import { GameLogo } from './Logos'

/* Les illustrations (champ « art » d'un jeu) sont copiées, allégées, dans public/arts/<id>.webp : un nouveau jeu doit y avoir la sienne. */
/* La même en grand, dans public/arts/grand/<id>.webp, pour le haut de la page du jeu (« big »). Les sports ont une seule taille. */
/** Illustrations déjà recadrées sans le cadre de la carte. */
const CROPPED = ['magic', 'yugioh', 'onepiece']

/** Sports qui ont un visuel américain, montré quand l'appli est en anglais. */
const US_ART = ['foot', 'basket', 'nfl', 'hockey', 'combat']

/**
 * Le visuel d'un jeu, le même partout (accueil, classeurs, présentation) : l'illustration assombrie derrière,
 * le logo au centre, toujours dans la même boîte. À poser dans un lien ou un bouton de classe « gt ».
 */
export function GameFace({ g, big = false }: { g: GameMeta; big?: boolean }) {
  if (g.shelf === 'sport') return (
    <>
      <span className="gt-art sport" style={{ backgroundImage: `url("/arts/${g.id}${sportRegion() === 'us' && US_ART.includes(g.id) ? '-us' : ''}.webp")` }} aria-hidden />
      <span className="gt-sp"><GameLogo game={g.id} name={g.name} /><b>{tr(g.name)}</b></span>
    </>
  )
  // Pokémon en chinois montre la même illustration que Pokémon
  const pic = g.id === 'pokemonzh' ? 'pokemon' : g.art ? g.id : ''
  return (
    <>
      <span className={'gt-art' + (pic ? (CROPPED.includes(g.id) ? '' : ' card') : ' ' + g.id)} style={pic ? { backgroundImage: `url("/arts/${big ? 'grand/' : ''}${pic}.webp")` } : undefined} aria-hidden />
      <GameLogo game={g.id} name={g.name} />
    </>
  )
}
