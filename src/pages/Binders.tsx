import { useState } from 'react'
import { Link } from 'react-router-dom'
import { t as tr } from '../lib/i18n'
import { fmt, ownedInSet, unitValue, useCollection } from '../lib/store'
import { binderMoney } from '../lib/binderInvest'
import { BinderSuggestions } from '../components/Binders'
import { MiniPage } from '../components/MiniPage'
import { Ambient } from '../components/Ambient'
import { Book } from '../components/Book'
import { Coach } from '../components/Coach'
import { setLabel } from '../components/SetLogo'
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
  const best = all.flatMap(b => b.mine).sort((a, b) => (unitValue(b) ?? 0) - (unitValue(a) ?? 0)).slice(0, 3).map(o => o.card)
  const paid = all.filter(b => b.gain != null)
  const gain = paid.length ? paid.reduce((k, b) => k + (b.gain ?? 0), 0) : null
  const done = all.filter(b => b.f.total && b.mine.length >= b.f.total).length
  const pct = goal ? Math.min(100, (cards / goal) * 100) : 0
  // Le classeur le plus près d'être fini (pas encore complet)
  const next = [...all].filter(b => b.f.total && b.mine.length < b.f.total).sort((a, b) => b.pct - a.pct)[0]

  return (
    <div className="stack fade-in" style={{ gap: 22 }}>
      <div className="pg-head cs-head">
        <h1>{tr('Mes classeurs')}</h1>
        <Link to="/jeux" className="btn"><IPlus />{tr('Nouveau classeur')}</Link>
      </div>
      {n === 0 && <Link to="/jeux" className="hm-none">{tr('Ouvre une extension et touche « Suivre ce classeur » : tu verras ici ta progression.')}</Link>}
      {n > 0 && (
        <section className="cs-sum">
          <Ambient cards={best} />
          <div className="cs-total">
            <span>{tr('Valeur de tes classeurs')}</span>
            <b className="num">{fmt(worth)}</b>
            {gain != null && Math.abs(gain) >= 0.5
              ? <small><em className={gain > 0 ? 'up' : 'down'}>{gain > 0 ? '+' : '−'}{fmt(Math.abs(gain))}</em> {tr('sur ce que tu as payé')}</small>
              : <small>{tr(n > 1 ? '{n} classeurs' : '{n} classeur', { n })}</small>}
          </div>
          <div className="cs-prog">
            <p><b className="num">{cards}</b> {tr('cartes sur {n}', { n: goal })}<span className="num">{Math.floor(pct)} %</span></p>
            <div className="cs-bar"><i style={{ width: pct + '%' }} /></div>
            <ul className="cs-facts">
              <li><b className="num">{n}</b><span>{tr(n > 1 ? 'classeurs' : 'classeur')}</span></li>
              <li><b className="num">{done}</b><span>{tr(done > 1 ? 'complets' : 'complet')}</span></li>
              <li><b className="num">{Math.max(0, goal - cards)}</b><span>{tr('cartes à trouver')}</span></li>
            </ul>
          </div>
          {next && (
            <div className="cs-next">
              <p>{tr('Le plus près d’être fini :')} <b>{next.f.name}</b>, {tr(next.f.total - next.mine.length > 1 ? 'il en manque {n}' : 'il en manque {n} seule', { n: next.f.total - next.mine.length })}</p>
              <Link to={`/jeux/${next.f.game}/${encodeURIComponent(next.f.setId)}`} className="btn sm">{tr('Ouvrir le classeur')}</Link>
            </div>
          )}
        </section>
      )}
      {n > 2 && (
        <div className="chips" role="group" aria-label={tr('Trier')}>
          {SORTS.map(([k, l]) => <button key={k} className="chip-btn" aria-pressed={sort === k} onClick={() => setSort(k)}>{tr(l)}</button>)}
        </div>
      )}
      <div className="bd-grid">
        {list.map(({ f, mine, value, gain, pct }) => {
          const set = { id: f.setId, name: f.name, total: f.total, logo: f.logo }
          const label = setLabel(set, x => x)
          const left = Math.max(0, (f.total || 0) - mine.length)
          return (
            <Link key={f.game + f.setId} to={`/jeux/${f.game}/${encodeURIComponent(f.setId)}`} className={'bd' + (f.total && !left ? ' done' : '')}>
              <Book mine={mine} game={f.game} set={set} />
              <span className="bd-side">
                <span className="bd-name">{mixed && <GameMark game={f.game} size="xs" />}<b>{label || f.name}</b></span>
                <span className="bd-pct"><strong className="num">{Math.floor(pct)} %</strong><small>{mine.length} / {f.total || '?'}</small></span>
                <span className="bar"><span style={{ width: pct + '%' }} /></span>
                <span className="bd-foot">
                  <span>{f.total && !left ? <span className="bd-done">{tr('Complet')}</span> : left ? tr(left > 1 ? 'Il en manque {n}' : 'Il en manque {n} seule', { n: left }) : ''}</span>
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
      {n > 0 && <Coach s={s} />}
      <BinderSuggestions s={s} />
    </div>
  )
}
