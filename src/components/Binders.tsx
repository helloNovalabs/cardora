import { parentSet } from '../lib/subSeries'
import { Link } from 'react-router-dom'
import { t as tr } from '../lib/i18n'
import { fmt, ownedInSet, type State } from '../lib/store'
import { binderMoney } from '../lib/binderInvest'
import { GameMark } from './Logos'
import { MiniPage } from './MiniPage'
import { Book } from './Book'

/** Les classeurs suivis, en petites pages pour l'accueil : 9 pochettes, valeur, progression. */
export function BinderTiles({ s, max }: { s: State; max: number }) {
  if (s.followed.length === 0) {
    return <Link to="/jeux" className="hm-none">{tr('Ouvre une extension et touche « Suivre ce classeur » : tu verras ici ta progression.')}</Link>
  }
  const list = s.followed.slice(0, max)
  // Le logo du jeu ne sert que si on suit plusieurs jeux (sinon c'est le même partout)
  const mixed = new Set(s.followed.map(f => f.game)).size > 1
  return (
    <div className="hm-binders">
      {list.map((f, tone) => {
        const mine = ownedInSet(s, f.game, f.setId)
        const { value: worth, gain } = binderMoney(mine, 0)
        const pct = f.total ? Math.min(100, (mine.length / f.total) * 100) : 0
        return (
          <Link key={f.game + f.setId} to={`/jeux/${f.game}/${encodeURIComponent(f.setId)}`} className={'hb' + (pct >= 100 ? ' done' : '')}>
            <Book mine={mine} game={f.game} set={{ id: f.setId, name: f.name, total: f.total, logo: f.logo }} tone={tone} />
            <span className="hb-t">
              {mixed && <GameMark game={f.game} size="xs" />}
              <b>{f.name}</b>
              {worth > 0 && <small><span>{fmt(worth)}</span>{gain != null && Math.abs(gain) >= 0.01 && <span className={gain > 0 ? 'up' : 'down'} title={tr('Gain sur ce que tu as payé')}>{gain > 0 ? '+' : '−'}{fmt(Math.abs(gain))}</span>}</small>}
              <span className="hb-n"><strong>{Math.floor(pct)} %</strong><small>{mine.length} / {f.total || '?'}</small></span>
              <span className="bar"><span style={{ width: pct + '%' }} /></span>
            </span>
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
    if (!c.setId || s.followed.some(f => f.game === c.game && f.setId === parentSet(c.setId))) continue
    const setId = parentSet(c.setId), k = c.game + ':' + setId
    const g = by.get(k) ?? { game: c.game, setId, name: c.setName || c.setId, cards: [] }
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
      {sets.map((g, i) => (
        <Link key={g.game + g.setId} to={`/jeux/${g.game}/${encodeURIComponent(g.setId)}`} className="hb new">
          <Book mine={g.cards} game={g.game} set={{ id: g.setId, name: g.name, total: 0 }} tone={i + 3} />
          <span className="hb-t">
            <b>{g.name}</b>
            <small>{tr(g.cards.length > 1 ? 'Tu as déjà {n} cartes de cette extension' : 'Tu as déjà {n} carte de cette extension', { n: g.cards.length })}</small>
            <span className="hm-follow">{tr('Suivre')}</span>
          </span>
        </Link>
      ))}
      {!only && sets.length < room && (
        <Link to="/jeux" className="hb new">
          <MiniPage mine={[]} />
          <span className="hb-t">
            <b>{tr('Nouveau classeur')}</b>
            <small>{tr('Choisis une extension dans le Catalogue et suis ta progression carte par carte.')}</small>
            <span className="hm-follow" aria-hidden>+</span>
          </span>
        </Link>
      )}
    </>
  )
}
