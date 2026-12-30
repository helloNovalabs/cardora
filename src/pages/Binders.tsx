import { useState } from 'react'
import { Link } from 'react-router-dom'
import { t as tr } from '../lib/i18n'
import { fmt, ownedInSet, useCollection } from '../lib/store'
import { binderMoney } from '../lib/binderInvest'
import { BinderSuggestions } from '../components/Binders'
import { Book } from '../components/Book'
import { FirstCard } from '../components/FirstCard'
import { Coach } from '../components/Coach'
import { setLabel } from '../components/SetLogo'
import { IPlus } from '../components/Icons'

type Sort = 'last' | 'near' | 'value' | 'name'
const SORTS: [Sort, string][] = [['last', 'Derniers suivis'], ['near', 'Les plus avancés'], ['value', 'Les plus chers'], ['name', 'De A à Z']]

/** Ma collection → Classeurs : chaque extension suivie, une ligne : une carte, où j'en suis, ce que ça vaut. Le catalogue de tous les jeux est à part (/jeux). */
export default function Binders() {
  const s = useCollection()
  const [sort, setSort] = useState<Sort>('last')
  const all = s.followed.map(f => {
    const mine = ownedInSet(s, f.game, f.setId)
    const { value, gain } = binderMoney(mine, 0)
    return { f, mine, value, gain, pct: f.total ? Math.min(100, (mine.length / f.total) * 100) : 0 }
  })
  const n = all.length
  const list = sort === 'last' ? all : [...all].sort((a, b) => sort === 'near' ? b.pct - a.pct : sort === 'value' ? b.value - a.value : a.f.name.localeCompare(b.f.name, 'fr'))
  const cards = all.reduce((k, b) => k + b.mine.length, 0), goal = all.reduce((k, b) => k + (b.f.total || 0), 0), worth = all.reduce((k, b) => k + b.value, 0)
  const paid = all.filter(b => b.gain != null)
  const gain = paid.length ? paid.reduce((k, b) => k + (b.gain ?? 0), 0) : null

  return (
    <div className="stack fade-in" style={{ gap: 22 }}>
      <div className="pg-head cs-head">
        <h1>{tr('Mes classeurs')}</h1>
      </div>
      {n === 0 && !Object.keys(s.owned).length && <FirstCard show="binder" />}
      {n === 0 && Object.keys(s.owned).length > 0 && <Link to="/jeux" className="hm-none">{tr('Ouvre une extension et touche « Suivre ce classeur » : tu verras ici ta progression.')}</Link>}
      {n > 0 && (
        <div className="bs-top">
          <p>
            <b className="num">{fmt(worth)}</b>
            {gain != null && Math.abs(gain) >= 0.5 && <em className={gain > 0 ? 'up' : 'down'}>{gain > 0 ? '+' : '−'}{fmt(Math.abs(gain))}</em>}
            <span>{tr('{a} cartes sur {b}', { a: cards, b: goal })}</span>
          </p>
          {n > 2 && (
            <select className="field" value={sort} onChange={e => setSort(e.target.value as Sort)} aria-label={tr('Trier')}>
              {SORTS.map(([k, l]) => <option key={k} value={k}>{tr(l)}</option>)}
            </select>
          )}
        </div>
      )}
      {n > 0 && (
        <div className="bs-list">
          {list.map(({ f, mine, value, pct }) => {
            const set = { id: f.setId, name: f.name, total: f.total, logo: f.logo }
            return (
              <Link key={f.game + f.setId} to={`/jeux/${f.game}/${encodeURIComponent(f.setId)}`} className="bs">
                <Book mine={mine} game={f.game} set={set} />
                <span className="bs-t">
                  <span className="bs-l"><b>{setLabel(set, x => x) || f.name}</b>{value > 0 && <strong className="num">{fmt(value)}</strong>}</span>
                  <small className="num">{f.total && mine.length >= f.total ? tr('Complet') : `${mine.length} / ${f.total || '?'}`}</small>
                  <span className="bs-bar" role="img" aria-label={`${Math.floor(pct)} %`}><i style={{ width: pct + '%' }} /></span>
                </span>
              </Link>
            )
          })}
          <Link to="/jeux" className="bs bs-new"><span className="bdr"><IPlus /></span><span className="bs-t"><b>{tr('Nouveau classeur')}</b></span></Link>
        </div>
      )}
      {n > 0 && <details className="cp-more"><summary>{tr('Avancer avec un budget')}</summary><Coach s={s} /></details>}
      <BinderSuggestions s={s} />
    </div>
  )
}
