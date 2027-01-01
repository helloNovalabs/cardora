import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import type { Friend, Person, SetCount } from '../lib/friendData'
import { gameName } from '../lib/games'
import { t as tr } from '../lib/i18n'
import { groupSetList, pctOf, ranking } from '../lib/progress'
import { useSetBook } from '../lib/setTotals'
import { useCollection } from '../lib/store'
import { Face } from './Face'
import { setLabel } from './SetLogo'

/** « Qui est le plus avancé ? » : une extension, et tout le groupe classé. Ceux qui gardent leurs cartes en privé n'y sont pas. */
export function GroupRank({ counts, me, others }: { counts: SetCount[]; me: Person; others: Friend[] }) {
  const col = useCollection()
  const sets = useMemo(() => groupSetList(counts, Object.values(col.owned), me.id).slice(0, 80), [counts, col.owned, me.id])
  const [at, setAt] = useState('')
  const now = sets.find(s => s.key === at) ?? sets[0]
  const book = useSetBook(sets.map(s => s.game), now ? [now.key] : [])
  if (!now || !counts.length) return null
  const label = (s: typeof now) => { const x = book.set(s.key, s.name); return setLabel(x, n => n) || x.name }
  const games = [...new Set(sets.map(s => s.game))], total = book.total(now.key)
  const rows = ranking([me, ...others.filter(o => o.show)], now.who)
  const option = (s: typeof now) => <option key={s.key} value={s.key}>{label(s)}</option>
  return (
    <section className="pg-rank">
      <div className="af-dh">
        <h2>{tr('Qui est le plus avancé ?')}</h2>
        <select className="field" value={now.key} onChange={e => setAt(e.target.value)} aria-label={tr('Choisir une extension')}>
          {games.length > 1 ? games.map(g => <optgroup key={g} label={gameName(g)}>{sets.filter(s => s.game === g).map(option)}</optgroup>) : sets.map(option)}
        </select>
      </div>
      <ol className="am-list">
        {rows.map(({ p, n, place }) => {
          const pct = pctOf(n, total)
          return (
            <li key={p.id}>
              <Link className="am-tr" to={p === me ? `/jeux/${now.game}/${encodeURIComponent(now.setId)}` : `/amis/${p.id}?ext=${encodeURIComponent(now.key)}`}>
                <b className="pg-n num">{n ? place : ''}</b>
                <Face photo={p.photo} name={p.pseudo} size={44} />
                <span className="am-tx">
                  <span className="bs-l"><b className="ellipsis">{p === me ? tr('Toi') : p.pseudo}</b>{total > 0 && <strong className="num">{pct} %</strong>}</span>
                  <span className="bs-bar" aria-hidden><i style={{ width: pct + '%' }} hidden={!n} /></span>
                  <small className="num">{total ? tr('{a} cartes sur {b}', { a: n, b: total }) : book.ready ? n : ''}</small>
                </span>
              </Link>
            </li>
          )
        })}
      </ol>
      {others.some(o => !o.show) && <p className="muted small">{tr('Ceux qui gardent leurs cartes en privé ne sont pas classés.')}</p>}
    </section>
  )
}
