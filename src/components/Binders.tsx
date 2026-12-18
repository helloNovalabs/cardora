import { Link } from 'react-router-dom'
import { t as tr } from '../lib/i18n'
import { fmt, ownedInSet, unitValue, type State } from '../lib/store'
import { binderMoney } from '../lib/binderInvest'
import { CardFace } from './CardFace'
import { GameMark } from './Logos'

/** Les classeurs suivis, en tuiles : 3 cartes, valeur, progression. Sert à l'accueil et à « Mes classeurs ». */
export function BinderTiles({ s, max }: { s: State; max?: number }) {
  if (s.followed.length === 0) {
    return <Link to="/jeux" className="hm-none">{tr('Ouvre une extension et touche « Suivre ce classeur » : tu verras ici ta progression.')}</Link>
  }
  const list = max ? s.followed.slice(0, max) : s.followed
  return (
    <div className="hm-binders">
      {list.map(f => {
        const mine = ownedInSet(s, f.game, f.setId)
        const { value: worth, gain } = binderMoney(mine, 0)
        const pct = f.total ? Math.min(100, (mine.length / f.total) * 100) : 0
        const peek = [...mine].sort((a, b) => (unitValue(b) ?? 0) - (unitValue(a) ?? 0)).slice(0, 3)
        return (
          <Link key={f.game + f.setId} to={`/jeux/${f.game}/${encodeURIComponent(f.setId)}`} className="hm-binder">
            <span className="peek">
              {peek.map(o => <span key={o.card.key}><CardFace card={o.card} /></span>)}
              {peek.length === 0 && f.logo && <img className="lg" src={f.logo} alt="" loading="lazy" style={f.game === 'magic' ? { filter: 'invert(1)' } : undefined} />}
            </span>
            <span className="txt">
              <b className="ellipsis">{f.name}</b>
              <small><GameMark game={f.game} size="xs" />{worth > 0 && <span>{fmt(worth)}</span>}{gain != null && Math.abs(gain) >= 0.01 && <span className={gain > 0 ? 'up' : 'down'} title={tr('Gain sur ce que tu as payé')}>{gain > 0 ? '+' : '−'}{fmt(Math.abs(gain))}</span>}</small>
            </span>
            <strong>{Math.round(pct)} %</strong>
            <span className="bar"><span style={{ width: pct + '%' }} /></span>
            <small className="cnt">{mine.length} / {f.total || '?'}</small>
          </Link>
        )
      })}
    </div>
  )
}
