import { frSets, isFr, setToFr } from './frNames'
import type { GameId } from './types'
/** Le nom d'une extension dans la langue de l'appli (Pokémon l'a déjà). */
export const setToFrName = async (game: GameId, name: string) => (isFr() && game !== 'pokemon' ? setToFr(name, await frSets(game)) : name)
