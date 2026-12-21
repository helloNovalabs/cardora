import { useState } from 'react'
import { picInLang } from '../lib/games'
import { unitValue, type Owned } from '../lib/store'
import type { GameId, SetInfo } from '../lib/types'
import { MiniPage } from './MiniPage'
import { SetLogo } from './SetLogo'

/** Un classeur en vrai : sa couverture (ta plus belle carte et le logo de l'extension) s'ouvre sur ta page de pochettes. */
export function Book({ mine, game, set }: { mine: Owned[]; game: GameId; set: SetInfo }) {
  const [open, setOpen] = useState(false)
  const best = [...mine].sort((a, b) => (unitValue(b) ?? 0) - (unitValue(a) ?? 0)).find(o => o.card.image)
  return (
    <span className={'bk' + (open ? ' open' : '')} aria-hidden onClick={e => {
      // Au doigt, pas de survol : le premier appui ouvre la couverture, le second ouvre le classeur
      if (!open && matchMedia('(hover: none)').matches) { e.preventDefault(); setOpen(true) }
    }}>
      <MiniPage mine={mine} />
      <span className="bk-cover">
        {best && <img className={'bk-art ' + game} src={picInLang(best.card)} alt="" loading="lazy" draggable={false} onError={e => { e.currentTarget.style.display = 'none' }} />}
        <span className="bk-logo"><SetLogo game={game} set={set} /></span>
      </span>
    </span>
  )
}
