import type { CSSProperties, ReactNode } from 'react'
import { t as tr } from '../lib/i18n'
import type { Grade } from '../lib/store'
import type { Card } from '../lib/types'

export const COMPANIES = ['PSA', 'CGC', 'BGS', 'SGC', 'PCA', 'CollectAura', 'TAG', 'ACE']
export const NOTES = ['10', '9.5', '9', '8.5', '8', '7', '6']
const WORD: Record<string, string> = { '10': 'GEM MINT', '9': 'MINT', '8.5': 'NM-MT+', '8': 'NM-MT', '7': 'NEAR MINT', '6': 'EX-MT', '5': 'EX', '4': 'VG-EX', '3': 'VG', '2': 'GOOD', '1': 'POOR' }
/** Les mots changent d'une société à l'autre pour les plus hautes notes. */
const OWN: Record<string, string> = { 'BGS 10': 'PRISTINE', 'BGS 9.5': 'GEM MINT', 'CGC 9.5': 'MINT+', 'SGC 9.5': 'MINT+' }

/** Une carte gradée dans son boîtier : le plastique transparent, l'étiquette aux couleurs de la société, la carte au fond.
 *  Dessiné par Cardora, sans le logo des sociétés. `children` : la carte (sinon son image).
 *  `mini` : dans une grille, l'étiquette ne garde que la société et la note. */
export function Slab({ grade, card, children, className = '', shine, mini, style }: { grade: Pick<Grade, 'by' | 'g' | 'cert'>; card: Card; children?: ReactNode; className?: string; shine?: boolean; mini?: boolean; style?: CSSProperties }) {
  const { by, g, cert } = grade, word = OWN[`${by} ${g}`] ?? WORD[g]
  return (
    <div className={`slab ${by.toLowerCase()} ${parseFloat(g) >= 10 ? 'ten' : ''} ${shine ? 'shine' : ''} ${mini ? 'mini-slab' : ''} ${className}`} style={style} role="group" aria-label={tr('{c}, gradée {g}', { c: card.name, g: `${by} ${g}` })}>
      <div className="slab-label" aria-hidden>
        {mini ? <em>{by}</em> : (
          <div className="slab-t">
            <b>{card.name}</b>
            <span>{[card.setName, card.number && `n° ${card.number}`].filter(Boolean).join(', ')}</span>
            <em>{by}{cert && <i>{cert}</i>}</em>
          </div>
        )}
        <div className="slab-g">{!mini && word && <small>{word}</small>}<strong>{g}</strong></div>
      </div>
      <div className="slab-well">{children ?? (card.image ? <img src={card.image} alt="" /> : null)}</div>
    </div>
  )
}
