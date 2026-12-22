import type { CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import { t as tr } from '../lib/i18n'
import { unitValue, useCollection } from '../lib/store'
import type { Card } from '../lib/types'
import { CardFace } from './CardFace'

/** Entrées vers l'échange et la vitrine, avec les vraies cartes de la personne. */
export function ShareTiles() {
  const col = useCollection()
  const top = Object.values(col.owned).filter(o => o.card.image).sort((a, b) => (unitValue(b) ?? 0) - (unitValue(a) ?? 0)).slice(0, 5).map(o => o.card)
  const fan = (l: Card[]) => <span className="st-fan" aria-hidden>{l.map((c, i) => <i key={c.key} style={{ '--i': i - (l.length - 1) / 2 } as CSSProperties}><CardFace card={c} /></i>)}</span>
  return (
    <div className="st-two">
      <Link to="/vitrine">{fan(top.slice(0, 3))}<span><b>{tr('Ma vitrine')}</b><small>{tr('Une page avec 9 de tes cartes, à envoyer par lien ou en image.')}</small></span></Link>
      <Link to="/echange">{fan(top.slice(3, 5))}<span><b>{tr('Faire un échange')}</b><small>{tr('Compare la valeur des cartes de chaque côté avant d’échanger.')}</small></span></Link>
    </div>
  )
}
