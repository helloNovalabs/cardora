import { unitValue, type Owned } from '../lib/store'
import type { GameId, SetInfo } from '../lib/types'
import { CardFace } from './CardFace'
import { SetLogo } from './SetLogo'

/** Ce qui représente un classeur : ta plus belle carte de l'extension, telle quelle. Sans carte, le logo de l'extension. */
export function Book({ mine, game, set }: { mine: Owned[]; game: GameId; set: SetInfo }) {
  const best = [...mine].sort((a, b) => (unitValue(b) ?? 0) - (unitValue(a) ?? 0)).find(o => o.card.image)
  return <span className="bdr" aria-hidden>{best ? <CardFace card={best.card} /> : <span className="bdr-logo"><SetLogo game={game} set={set} /></span>}</span>
}
