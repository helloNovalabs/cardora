import { Link } from 'react-router-dom'
import { t as tr } from '../lib/i18n'
import { fmt, ownedInSet, unitValue, type State } from '../lib/store'
import { binderMoney } from '../lib/binderInvest'
import { CardFace } from './CardFace'
import { GameMark } from './Logos'

/** Les classeurs suivis, en petites tuiles pour l'accueil : 3 cartes, valeur, progression. */
export function BinderTiles({ s, max }: { s: State; max: number }) {
  if (s.followed.length === 0) {
    return <Link to="/jeux" className="hm-none">{tr('Ouvre une extension et touche « Suivre ce classeur » : tu verras ici ta progression.')}</Link>
  }
  const list = s.followed.slice(0, max)
  // Le logo du jeu ne sert que si on suit plusieurs jeux (sinon c'est le même partout)
  const mixed = new Set(s.followed.map(f => f.game)).size > 1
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
              {peek.length === 0 && f.logo && <img className={'lg' + (f.game === 'magic' ? ' inv-dark' : '')} src={f.logo} alt="" loading="lazy" />}
            </span>
            <span className="txt">
              <b className="ellipsis">{f.name}</b>
              <small>{mixed && <GameMark game={f.game} size="xs" />}{worth > 0 && <span>{fmt(worth)}</span>}{gain != null && Math.abs(gain) >= 0.01 && <span className={gain > 0 ? 'up' : 'down'} title={tr('Gain sur ce que tu as payé')}>{gain > 0 ? '+' : '−'}{fmt(Math.abs(gain))}</span>}</small>
            </span>
            <strong>{Math.round(pct)} %</strong>
            <span className="bar"><span style={{ width: pct + '%' }} /></span>
            <small className="cnt">{mine.length} / {f.total || '?'}</small>
          </Link>
        )
      })}
      <Suggested s={s} room={fill(list.length)} />
    </div>
  )
}

/** Place libre dans la grille de l'accueil (3 par ligne) : jamais une ligne à moitié vide. */
const fill = (n: number) => (n % 3 === 0 ? 0 : 3 - (n % 3))

/** Les extensions dont on a déjà des cartes sans les suivre, les plus remplies d'abord. */
function startedSets(s: State) {
  const by = new Map<string, { game: string; setId: string; name: string; cards: State['owned'][string][] }>()
  for (const o of Object.values(s.owned)) {
    const c = o.card
    if (!c.setId || s.followed.some(f => f.game === c.game && f.setId === c.setId)) continue
    const k = c.game + ':' + c.setId
    const g = by.get(k) ?? { game: c.game, setId: c.setId, name: c.setName || c.setId, cards: [] }
    g.cards.push(o)
    by.set(k, g)
  }
  return [...by.values()].sort((a, b) => b.cards.length - a.cards.length)
}

/** Sous « Mes classeurs » : les extensions déjà commencées, à suivre en un geste. */
export function BinderSuggestions({ s }: { s: State }) {
  if (!startedSets(s).length) return null
  return (
    <section className="stack">
      <div className="sec-h"><h2>{tr('Déjà commencées')}</h2></div>
      <div className="hm-binders"><Suggested s={s} room={6} only /></div>
    </section>
  )
}

/** Les extensions commencées, proposées comme classeurs, puis « Nouveau classeur » (sauf `only`). */
function Suggested({ s, room, only }: { s: State; room: number; only?: boolean }) {
  if (room <= 0) return null
  const sets = startedSets(s).slice(0, only || room < 2 ? room : room - 1)
  return (
    <>
      {sets.map(g => {
        const peek = [...g.cards].sort((a, b) => (unitValue(b) ?? 0) - (unitValue(a) ?? 0)).slice(0, 3)
        return (
          <Link key={g.game + g.setId} to={`/jeux/${g.game}/${encodeURIComponent(g.setId)}`} className="hm-binder hm-suggest">
            <span className="peek">{peek.map(o => <span key={o.card.key}><CardFace card={o.card} /></span>)}</span>
            <span className="txt">
              <b className="ellipsis">{g.name}</b>
              <small>{tr(g.cards.length > 1 ? 'Tu as déjà {n} cartes de cette extension' : 'Tu as déjà {n} carte de cette extension', { n: g.cards.length })}</small>
            </span>
            <span className="hm-follow">{tr('Suivre')}</span>
          </Link>
        )
      })}
      {!only && sets.length < room && (
        <Link to="/jeux" className="hm-binder hm-new">
          <span className="plus" aria-hidden>+</span>
          <b>{tr('Nouveau classeur')}</b>
          <small>{tr('Choisis une extension dans le Catalogue et suis ta progression carte par carte.')}</small>
        </Link>
      )}
    </>
  )
}
