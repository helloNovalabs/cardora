import { useEffect, useRef, useState } from 'react'
import { useFavGames } from './sync'
import type { GameId } from './types'

/** Le jeu ouvert au départ : le premier de « mes jeux » que la page sait montrer, sinon `fallback`.
 *  Le compte arrive un peu après l'affichage : on change tant que la personne n'a pas choisi elle-même. */
export function useStartGame(ok: (g: GameId) => boolean, fallback: GameId = 'pokemon'): [GameId, (g: GameId) => void] {
  const favs = useFavGames()
  const first = favs.find(ok)
  const [game, setGame] = useState<GameId>(first ?? fallback)
  const touched = useRef(false)
  useEffect(() => { if (!touched.current && first) setGame(first) }, [first])
  return [game, g => { touched.current = true; setGame(g) }]
}

/** Range une liste de jeux avec « mes jeux » d'abord (dans l'ordre où ils ont été choisis). */
export const favFirst = <T,>(list: T[], id: (x: T) => GameId, favs: GameId[]) => {
  const rank = (x: T) => { const i = favs.indexOf(id(x)); return i < 0 ? favs.length : i }
  return list.map((x, i) => ({ x, i })).sort((a, b) => rank(a.x) - rank(b.x) || a.i - b.i).map(o => o.x)
}
