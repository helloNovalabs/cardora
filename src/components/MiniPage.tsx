import { unitValue, type Owned } from '../lib/store'
import { CardFace } from './CardFace'

/** Une page de classeur en petit : 9 pochettes, mes cartes dedans (les plus chères d'abord), les autres vides. */
export function MiniPage({ mine, total = 9 }: { mine: Owned[]; total?: number }) {
  const best = [...mine].sort((a, b) => (unitValue(b) ?? 0) - (unitValue(a) ?? 0)).slice(0, 9)
  const pockets = Math.max(best.length, Math.min(9, total || 9))
  return (
    <span className="mp" aria-hidden>
      {Array.from({ length: pockets }, (_, i) => <span key={i} className={best[i] ? '' : 'void'}>{best[i] && <CardFace card={best[i].card} />}</span>)}
    </span>
  )
}
