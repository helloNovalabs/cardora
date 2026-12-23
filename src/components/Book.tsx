import type { CSSProperties } from 'react'
import { unitValue, type Owned } from '../lib/store'
import type { GameId, SetInfo } from '../lib/types'
import { CardFace } from './CardFace'
import { SetLogo } from './SetLogo'

/** Des couleurs de vrais classeurs. `tone` : la place du classeur dans la liste, pour que deux voisins ne se ressemblent pas. */
const TONES = ['#26324F', '#6E2B3A', '#24534A', '#33353C', '#4A3A66', '#1E5566']

/** Un classeur fermé, avec ta plus belle carte de l'extension glissée dans la couverture. */
export function Book({ mine, game, set, tone = 0 }: { mine: Owned[]; game: GameId; set: SetInfo; tone?: number }) {
  const best = [...mine].sort((a, b) => (unitValue(b) ?? 0) - (unitValue(a) ?? 0)).find(o => o.card.image)
  return (
    <span className="bdr" aria-hidden style={{ '--c': TONES[tone % TONES.length] } as CSSProperties}>
      <span className="bdr-in">{best ? <CardFace card={best.card} /> : <span className="bdr-logo"><SetLogo game={game} set={set} /></span>}</span>
    </span>
  )
}
