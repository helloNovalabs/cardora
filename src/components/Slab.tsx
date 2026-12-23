import type { ReactNode } from 'react'
import { t as tr } from '../lib/i18n'
import type { Grade } from '../lib/store'
import type { Card } from '../lib/types'

export const COMPANIES = ['PSA', 'CGC', 'BGS', 'SGC', 'PCA', 'CollectAura', 'TAG', 'ACE']
export const NOTES = ['10', '9.5', '9', '8.5', '8', '7', '6']
const WORD: Record<string, string> = { '10': 'GEM MINT', '9.5': 'GEM MINT', '9': 'MINT', '8.5': 'NM-MT+', '8': 'NM-MT', '7': 'NEAR MINT', '6': 'EX-MT', '5': 'EX', '4': 'VG-EX', '3': 'VG', '2': 'GOOD', '1': 'POOR' }

/** Une carte gradée dans son boîtier : le plastique épais, l'étiquette aux couleurs de la société, la carte au fond.
 *  Dessiné par Cardora, sans le logo des sociétés. `children` : la carte (sinon son image). */
export function Slab({ grade, card, children, className = '', shine }: { grade: Pick<Grade, 'by' | 'g' | 'cert'>; card: Card; children?: ReactNode; className?: string; shine?: boolean }) {
  const { by, g, cert } = grade
  return (
    <div className={`slab ${by.toLowerCase()} ${parseFloat(g) >= 10 ? 'ten' : ''} ${shine ? 'shine' : ''} ${className}`} role="group" aria-label={tr('{c}, gradée {g}', { c: card.name, g: `${by} ${g}` })}>
      <div className="slab-label" aria-hidden>
        <div className="slab-t">
          <b>{card.name}</b>
          <span>{[card.setName, card.number && `n° ${card.number}`].filter(Boolean).join(', ')}</span>
          <em>{by}{cert && <i>{cert}</i>}</em>
        </div>
        <div className="slab-g">{WORD[g] && <small>{WORD[g]}</small>}<strong>{g}</strong></div>
      </div>
      <div className="slab-well">{children ?? (card.image ? <img src={card.image} alt="" /> : null)}</div>
    </div>
  )
}
