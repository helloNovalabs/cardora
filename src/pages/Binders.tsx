import { Link } from 'react-router-dom'
import { t as tr } from '../lib/i18n'
import { useCollection } from '../lib/store'
import { BinderTiles } from '../components/Binders'

/** Ma collection → Classeurs : les extensions que je suis. Le catalogue de tous les jeux est à part (/jeux). */
export default function Binders() {
  const s = useCollection()
  const n = s.followed.length
  return (
    <div className="stack fade-in" style={{ gap: 18 }}>
      <div className="sec-h">
        <div className="stack" style={{ gap: 4 }}>
          <h1>{tr('Mes classeurs')}</h1>
          <p className="muted small">{n ? tr(n > 1 ? '{n} classeurs suivis' : '{n} classeur suivi', { n }) : tr('Les extensions que tu collectionnes.')}</p>
        </div>
        <Link to="/jeux" className="link">{tr('Nouveau classeur')}</Link>
      </div>
      <BinderTiles s={s} />
    </div>
  )
}
