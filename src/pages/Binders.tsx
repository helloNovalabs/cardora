import { useState } from 'react'
import { Link } from 'react-router-dom'
import { t as tr } from '../lib/i18n'
import { fmt, ownedInSet, useCollection } from '../lib/store'
import { binderMoney } from '../lib/binderInvest'
import { BinderSuggestions } from '../components/Binders'
import { MiniPage } from '../components/MiniPage'
import { SetLogo, setLabel } from '../components/SetLogo'
import { GameMark } from '../components/Logos'
import { IPlus } from '../components/Icons'

type Sort = 'last' | 'near' | 'value' | 'name'
const SORTS: [Sort, string][] = [['last', 'Derniers suivis'], ['near', 'Les plus avancés'], ['value', 'Les plus chers'], ['name', 'De A à Z']]

/** Ma collection → Classeurs : chaque extension suivie, ouverte sur une page de pochettes. Le catalogue de tous les jeux est à part (/jeux). */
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
  const mixed = new Set(all.map(b => b.f.game)).size > 1
  const cards = all.reduce((k, b) => k + b.mine.length, 0), goal = all.reduce((k, b) => k + (b.f.total || 0), 0), worth = all.reduce((k, b) => k + b.value, 0)

  return (
    <div className="stack fade-in" style={{ gap: 22 }}>
      <div className="pg-head">
        <div>
          <h1>{tr('Mes classeurs')}</h1>
          {n > 0
            ? <p className="pg-facts"><span><b className="num">{n}</b> {tr(n > 1 ? 'classeurs' : 'classeur')}</span><span><b className="num">{cards}</b> {tr('sur {n} cartes', { n: goal })}</span><span><b className="num">{fmt(worth)}</b></span></p>
            : <p className="muted small">{tr('Les extensions que tu collectionnes.')}</p>}
        </div>
        <Link to="/jeux" className="btn"><IPlus />{tr('Nouveau classeur')}</Link>
      </div>
      {n === 0 && <Link to="/jeux" className="hm-none">{tr('Ouvre une extension et touche « Suivre ce classeur » : tu verras ici ta progression.')}</Link>}
      {n > 2 && (
        <div className="chips" role="group" aria-label={tr('Trier')}>
          {SORTS.map(([k, l]) => <button key={k} className="chip-btn" aria-pressed={sort === k} onClick={() => setSort(k)}>{tr(l)}</button>)}
        </div>
      )}
      <div className="bd-grid">
        {list.map(({ f, mine, value, gain, pct }) => {
          const set = { id: f.setId, name: f.name, total: f.total, logo: f.logo }
          // Sans logo, le nom est déjà écrit en grand : on ne le répète pas dessous
          const label = setLabel(set, x => x)
          const left = Math.max(0, (f.total || 0) - mine.length)
          return (
            <Link key={f.game + f.setId} to={`/jeux/${f.game}/${encodeURIComponent(f.setId)}`} className={'bd' + (f.total && !left ? ' done' : '')}>
              <MiniPage mine={mine} />
              <span className="bd-side">
                <span className="bd-logo"><SetLogo game={f.game} set={set} /></span>
                <span className="bd-name">{mixed && <GameMark game={f.game} size="xs" />}{(f.logo || label !== f.name) && <b>{label}</b>}</span>
                <span className="bd-pct"><strong className="num">{Math.floor(pct)} %</strong><small>{mine.length} / {f.total || '?'}</small></span>
                <span className="bar"><span style={{ width: pct + '%' }} /></span>
                <span className="bd-foot">
                  <span>{f.total && !left ? tr('Complet') : left ? tr(left > 1 ? 'Il en manque {n}' : 'Il en manque {n} seule', { n: left }) : ''}</span>
                  {value > 0 && <span className="bd-val"><b className="num">{fmt(value)}</b>{gain != null && Math.abs(gain) >= 0.5 && <em className={gain > 0 ? 'up' : 'down'} title={tr('Gain sur ce que tu as payé')}>{gain > 0 ? '+' : '−'}{fmt(Math.abs(gain))}</em>}</span>}
                </span>
              </span>
            </Link>
          )
        })}
        {n % 2 === 1 && (
          <Link to="/jeux" className="bd bd-new">
            <MiniPage mine={[]} />
            <span className="bd-side"><span className="plus" aria-hidden>+</span><b>{tr('Nouveau classeur')}</b><small>{tr('Choisis une extension dans le Catalogue et suis ta progression carte par carte.')}</small></span>
          </Link>
        )}
      </div>
      <BinderSuggestions s={s} />
    </div>
  )
}
