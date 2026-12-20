import { Link } from 'react-router-dom'
import { t as tr } from '../lib/i18n'
import { fmt, unitValue, type Owned } from '../lib/store'
import { GradeTag } from './Marks'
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

/** Accueil : la plus belle page de ma collection, en grand. Chaque pochette ouvre sa carte, une pochette vide invite à en ajouter. */
export function TopPage({ top }: { top: Owned[] }) {
  const best = top.slice(0, 9)
  const total = best.reduce((n, o) => n + (unitValue(o) ?? 0), 0)
  return (
    <section className="bpg" aria-labelledby="bpg-t">
      <div className="bpg-h"><h2 id="bpg-t">{tr('Ma plus belle page')}</h2><b className="num">{fmt(total)}</b></div>
      <div className="bpg-g">
        {best.map(o => (
          <Link key={o.card.key} to={`/carte/${o.card.game}/${encodeURIComponent(o.card.setId)}/${encodeURIComponent(o.card.id)}`} aria-label={`${o.card.name}, ${fmt(unitValue(o))}`} title={o.card.name}>
            <CardFace card={o.card} />
            {o.grade && <GradeTag by={o.grade.by} g={o.grade.g} size="xs" className="on-card" />}
            <span className="bpg-p">{fmt(unitValue(o))}</span>
          </Link>
        ))}
        {best.length < 9 && <Link to="/ajouter" className="bpg-add" aria-label={tr('Ajouter une carte')}><span aria-hidden>+</span></Link>}
        {Array.from({ length: Math.max(0, 8 - best.length) }, (_, i) => <span key={i} className="bpg-void" />)}
      </div>
    </section>
  )
}
