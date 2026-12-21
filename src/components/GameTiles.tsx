import { t as tr } from '../lib/i18n'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { PICK_GAMES as GAMES, type GameMeta } from '../lib/games'
import { useCollection } from '../lib/store'
import { ISearch } from './Icons'
import { GameFace } from './GameFace'
import { sportRegion } from '../lib/sport'
import { useFavGames } from '../lib/sync'

const SHELVES: { id: GameMeta['shelf']; title: string; hint: string }[] = [
  { id: 'big', title: 'Les plus collectionnés', hint: '' },
  { id: 'sport', title: 'Sport', hint: '' },
  { id: 'more', title: 'Tous les autres jeux', hint: '' },
]

const US_FIRST = ['baseball', 'basket', 'nfl', 'hockey', 'foot', 'f1', 'golf']

/** Les jeux en tuiles toutes pareilles : trois rayons et une recherche (page Classeurs). */
export default function GameTiles() {
  const col = useCollection()
  const favs = useFavGames()
  const [q, setQ] = useState('')
  const per: Record<string, number> = {}
  for (const o of Object.values(col.owned)) { const g = o.card.game === 'pokemonjp' || o.card.game === 'pokemonzh' ? 'pokemon' : o.card.game; per[g] = (per[g] ?? 0) + o.qty }

  const tile = (g: GameMeta) => (
    <Link key={g.id} to={`/jeux/${g.id}`} className="gt" aria-label={g.name}>
      <GameFace g={g} />
      {per[g.id] ? <span className="gt-count">{per[g.id]} {tr(per[g.id] > 1 ? 'cartes' : 'carte')}</span> : null}
    </Link>
  )

  const t = q.trim().toLowerCase()
  // Pokémon Chine s'ouvre depuis la page Pokémon (International / Japon / Chine)
  const shown = GAMES.filter(g => g.id !== 'pokemonzh' && (!t || g.name.toLowerCase().includes(t)))
  return (
    <div className="stack" style={{ gap: 22 }}>
      <div className="search">
        <ISearch />
        <input className="field" placeholder={tr('Chercher parmi {n} jeux', { n: GAMES.length - 1 })} value={q} onChange={e => setQ(e.target.value)} />
      </div>
      {!t && favs.length > 0 && (() => {
        const mine = favs.map(id => GAMES.find(g => g.id === id)).filter((g): g is GameMeta => !!g)
        return mine.length > 0 && (
          <section className="stack" style={{ gap: 10 }}>
            <div className="sec-h"><h2>{tr('Mes jeux')}</h2><Link to="/compte" className="link small">{tr('Changer')}</Link></div>
            <div className="gt-grid">{mine.map(tile)}</div>
          </section>
        )
      })()}
      {SHELVES.map(sh => {
        const list = shown.filter(g => g.shelf === sh.id)
        // En anglais, les sports américains d'abord
        if (sh.id === 'sport' && sportRegion() === 'us') { const at = (g: GameMeta) => { const i = US_FIRST.indexOf(g.id); return i < 0 ? 9 : i }; list.sort((a, b) => at(a) - at(b)) }
        if (!list.length) return null
        return (
          <section key={sh.id} className="stack" style={{ gap: 10 }}>
            <div className="sec-h"><h2>{tr(sh.title)}</h2><span className="muted small">{list.length}</span></div>
            {sh.hint && <p className="muted tiny" style={{ marginTop: -4 }}>{tr(sh.hint)}</p>}
            <div className={'gt-grid' + (sh.id === 'more' ? ' small' : sh.id === 'sport' ? ' five' : list.length % 4 === 1 && list.length > 4 ? ' lead' : '')}>{list.map(tile)}</div>
          </section>
        )
      })}
      {shown.length === 0 && <p className="muted small empty">{tr("Aucun jeu ne s'appelle comme ça. Essaie un autre mot.")}</p>}
    </div>
  )
}
